import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { brotliCompressSync, constants as zlibConstants, gzipSync } from 'node:zlib';
import { demoState } from './demo.js';
import { demoGoals } from './demo-goals.js';
import { meetingInvitations } from './meeting-invitations.js';
import { authorizeState, emailPattern, HttpError, record, validateState } from './state.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const demo = process.argv.includes('--demo');
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const secure = process.env.SECURE_COOKIE === '1';
const local = ['127.0.0.1', '::1', 'localhost'].includes(host);
if (!local && (demo || !secure)) throw new Error('Acesso remoto requer o modo normal com HTTPS e SECURE_COOKIE=1.');
const filename = resolve(root, process.env.PAINEL_DB || (demo ? 'data/demo.sqlite' : 'data/painel.sqlite'));
const assetTypes = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};
const textual = (type) => !type.startsWith('image/png');
function packed(content, type) {
  const entry = { content, type, hash: createHash('sha256').update(content).digest('hex').slice(0, 12) };
  if (textual(type)) {
    entry.br = brotliCompressSync(content, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 11 } });
    entry.gzip = gzipSync(content, { level: 9 });
  }
  return entry;
}
const assets = new Map(['metas.js', 'meta-status.js', 'responsivo.js', 'responsivo.css', 'manifest.webmanifest',
  'icone.svg', 'icone-180.png', 'icone-192.png', 'icone-512.png'].map((name) =>
  ['/' + name, packed(readFileSync(resolve(root, 'public', name)), assetTypes[name.slice(name.lastIndexOf('.'))])]));
// Os arquivos estáticos recebem a versão no endereço para poderem ficar em cache no navegador.
const versioned = ['/responsivo.css', '/responsivo.js', '/metas.js'];
const html = packed(Buffer.from(versioned.reduce((page, path) =>
  page.replaceAll(`"${path}"`, `"${path}?v=${assets.get(path).hash}"`),
readFileSync(resolve(root, 'public/portal-do-gestor.html'), 'utf8'))), 'text/html; charset=utf-8');

function sendStatic(req, res, entry, cacheControl) {
  const etag = `"${entry.hash}"`;
  const headers = { 'Content-Type': entry.type, 'Cache-Control': cacheControl, ETag: etag, Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers);
    return res.end();
  }
  const accepted = String(req.headers['accept-encoding'] || '');
  let body = entry.content;
  if (entry.br && /\bbr\b/.test(accepted)) {
    headers['Content-Encoding'] = 'br';
    body = entry.br;
  } else if (entry.gzip && /\bgzip\b/.test(accepted)) {
    headers['Content-Encoding'] = 'gzip';
    body = entry.gzip;
  }
  res.writeHead(200, headers);
  return res.end(req.method === 'HEAD' ? undefined : body);
}
const demoPassword = '123456';
const limit = 16 * 1024 * 1024;
const fileLimit = 5 * 1024 * 1024;
const maxAttempts = 5;
const cookieName = 'painel_sid';
const hour = 60 * 60 * 1000;
const time = () => new Intl.DateTimeFormat('pt-BR', {
  timeZone: process.env.TZ || 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short'
}).format(new Date());
const goalDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: process.env.TZ || 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit'
});

mkdirSync(dirname(filename), { recursive: true });
const db = new DatabaseSync(filename);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK (id = 1), mode TEXT NOT NULL, revision INTEGER NOT NULL, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS credentials (uid TEXT PRIMARY KEY, secret TEXT NOT NULL, change_required INTEGER NOT NULL,
    failed INTEGER NOT NULL DEFAULT 0, blocked INTEGER NOT NULL DEFAULT 0, last_login TEXT);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, uid TEXT NOT NULL, expires INTEGER NOT NULL, remember INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS sessions_uid ON sessions (uid);
  CREATE TABLE IF NOT EXISTS reads (uid TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS attachments (id TEXT PRIMARY KEY, name TEXT NOT NULL, content BLOB NOT NULL);
  CREATE TABLE IF NOT EXISTS access_log (id INTEGER PRIMARY KEY, date TEXT NOT NULL, uid TEXT NOT NULL,
    email TEXT NOT NULL, ok INTEGER NOT NULL, detail TEXT NOT NULL);
`);

function transaction(work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function hashPassword(password, salt = randomBytes(18).toString('hex')) {
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(password, salt, 64));
}

const temporaryPassword = () => `Pg7-${randomBytes(12).toString('base64url')}`;
const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
const workspace = () => db.prepare('SELECT revision, data FROM workspace WHERE id = 1').get();
const credential = (uid) => db.prepare('SELECT * FROM credentials WHERE uid = ?').get(uid);
const revoke = (uid) => db.prepare('DELETE FROM sessions WHERE uid = ?').run(uid);

function setCredential(uid, password, changeRequired) {
  db.prepare(`INSERT INTO credentials (uid, secret, change_required) VALUES (?, ?, ?)
    ON CONFLICT(uid) DO UPDATE SET secret = excluded.secret, change_required = excluded.change_required,
    failed = 0, blocked = 0`).run(uid, hashPassword(password), Number(changeRequired));
}

function logAccess(user, ok, detail) {
  db.prepare('INSERT INTO access_log (date, uid, email, ok, detail) VALUES (?, ?, ?, ?, ?)')
    .run(time(), user?.id || '', user?.email || '', Number(ok), detail);
  db.exec('DELETE FROM access_log WHERE id <= (SELECT max(id) FROM access_log) - 200');
}

function initialize() {
  const mode = demo ? 'demo' : 'normal';
  const existing = db.prepare('SELECT mode, data FROM workspace WHERE id = 1').get();
  if (existing) {
    if (existing.mode !== mode) throw new Error('Este banco pertence a outro modo de execução.');
    const current = JSON.parse(existing.data);
    if (!Object.hasOwn(current, 'metas')) {
      current.metas = demo ? demoGoals(current.users) : [];
      db.prepare('UPDATE workspace SET data = ?, revision = revision + 1 WHERE id = 1').run(JSON.stringify(current));
    }
    return;
  }
  const admin = {
    id: 'u1', nome: 'Administrador', cargo: 'Administrador do sistema', email: (process.env.ADMIN_EMAIL || 'admin@painel.local').trim().toLowerCase(),
    cor: '#1f6f5c', perfil: 'Administrador', ativo: true, capacidade: 6
  };
  const initial = demo ? demoState() : { users: [admin], projetos: [], reunioes: [], acoes: [] };
  initial.metas = demo ? demoGoals(initial.users) : [];
  validateState(initial);
  const password = demo ? demoPassword : (process.env.ADMIN_PASSWORD || temporaryPassword());
  if (!demo) validatePassword(password);
  db.prepare('INSERT INTO workspace (id, mode, revision, data) VALUES (1, ?, 0, ?)').run(mode, JSON.stringify(initial));
  for (const user of initial.users) setCredential(user.id, password, !demo);
  return demo ? null : { email: admin.email, generatedPassword: process.env.ADMIN_PASSWORD ? null : password };
}

if (process.argv.includes('--recover-admin')) {
  const email = (process.argv[3] || process.env.ADMIN_EMAIL || 'admin@painel.local').trim().toLowerCase();
  const password = transaction(() => {
    const snapshot = workspace();
    if (!snapshot) throw new Error('O painel ainda não foi inicializado neste banco.');
    const { users } = JSON.parse(snapshot.data);
    const admin = users.find((user) => user.email.toLowerCase() === email && user.ativo && user.perfil === 'Administrador');
    if (!admin) throw new Error('Administrador ativo não encontrado.');
    const temporary = temporaryPassword();
    setCredential(admin.id, temporary, true);
    revoke(admin.id);
    logAccess(admin, true, 'senha redefinida no servidor');
    return temporary;
  });
  db.close();
  console.log('Senha temporária para ' + email + ': ' + password);
  process.exit();
}

const initialAdmin = transaction(initialize);
const invitations = meetingInvitations(db, workspace, demo);
const demoUsers = demo ? demoState().users : [];
const dummyPassword = hashPassword(temporaryPassword());
if (initialAdmin) {
  console.log(`Primeiro acesso: ${initialAdmin.email}`);
  if (initialAdmin.generatedPassword) console.log(`Senha temporária: ${initialAdmin.generatedPassword}`);
}

function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128 || !/[a-zA-Z]/.test(value) || !/\d/.test(value)) {
    throw new HttpError(422, 'Use de 8 a 128 caracteres, com letras e números.');
  }
}

function createSession(user, remember) {
  const token = randomBytes(32).toString('hex');
  const duration = remember ? 30 * 24 * hour : 12 * hour;
  db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
  db.prepare('INSERT INTO sessions (token, uid, expires, remember) VALUES (?, ?, ?, ?)')
    .run(tokenHash(token), user.id, Date.now() + duration, Number(remember));
  return cookie(token, remember ? duration / 1000 : undefined);
}

function cookie(token, age) {
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}${age === undefined ? '' : `; Max-Age=${age}`}`;
}

function sessionKey(req) {
  const token = (req.headers.cookie || '').split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  return /^[a-f0-9]{64}$/.test(token || '') ? tokenHash(token) : '';
}

function session(req, allowPending = false) {
  const key = sessionKey(req);
  const stored = db.prepare('SELECT * FROM sessions WHERE token = ? AND expires > ?').get(key, Date.now());
  if (!stored) throw new HttpError(401, 'Entre novamente para continuar.');
  const snapshot = workspace();
  const state = JSON.parse(snapshot.data);
  const user = state.users.find((person) => person.id === stored.uid);
  const auth = user && credential(user.id);
  if (!user?.ativo || !auth || auth.blocked || (!allowPending && auth.change_required)) {
    throw new HttpError(401, 'Entre novamente para continuar.');
  }
  return { key, user, auth, state, revision: snapshot.revision, remember: Boolean(stored.remember) };
}

function publicState(current) {
  let users = current.state.users;
  let acessos = [];
  if (current.user.perfil === 'Administrador') {
    const authById = new Map(db.prepare('SELECT uid, change_required, failed, blocked, last_login FROM credentials').all()
      .map((item) => [item.uid, item]));
    users = users.map((user) => {
      const auth = authById.get(user.id);
      return { ...user, trocarSenha: Boolean(auth.change_required), bloqueado: Boolean(auth.blocked),
        tentativas: auth.failed, ultimoAcesso: auth.last_login };
    });
    acessos = db.prepare('SELECT date AS data, uid, email, ok, detail AS det FROM access_log ORDER BY id DESC LIMIT 12').all();
  }
  const lidas = JSON.parse(db.prepare('SELECT data FROM reads WHERE uid = ?').get(current.user.id)?.data || '[]');
  return { uid: current.user.id, revision: current.revision, data: { ...current.state, users, lidas, acessos, ...invitations.status(current) } };
}

const loginAttempts = new Map();
function limitLogin(address) {
  const now = Date.now();
  for (const [key, attempt] of loginAttempts) {
    if (attempt.until <= now) loginAttempts.delete(key);
  }
  const attempt = loginAttempts.get(address) || { count: 0, until: now + 15 * 60 * 1000 };
  if (++attempt.count > 50) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.');
  loginAttempts.set(address, attempt);
}

function login(req, body) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body.password;
  if (!emailPattern.test(email) || email.length > 254 || typeof password !== 'string' || !password || password.length > 128) {
    throw new HttpError(400, 'Informe um e-mail e uma senha válidos.');
  }
  limitLogin(req.socket.remoteAddress);
  return transaction(() => {
    const snapshot = workspace();
    const state = JSON.parse(snapshot.data);
    const user = state.users.find((person) => person.email.toLowerCase() === email);
    const auth = user && credential(user.id);
    const valid = verifyPassword(password, auth?.secret || dummyPassword);
    if (!auth || !user.ativo || auth.blocked || !valid) {
      if (auth && user.ativo && !auth.blocked && !valid) {
        const failed = auth.failed + 1;
        db.prepare('UPDATE credentials SET failed = ?, blocked = ? WHERE uid = ?').run(failed, Number(failed >= maxAttempts), user.id);
        if (failed >= maxAttempts) revoke(user.id);
      }
      logAccess(user || { email }, false, 'tentativa de login recusada');
      return null;
    }
    db.prepare('UPDATE credentials SET failed = 0, last_login = ? WHERE uid = ?').run(time(), user.id);
    db.prepare('DELETE FROM sessions WHERE token = ?').run(sessionKey(req));
    const sessionCookie = createSession(user, body.remember === true);
    logAccess(user, true, auth.change_required ? 'primeiro acesso' : 'login');
    const payload = auth.change_required ? { pending: { id: user.id, nome: user.nome } }
      : publicState({ user, state, revision: snapshot.revision });
    return { payload, sessionCookie };
  });
}

function changePassword(req, body) {
  validatePassword(body.password);
  return transaction(() => {
    const current = session(req, true);
    const { user, auth } = current;
    if (!auth.change_required && (typeof body.current !== 'string' || body.current.length > 128 || !verifyPassword(body.current, auth.secret))) {
      limitLogin(req.socket.remoteAddress);
      throw new HttpError(400, 'Senha atual incorreta.');
    }
    if (verifyPassword(body.password, auth.secret)) throw new HttpError(422, 'Escolha uma senha diferente da atual.');
    setCredential(user.id, body.password, false);
    revoke(user.id);
    logAccess(user, true, 'senha alterada');
    return { payload: publicState(current), sessionCookie: createSession(user, current.remember) };
  });
}

function attachments(state) {
  const files = new Map();
  for (const [rows, key] of [[state.projetos, 'anexos'], [state.acoes, 'evidencias']]) {
    for (const row of rows) {
      for (const file of row[key]) {
        if (!file.arquivoId) continue;
        if (files.has(file.arquivoId)) throw new HttpError(422, 'Anexo duplicado.');
        files.set(file.arquivoId, { key, owner: row.id, file });
      }
    }
  }
  return files;
}

function saveAttachments(before, after, upload) {
  const previous = attachments(before);
  const next = attachments(after);
  const added = [...next].filter(([id]) => !previous.has(id));
  if (added.length !== Number(upload !== undefined) || (added.length && added[0][0] !== upload?.id)) {
    throw new HttpError(422, 'O arquivo precisa acompanhar os dados do anexo.');
  }
  for (const [id, metadata] of previous) {
    if (!next.has(id)) db.prepare('DELETE FROM attachments WHERE id = ?').run(id);
    else if (!isDeepStrictEqual(metadata, next.get(id))) throw new HttpError(422, 'Os dados do arquivo anexado não podem ser alterados.');
  }
  if (!added.length) return;
  const encoded = upload.content;
  if (typeof encoded !== 'string' || encoded.length > Math.ceil(fileLimit / 3) * 4) {
    throw new HttpError(413, 'Cada arquivo pode ter até 5 MB.');
  }
  const content = Buffer.from(encoded, 'base64');
  if (content.length > fileLimit) throw new HttpError(413, 'Cada arquivo pode ter até 5 MB.');
  if (content.toString('base64') !== encoded) throw new HttpError(422, 'Conteúdo de arquivo inválido.');
  const [[id, { file }]] = added;
  if (file.nome.length > 255 || /[\x00-\x1f\x7f]/.test(file.nome)) throw new HttpError(422, 'Nome de arquivo inválido.');
  db.prepare('INSERT INTO attachments (id, name, content) VALUES (?, ?, ?)').run(id, file.nome, content);
}

function saveState(req, body) {
  const { revision, data, lidas } = body;
  if (!Number.isSafeInteger(revision) || !Array.isArray(lidas) || lidas.length > 20_000 ||
      !lidas.every((key) => typeof key === 'string' && /^[a-z0-9-]{1,90}$/i.test(key))) {
    throw new HttpError(422, 'Versão ou notificações inválidas.');
  }
  validateState(data);
  return transaction(() => {
    const current = session(req);
    if (revision !== current.revision) throw new HttpError(409, 'Os dados mudaram em outra sessão. O painel foi atualizado. Repita a alteração.');
    authorizeState(current.state, data, current.user, goalDate.format(new Date()));
    saveAttachments(current.state, data, body.upload);
    const previous = new Map(current.state.users.map((user) => [user.id, user]));
    const credentials = [];
    for (const user of data.users) {
      const old = previous.get(user.id);
      previous.delete(user.id);
      if (!old) {
        const password = temporaryPassword();
        setCredential(user.id, password, true);
        credentials.push({ id: user.id, password });
        logAccess(user, true, `usuário criado por ${current.user.nome}`);
      } else if (old.ativo !== user.ativo || old.perfil !== user.perfil || old.email !== user.email) {
        if (user.id !== current.user.id) revoke(user.id);
        logAccess(user, true, `cadastro atualizado por ${current.user.nome}`);
      }
    }
    for (const [uid, user] of previous) {
      revoke(uid);
      db.prepare('DELETE FROM credentials WHERE uid = ?').run(uid);
      db.prepare('DELETE FROM reads WHERE uid = ?').run(uid);
      logAccess(user, true, `usuário excluído por ${current.user.nome}`);
    }
    const reads = JSON.parse(db.prepare('SELECT data FROM reads WHERE uid = ?').get(current.user.id)?.data || '[]');
    const savedReads = [...new Set([...reads, ...lidas])].slice(-20_000);
    db.prepare('INSERT INTO reads (uid, data) VALUES (?, ?) ON CONFLICT(uid) DO UPDATE SET data = excluded.data')
      .run(current.user.id, JSON.stringify(savedReads));
    if (!isDeepStrictEqual(current.state, data)) {
      if (!isDeepStrictEqual(current.state.reunioes, data.reunioes)) invitations.enqueue(current.state, data);
      current.revision += 1;
      db.prepare('UPDATE workspace SET revision = ?, data = ? WHERE id = 1').run(current.revision, JSON.stringify(data));
    }
    current.state = data;
    current.user = data.users.find((user) => user.id === current.user.id);
    return { ...publicState(current), credentials };
  });
}

function manageUser(req, body, operation) {
  return transaction(() => {
    const current = session(req);
    if (current.user.perfil !== 'Administrador') throw new HttpError(403, 'Acesso restrito à administração.');
    const user = current.state.users.find((person) => person.id === body.id);
    if (!user) throw new HttpError(404, 'Usuário não encontrado.');
    if (user.id === current.user.id) throw new HttpError(422, 'Use a opção de alterar sua própria senha.');
    let password;
    if (operation === 'reset-password') {
      password = temporaryPassword();
      setCredential(user.id, password, true);
      revoke(user.id);
      logAccess(user, true, `senha redefinida por ${current.user.nome}`);
    } else {
      const blocked = !credential(user.id).blocked;
      db.prepare('UPDATE credentials SET blocked = ?, failed = 0 WHERE uid = ?').run(Number(blocked), user.id);
      if (blocked) revoke(user.id);
      logAccess(user, true, `${blocked ? 'bloqueado' : 'desbloqueado'} por ${current.user.nome}`);
    }
    return { ...publicState(current), password };
  });
}

async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new HttpError(415, 'Envie o conteúdo em JSON.');
  }
  if (Number(req.headers['content-length']) > limit) throw new HttpError(413, 'Dados acima do limite permitido.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      req.resume();
      throw new HttpError(413, 'Dados acima do limite permitido.');
    }
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (record(body)) return body;
  } catch {
    // A resposta é a mesma para JSON malformado e para valores que não sejam objetos.
  }
  throw new HttpError(400, 'Conteúdo JSON inválido.');
}

function checkOrigin(req) {
  const expected = process.env.PUBLIC_ORIGIN || `${secure ? 'https' : 'http'}://${req.headers.host}`;
  if (req.headers['sec-fetch-site'] === 'cross-site' || (req.headers.origin && req.headers.origin !== expected)) {
    throw new HttpError(403, 'Origem da solicitação inválida.');
  }
}

function json(res, status, value, sessionCookie) {
  if (sessionCookie) res.setHeader('Set-Cookie', sessionCookie);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

// A conexão de leitura percebe commits feitos pelo servidor e pelo comando de recuperação.
const syncDb = new DatabaseSync(filename, { readOnly: true });
syncDb.exec('PRAGMA busy_timeout = 5000');
const dataVersion = syncDb.prepare('PRAGMA data_version');
const validSession = syncDb.prepare('SELECT 1 FROM sessions WHERE token = ? AND expires > ?');
const streams = new Map();
let seenVersion = dataVersion.get().data_version;
let lastHeartbeat = Date.now();

function openStream(req, res) {
  checkOrigin(req);
  const { key } = transaction(() => session(req));
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no'
  });
  res.on('close', () => streams.delete(res));
  streams.set(res, key);
  res.write('retry: 2000\nevent: atualizar\ndata: {}\n\n');
}

setInterval(() => {
  if (!streams.size) return;
  const now = Date.now();
  const version = dataVersion.get().data_version;
  const changed = version !== seenVersion;
  const heartbeat = now - lastHeartbeat >= 15_000;
  if (!changed && !heartbeat) return;
  seenVersion = version;
  if (heartbeat) lastHeartbeat = now;
  for (const [res, key] of streams) {
    if (!validSession.get(key, now)) {
      res.end('event: sessao\ndata: {}\n\n');
    } else if (!res.write(changed ? 'event: atualizar\ndata: {}\n\n' : ': keepalive\n\n')) {
      res.destroy();
    }
  }
}, 500).unref();

const server = createServer({ requestTimeout: 30_000, headersTimeout: 10_000 }, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'");
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const route = `${req.method} ${path}`;
    if (route === 'GET /' || route === 'GET /portal-do-gestor.html') {
      return sendStatic(req, res, html, 'no-cache');
    }
    if (req.method === 'GET' && assets.has(path)) {
      const entry = assets.get(path);
      const version = new URL(req.url, 'http://localhost').searchParams.get('v');
      return sendStatic(req, res, entry, version === entry.hash ? 'public, max-age=31536000, immutable' : 'no-cache');
    }
    if (route === 'GET /api/session') {
      return transaction(() => {
        let current;
        try { current = session(req, true); }
        catch (error) { if (error.status !== 401) throw error; }
        const payload = !current ? {} : current.auth.change_required
          ? { pending: { id: current.user.id, nome: current.user.nome } } : publicState(current);
        return json(res, 200, { ...payload, demoUsers });
      });
    }
    if (route === 'GET /api/updates') return openStream(req, res);
    if (req.method === 'GET' && /^\/api\/files\/[a-z][a-z0-9-]{0,50}$/i.test(path)) {
      const file = transaction(() => {
        session(req);
        return db.prepare('SELECT name, content FROM attachments WHERE id = ?').get(path.split('/').at(-1));
      });
      if (!file) throw new HttpError(404, 'Arquivo não encontrado.');
      const encodedName = encodeURIComponent(file.name.toWellFormed()).replace(/['()*]/g, (char) => '%' + char.charCodeAt(0).toString(16));
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': file.content.length,
        'Content-Disposition': "attachment; filename*=UTF-8''" + encodedName });
      return res.end(file.content);
    }
    if (req.method !== 'POST' || !path.startsWith('/api/')) throw new HttpError(404, 'Endereço não encontrado.');
    checkOrigin(req);
    const body = await readJson(req);
    if (route === 'POST /api/login') {
      const result = login(req, body);
      if (!result) throw new HttpError(401, 'E-mail ou senha inválidos, ou acesso indisponível.');
      return json(res, 200, result.payload, result.sessionCookie);
    }
    if (route === 'POST /api/logout') {
      transaction(() => {
        let current;
        try { current = session(req, true); }
        catch (error) { if (error.status !== 401) throw error; }
        if (current) logAccess(current.user, true, 'logout');
        db.prepare('DELETE FROM sessions WHERE token = ?').run(sessionKey(req));
      });
      return json(res, 200, {}, cookie('', 0));
    }
    if (route === 'POST /api/password') {
      const result = changePassword(req, body);
      return json(res, 200, result.payload, result.sessionCookie);
    }
    if (route === 'POST /api/state') return json(res, 200, saveState(req, body));
    if (route === 'POST /api/meetings/resend-calendar') {
      return json(res, 200, transaction(() => {
        const current = session(req);
        invitations.resend(current, body.id);
        return publicState(current);
      }));
    }
    if (route === 'POST /api/users/reset-password' || route === 'POST /api/users/toggle-block') {
      return json(res, 200, manageUser(req, body, path.split('/').at(-1)));
    }
    if (route === 'POST /api/demo/reset' && demo) {
      transaction(() => {
        if (session(req).user.perfil !== 'Administrador') throw new HttpError(403, 'Acesso restrito à administração.');
        db.exec('DELETE FROM sessions; DELETE FROM credentials; DELETE FROM reads; DELETE FROM attachments; DELETE FROM access_log; DELETE FROM workspace');
        initialize();
      });
      return json(res, 200, { demoUsers }, cookie('', 0));
    }
    throw new HttpError(404, 'Endereço não encontrado.');
  } catch (error) {
    if (!(error instanceof HttpError)) console.error(error);
    if (!res.destroyed && !res.headersSent) {
      json(res, error.status || 500, { message: error.status ? error.message : 'Não foi possível concluir a solicitação.' });
    }
  }
});

server.listen(port, host, () => {
  invitations.start();
  const address = host.includes(':') ? `[${host}]` : host;
  console.log(`Painel de Gestão em ${process.env.PUBLIC_ORIGIN || `http://${address}:${server.address().port}`}${demo ? ' (demonstração)' : ''}`);
});
