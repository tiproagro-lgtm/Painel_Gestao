import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { brotliCompressSync, constants as zlibConstants, gzipSync } from 'node:zlib';
import { databaseSchema, openDatabase } from './db.js';
import { demoAvisos, demoDepartments, demoEspacos, demoState } from './demo.js';
import { demoGoals } from './demo-goals.js';
import { accessMail } from './access-mail.js';
import { auditoria, contexto, diferencas, origem } from './auditoria.js';
import { quadroDeAvisos } from './avisos.js';
import { espacos as espacosDb, rotuloTipo as rotuloEspaco } from './espacos.js';
import { captcha } from './captcha.js';
import { meetingInvitations, smtpConfig } from './meeting-invitations.js';
import { pastaSegura } from './pasta.js';
import { authorizeState, canReadAttachment, emailPattern, HttpError, mergeHidden, pruneCustomFields, record, seedStructure, validateState,
  visibleState } from './state.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const demo = process.argv.includes('--demo');
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const secure = process.env.SECURE_COOKIE === '1';
const local = ['127.0.0.1', '::1', 'localhost'].includes(host);
if (!local && (demo || !secure)) throw new Error('Acesso remoto requer o modo normal com HTTPS e SECURE_COOKIE=1.');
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
const assets = new Map(['metas.js', 'meta-status.js', 'responsivo.js', 'xlsx.js', 'espacos.js', 'espacos.css', 'responsivo.css', 'manifest.webmanifest',
  'favicon.png', 'logo-branca.png', 'slogan.png', 'icone-180.png', 'icone-192.png', 'icone-512.png'].map((name) =>
  ['/' + name, packed(readFileSync(resolve(root, 'public', name)), assetTypes[name.slice(name.lastIndexOf('.'))])]));
// Os arquivos estáticos recebem a versão no endereço para poderem ficar em cache no navegador.
const versioned = ['/responsivo.css', '/responsivo.js', '/metas.js', '/xlsx.js', '/espacos.js', '/espacos.css'];
// AMBIENTE=teste (ou outro nome) marca a página com uma faixa, para não confundir com a produção.
const ambiente = String(process.env.AMBIENTE || '').trim().slice(0, 40).replace(/[^\p{L}\p{N} ._-]/gu, '');
const escapar = (text) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
function marcarAmbiente(page) {
  if (!ambiente) return page;
  const nome = escapar(ambiente.toUpperCase());
  const faixa = `<div id="faixaAmbiente" role="status" style="position:fixed;left:50%;top:4px;transform:translateX(-50%);` +
    `z-index:2147483000;pointer-events:none;background:#d97706;color:#fff;font:700 11px/1.2 system-ui,sans-serif;` +
    `letter-spacing:.06em;padding:3px 12px;border-radius:0 0 8px 8px;opacity:.95;box-shadow:0 2px 10px rgba(0,0,0,.35);white-space:nowrap">` +
    `${nome}<span class="faixa-ambiente-longa"> · ambiente de testes, não é a produção</span></div>` +
    `<style>@media (max-width:600px){.faixa-ambiente-longa{display:none}}</style>` +
    `<div aria-hidden="true" style="position:fixed;inset:0 0 auto 0;height:4px;background:#d97706;z-index:2147483000;pointer-events:none"></div>`;
  return page.replace('<title>', `<title>[${nome}] `).replace(/<body([^>]*)>/, (tag) => tag + faixa);
}
const html = packed(Buffer.from(marcarAmbiente(versioned.reduce((page, path) =>
  page.replaceAll(`"${path}"`, `"${path}?v=${assets.get(path).hash}"`),
readFileSync(resolve(root, 'public/portal-do-gestor.html'), 'utf8')))), 'text/html; charset=utf-8');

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

const db = await openDatabase({ schema: databaseSchema(demo), demo, max: process.argv.includes('--recover-admin') ? 1 : 10 });
const transaction = (work) => db.transaction(work);
const pasta = pastaSegura(db);
const avisos = quadroDeAvisos(db);
const espacos = espacosDb(db);
const audit = auditoria(db);
const today = () => goalDate.format(new Date());

function hashPassword(password, salt = randomBytes(18).toString('hex')) {
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(password, salt, 64));
}

const temporaryPassword = () => `Pg7-${randomBytes(12).toString('base64url')}`;
const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
const workspace = () => db.get('SELECT revision, data FROM workspace WHERE id = 1');
const credential = (uid) => db.get('SELECT * FROM credentials WHERE uid = ?', uid);
const revoke = (uid) => db.run('DELETE FROM sessions WHERE uid = ?', uid);

async function setCredential(uid, password, changeRequired) {
  await db.run(`INSERT INTO credentials (uid, secret, change_required) VALUES (?, ?, ?)
    ON CONFLICT(uid) DO UPDATE SET secret = excluded.secret, change_required = excluded.change_required,
    failed = 0, blocked = 0`, uid, hashPassword(password), Number(changeRequired));
  await db.run('DELETE FROM password_recovery WHERE uid = ?', uid);
}

async function logAccess(user, ok, detail) {
  await db.run('INSERT INTO access_log (date, uid, email, ok, detail) VALUES (?, ?, ?, ?, ?)',
    time(), user?.id || '', user?.email || '', Number(ok), detail);
  await db.run('DELETE FROM access_log WHERE id <= (SELECT max(id) FROM access_log) - 200');
}

async function initialize() {
  const mode = demo ? 'demo' : 'normal';
  const existing = await db.get('SELECT mode, data FROM workspace WHERE id = 1');
  if (existing) {
    if (existing.mode !== mode) throw new Error('Este banco pertence a outro modo de execução.');
    const current = JSON.parse(existing.data);
    let migrated = false;
    if (!Object.hasOwn(current, 'metas')) {
      current.metas = demo ? demoGoals(current.users) : [];
      migrated = true;
    }
    // 1.6.0: cadastro de departamentos e áreas/setores, criado com as áreas que já estavam em uso.
    if (!Object.hasOwn(current, 'areas') || !Object.hasOwn(current, 'departamentos')) {
      seedStructure(current, demo ? demoDepartments : {});
      migrated = true;
      console.log(`Cadastro de áreas criado com ${current.areas.length} área(s) já usadas no painel.`);
    }
    if (migrated) await db.run('UPDATE workspace SET data = ?, revision = revision + 1 WHERE id = 1', JSON.stringify(current));
    return;
  }
  const admin = {
    id: 'u1', nome: 'Administrador', cargo: 'Administrador do sistema', email: (process.env.ADMIN_EMAIL || 'admin@painel.local').trim().toLowerCase(),
    cor: '#00703c', perfil: 'Administrador', ativo: true, capacidade: 6
  };
  const initial = demo ? demoState() : { users: [admin], projetos: [], reunioes: [], acoes: [] };
  initial.metas = demo ? demoGoals(initial.users) : [];
  seedStructure(initial, demo ? demoDepartments : {});
  validateState(initial);
  const password = demo ? demoPassword : (process.env.ADMIN_PASSWORD || temporaryPassword());
  if (!demo) validatePassword(password);
  await db.run('INSERT INTO workspace (id, mode, revision, data) VALUES (1, ?, 0, ?)', mode, JSON.stringify(initial));
  for (const user of initial.users) await setCredential(user.id, password, !demo);
  if (demo) await avisos.exemplo(demoAvisos(initial));
  if (demo) await espacos.exemplo(demoEspacos());
  if (demo) await audit.exemplo(initial);
  return demo ? null : { email: admin.email, generatedPassword: process.env.ADMIN_PASSWORD ? null : password };
}

if (process.argv.includes('--recover-admin')) {
  const email = (process.argv[3] || process.env.ADMIN_EMAIL || 'admin@painel.local').trim().toLowerCase();
  const password = await transaction(async () => {
    const snapshot = await workspace();
    if (!snapshot) throw new Error('O painel ainda não foi inicializado neste banco.');
    const { users } = JSON.parse(snapshot.data);
    const admin = users.find((user) => user.email.toLowerCase() === email && user.ativo && user.perfil === 'Administrador');
    if (!admin) throw new Error('Administrador ativo não encontrado.');
    const temporary = temporaryPassword();
    await setCredential(admin.id, temporary, true);
    await revoke(admin.id);
    await logAccess(admin, true, 'senha redefinida no servidor');
    await audit.registrar(null, { categoria: 'usuarios', acao: 'Redefiniu a senha no servidor', alvo: admin.nome, alvoTipo: 'usuario',
      alvoId: admin.id, detalhe: 'Comando --recover-admin' });
    return temporary;
  });
  await db.close();
  console.log('Senha temporária para ' + email + ': ' + password);
  process.exit();
}

const initialAdmin = await transaction(initialize);
const invitations = await meetingInvitations(db, workspace, demo);
const mail = accessMail(demo ? null : smtpConfig());
const demoUsers = demo ? demoState().users : [];
const challenges = captcha();
// 1.19.0: o código da imagem é conferido no servidor antes de olhar e-mail e senha; cada código vale uma tentativa.
function requireCaptcha(body) {
  if (!challenges.check(body.captchaId, body.captcha)) {
    const error = new HttpError(400, 'Código de verificação incorreto ou expirado. Digite o novo código da imagem.');
    error.captcha = true;
    throw error;
  }
}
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

async function createSession(user, remember) {
  const token = randomBytes(32).toString('hex');
  const duration = remember ? 30 * 24 * hour : 12 * hour;
  await db.run('DELETE FROM sessions WHERE expires <= ?', Date.now());
  await db.run('INSERT INTO sessions (token, uid, expires, remember) VALUES (?, ?, ?, ?)',
    tokenHash(token), user.id, Date.now() + duration, Number(remember));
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

async function session(req, allowPending = false) {
  const key = sessionKey(req);
  const stored = await db.get('SELECT * FROM sessions WHERE token = ? AND expires > ?', key, Date.now());
  if (!stored) throw new HttpError(401, 'Entre novamente para continuar.');
  const snapshot = await workspace();
  const state = JSON.parse(snapshot.data);
  const user = state.users.find((person) => person.id === stored.uid);
  const auth = user && await credential(user.id);
  if (!user?.ativo || !auth || auth.blocked || (!allowPending && auth.change_required)) {
    throw new HttpError(401, 'Entre novamente para continuar.');
  }
  return { key, user, auth, state, revision: snapshot.revision, remember: Boolean(stored.remember) };
}

async function publicState(current) {
  // O Membro só recebe os projetos, reuniões e ações com que tem vínculo; quem não é Administrador
  // só recebe os indicadores com vínculo ou do seu departamento / setor (ver visibleState).
  const state = visibleState(current.state, current.user);
  let users = state.users;
  let acessos = [];
  if (current.user.perfil === 'Administrador') {
    const authById = new Map((await db.all('SELECT uid, change_required, failed, blocked, last_login FROM credentials'))
      .map((item) => [item.uid, item]));
    users = users.map((user) => {
      const auth = authById.get(user.id);
      return { ...user, trocarSenha: Boolean(auth.change_required), bloqueado: Boolean(auth.blocked),
        tentativas: auth.failed, ultimoAcesso: auth.last_login };
    });
    acessos = await db.all('SELECT date AS data, uid, email, ok, detail AS det FROM access_log ORDER BY id DESC LIMIT 12');
  }
  const lidas = JSON.parse((await db.get('SELECT data FROM reads WHERE uid = ?', current.user.id))?.data || '[]');
  return { uid: current.user.id, revision: current.revision,
    // A Pasta Segura de cada pessoa só vai para a própria sessão, qualquer que seja o perfil.
    data: { ...state, users, lidas, acessos, pasta: await pasta.listar(current.user.id),
      // 1.20.0: só os avisos destinados à pessoa (e os que ela pode editar).
      avisos: await avisos.listar(current.state, current.user, today()),
      // 1.28.0: só os espaços que a pessoa vê, sem o conteúdo dos documentos.
      espacos: await espacos.listar(current.state, current.user),
      emailAcesso: mail.enabled, ...await invitations.status({ ...current, state }) } };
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

async function login(req, body) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body.password;
  if (!emailPattern.test(email) || email.length > 254 || typeof password !== 'string' || !password || password.length > 128) {
    throw new HttpError(400, 'Informe um e-mail e uma senha válidos.');
  }
  requireCaptcha(body);
  limitLogin(req.socket.remoteAddress);
  return transaction(async () => {
    const snapshot = await workspace();
    const state = JSON.parse(snapshot.data);
    const user = state.users.find((person) => person.email.toLowerCase() === email);
    const auth = user && await credential(user.id);
    const valid = verifyPassword(password, auth?.secret || dummyPassword);
    // 1.18.0: a senha temporária de "Esqueci minha senha" também entra (e só então substitui a senha atual).
    const recovery = auth && await db.get('SELECT secret, expires FROM password_recovery WHERE uid = ?', user.id);
    const recoveryOk = verifyPassword(password, recovery?.secret || dummyPassword);
    const recovered = Boolean(!valid && recoveryOk && Number(recovery.expires) > Date.now());
    // Quem foi bloqueado por errar a senha pode se desbloquear com a recuperação; o bloqueio do administrador continua valendo.
    const usable = auth && user.ativo && (!auth.blocked || (recovered && auth.failed >= maxAttempts));
    if (!usable || !(valid || recovered)) {
      if (auth && user.ativo && !auth.blocked && !valid && !recovered) {
        const failed = auth.failed + 1;
        await db.run('UPDATE credentials SET failed = ?, blocked = ? WHERE uid = ?', failed, Number(failed >= maxAttempts), user.id);
        if (failed >= maxAttempts) await revoke(user.id);
      }
      await logAccess(user || { email }, false, 'tentativa de login recusada');
      const motivo = !user ? 'e-mail não cadastrado' : !auth || !user.ativo ? 'usuário inativo'
        : auth.blocked ? 'usuário bloqueado' : auth.failed + 1 >= maxAttempts ? 'senha incorreta: acesso bloqueado após 5 tentativas'
          : `senha incorreta (${auth.failed + 1}ª tentativa)`;
      await audit.registrar(user || { email }, { categoria: 'acesso', acao: 'Login recusado', ok: false, detalhe: `${email}: ${motivo}` });
      return null;
    }
    if (recovered) {
      await setCredential(user.id, password, true);
      await revoke(user.id);
      auth.change_required = 1;
      await logAccess(user, true, 'entrou com a senha temporária de recuperação');
    } else if (recovery) {
      // Lembrou a senha: a senha temporária pedida deixa de valer.
      await db.run('DELETE FROM password_recovery WHERE uid = ?', user.id);
    }
    await db.run('UPDATE credentials SET failed = 0, last_login = ? WHERE uid = ?', time(), user.id);
    await db.run('DELETE FROM sessions WHERE token = ?', sessionKey(req));
    const sessionCookie = await createSession(user, body.remember === true);
    await logAccess(user, true, auth.change_required ? 'primeiro acesso' : 'login');
    await audit.registrar(user, { categoria: 'acesso', acao: recovered ? 'Entrou com senha de recuperação'
      : auth.change_required ? 'Primeiro acesso' : 'Entrou no sistema', detalhe: body.remember === true ? 'Manter conectado por 30 dias' : '' });
    const payload = auth.change_required ? { pending: { id: user.id, nome: user.nome } }
      : await publicState({ user, state, revision: snapshot.revision });
    return { payload, sessionCookie };
  });
}

// 1.18.0: "Esqueci minha senha". A resposta é sempre a mesma, exista ou não o e-mail, e o envio
// acontece depois da resposta, para que o tempo de resposta também não revele se a conta existe.
const recoveryWindow = 60 * 60 * 1000;
const recoveryByAddress = new Map();
const recoveryByEmail = new Map();
const captchaByAddress = new Map();
function allow(map, key, max, windowMs) {
  const now = Date.now();
  for (const [name, entry] of map) {
    if (entry.until <= now) map.delete(name);
  }
  const entry = map.get(key) || { count: 0, until: now + windowMs };
  map.set(key, entry);
  return ++entry.count <= max;
}

async function forgotPassword(req, body) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!emailPattern.test(email) || email.length > 254) throw new HttpError(400, 'Informe um e-mail válido.');
  requireCaptcha(body);
  if (!allow(recoveryByAddress, req.socket.remoteAddress, 30, 15 * 60 * 1000)) {
    throw new HttpError(429, 'Muitos pedidos de recuperação. Aguarde alguns minutos e tente novamente.');
  }
  // Até 3 e-mails por hora para o mesmo endereço; acima disso o pedido é ignorado em silêncio.
  if (!allow(recoveryByEmail, email, 3, recoveryWindow)) return null;
  return transaction(async () => {
    const state = JSON.parse((await workspace()).data);
    const user = state.users.find((person) => person.email.toLowerCase() === email);
    const auth = user && await credential(user.id);
    if (!auth || !user.ativo || (auth.blocked && auth.failed < maxAttempts)) return null;
    const password = temporaryPassword();
    await db.run(`INSERT INTO password_recovery (uid, secret, expires) VALUES (?, ?, ?)
      ON CONFLICT(uid) DO UPDATE SET secret = excluded.secret, expires = excluded.expires`,
    user.id, hashPassword(password), Date.now() + recoveryWindow);
    await logAccess(user, true, 'recuperação de senha solicitada');
    await audit.registrar(user, { categoria: 'acesso', acao: 'Pediu recuperação de senha', detalhe: 'Esqueci minha senha' });
    return { user, password };
  });
}

function changePassword(req, body) {
  validatePassword(body.password);
  return transaction(async () => {
    const current = await session(req, true);
    const { user, auth } = current;
    if (!auth.change_required && (typeof body.current !== 'string' || body.current.length > 128 || !verifyPassword(body.current, auth.secret))) {
      limitLogin(req.socket.remoteAddress);
      throw new HttpError(400, 'Senha atual incorreta.');
    }
    if (verifyPassword(body.password, auth.secret)) throw new HttpError(422, 'Escolha uma senha diferente da atual.');
    await setCredential(user.id, body.password, false);
    await revoke(user.id);
    await logAccess(user, true, 'senha alterada');
    await audit.registrar(user, { categoria: 'acesso', acao: auth.change_required ? 'Criou a senha pessoal' : 'Alterou a própria senha' });
    return { payload: await publicState(current), sessionCookie: await createSession(user, current.remember) };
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

async function saveAttachments(before, after, upload) {
  const previous = attachments(before);
  const next = attachments(after);
  const added = [...next].filter(([id]) => !previous.has(id));
  if (added.length !== Number(upload !== undefined) || (added.length && added[0][0] !== upload?.id)) {
    throw new HttpError(422, 'O arquivo precisa acompanhar os dados do anexo.');
  }
  for (const [id, metadata] of previous) {
    if (!next.has(id)) await db.run('DELETE FROM attachments WHERE id = ?', id);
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
  await db.run('INSERT INTO attachments (id, name, content) VALUES (?, ?, ?)', id, file.nome, content);
}

function saveState(req, body) {
  const { revision, data, lidas } = body;
  if (!Number.isSafeInteger(revision) || !Array.isArray(lidas) || lidas.length > 20_000 ||
      !lidas.every((key) => typeof key === 'string' && /^[a-z0-9-]{1,90}$/i.test(key))) {
    throw new HttpError(422, 'Versão ou notificações inválidas.');
  }
  return transaction(async () => {
    const current = await session(req);
    // Uma aba aberta antes da atualização para a 1.6.0 não envia o cadastro de áreas: mantém o que está salvo.
    if (record(data) && !Object.hasOwn(data, 'areas') && !Object.hasOwn(data, 'departamentos')) {
      data.departamentos = current.state.departamentos;
      data.areas = current.state.areas;
    }
    mergeHidden(current.state, data, current.user);
    validateState(data);
    if (revision !== current.revision) throw new HttpError(409, 'Os dados mudaram em outra sessão. O painel foi atualizado. Repita a alteração.');
    authorizeState(current.state, data, current.user, goalDate.format(new Date()));
    pruneCustomFields(data);
    await saveAttachments(current.state, data, body.upload);
    // 1.21.0: um registro de monitoramento por item criado, alterado ou excluído nesta gravação.
    const eventos = diferencas(current.state, data);
    for (const evento of eventos.slice(0, 200)) await audit.registrar(current.user, evento);
    if (eventos.length > 200) {
      await audit.registrar(current.user, { categoria: eventos[200].categoria, acao: 'Alterou vários itens',
        detalhe: `Mais ${eventos.length - 200} alteração(ões) na mesma gravação` });
    }
    const previous = new Map(current.state.users.map((user) => [user.id, user]));
    const credentials = [];
    for (const user of data.users) {
      const old = previous.get(user.id);
      previous.delete(user.id);
      if (!old) {
        const password = temporaryPassword();
        await setCredential(user.id, password, true);
        credentials.push({ id: user.id, password, user });
        await logAccess(user, true, `usuário criado por ${current.user.nome}`);
      } else if (old.ativo !== user.ativo || old.perfil !== user.perfil || old.email !== user.email) {
        if (user.id !== current.user.id) await revoke(user.id);
        await logAccess(user, true, `cadastro atualizado por ${current.user.nome}`);
      }
    }
    for (const [uid, user] of previous) {
      await revoke(uid);
      await db.run('DELETE FROM credentials WHERE uid = ?', uid);
      await db.run('DELETE FROM reads WHERE uid = ?', uid);
      await pasta.removerUsuario(uid);
      await avisos.removerUsuario(uid);
      await espacos.removerUsuario(uid);
      await logAccess(user, true, `usuário excluído por ${current.user.nome}`);
    }
    const reads = JSON.parse((await db.get('SELECT data FROM reads WHERE uid = ?', current.user.id))?.data || '[]');
    const savedReads = [...new Set([...reads, ...lidas])].slice(-20_000);
    const readsJson = JSON.stringify(savedReads);
    if (readsJson !== JSON.stringify(reads)) {
      await db.run('INSERT INTO reads (uid, data) VALUES (?, ?) ON CONFLICT(uid) DO UPDATE SET data = excluded.data',
        current.user.id, readsJson);
    }
    if (!isDeepStrictEqual(current.state, data)) {
      if (!isDeepStrictEqual(current.state.reunioes, data.reunioes)) await invitations.enqueue(current.state, data);
      current.revision += 1;
      await db.run('UPDATE workspace SET revision = ?, data = ? WHERE id = 1', current.revision, JSON.stringify(data));
    }
    current.state = data;
    current.user = data.users.find((user) => user.id === current.user.id);
    return { ...await publicState(current), credentials };
  });
}

function manageUser(req, body, operation) {
  return transaction(async () => {
    const current = await session(req);
    if (current.user.perfil !== 'Administrador') throw new HttpError(403, 'Acesso restrito à administração.');
    const user = current.state.users.find((person) => person.id === body.id);
    if (!user) throw new HttpError(404, 'Usuário não encontrado.');
    if (user.id === current.user.id) throw new HttpError(422, 'Use a opção de alterar sua própria senha.');
    let password;
    if (operation === 'reset-password') {
      password = temporaryPassword();
      await setCredential(user.id, password, true);
      await revoke(user.id);
      await logAccess(user, true, `senha redefinida por ${current.user.nome}`);
      await audit.registrar(current.user, { categoria: 'usuarios', acao: 'Redefiniu a senha', alvo: user.nome, alvoTipo: 'usuario', alvoId: user.id });
      current.reset = user;
    } else {
      const blocked = !(await credential(user.id)).blocked;
      await db.run('UPDATE credentials SET blocked = ?, failed = 0 WHERE uid = ?', Number(blocked), user.id);
      if (blocked) await revoke(user.id);
      await logAccess(user, true, `${blocked ? 'bloqueado' : 'desbloqueado'} por ${current.user.nome}`);
      await audit.registrar(current.user, { categoria: 'usuarios', acao: blocked ? 'Bloqueou usuário' : 'Desbloqueou usuário',
        alvo: user.nome, alvoTipo: 'usuario', alvoId: user.id });
    }
    return { ...await publicState(current), password, reset: current.reset };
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

const publicOrigin = (req) => process.env.PUBLIC_ORIGIN || `${secure ? 'https' : 'http'}://${req.headers.host}`;

// Envia as credenciais depois do commit, para não segurar a transação enquanto o SMTP responde.
async function mailCredentials(req, user, password, kind) {
  const status = await mail.send(user, password, publicOrigin(req), kind);
  if (status !== 'sem-smtp') {
    const detail = kind === 'recuperacao'
      ? (status === 'enviado' ? 'senha de recuperação enviada por e-mail' : 'falha no envio da senha de recuperação por e-mail')
      : (status === 'enviado' ? 'credenciais enviadas por e-mail' : 'falha no envio das credenciais por e-mail');
    await logAccess(user, status === 'enviado', detail).catch(() => {});
    await audit.registrar(null, { categoria: 'acesso', ok: status === 'enviado', alvo: user.nome, alvoTipo: 'usuario', alvoId: user.id,
      acao: status === 'enviado' ? 'Enviou e-mail de acesso' : 'Falha no envio de e-mail de acesso',
      detalhe: `${kind === 'recuperacao' ? 'Senha de recuperação' : kind === 'redefinida' ? 'Senha redefinida' : 'Credenciais de primeiro acesso'} para ${user.email}` }).catch(() => {});
  }
  return status;
}

function checkOrigin(req) {
  const expected = publicOrigin(req);
  if (req.headers['sec-fetch-site'] === 'cross-site' || (req.headers.origin && req.headers.origin !== expected)) {
    throw new HttpError(403, 'Origem da solicitação inválida.');
  }
}

function json(res, status, value, sessionCookie) {
  if (sessionCookie) res.setHeader('Set-Cookie', sessionCookie);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

// O PostgreSQL avisa (LISTEN/NOTIFY) sobre commits do servidor e do comando de recuperação.
const streams = new Map();
let pendingChange = false;
let lastHeartbeat = Date.now();
let ticking = false;
await db.listen(() => { pendingChange = true; });

async function openStream(req, res) {
  checkOrigin(req);
  const { key } = await transaction(() => session(req));
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no'
  });
  res.on('close', () => streams.delete(res));
  streams.set(res, key);
  res.write('retry: 2000\nevent: atualizar\ndata: {}\n\n');
}

async function notifyStreams() {
  if (!streams.size) {
    pendingChange = false;
    return;
  }
  const now = Date.now();
  const changed = pendingChange;
  const heartbeat = now - lastHeartbeat >= 15_000;
  if (!changed && !heartbeat) return;
  pendingChange = false;
  if (heartbeat) lastHeartbeat = now;
  const open = new Set((await db.all('SELECT token FROM sessions WHERE token = ANY(?) AND expires > ?',
    [...new Set(streams.values())], now)).map((row) => row.token));
  for (const [res, key] of streams) {
    if (!open.has(key)) {
      res.end('event: sessao\ndata: {}\n\n');
    } else if (!res.write(changed ? 'event: atualizar\ndata: {}\n\n' : ': keepalive\n\n')) {
      res.destroy();
    }
  }
}

setInterval(() => {
  if (ticking) return;
  ticking = true;
  notifyStreams().catch((error) => console.error('Falha ao avisar as sessões abertas.', error.code || error.message))
    .finally(() => { ticking = false; });
}, 500).unref();

// Quem está com o painel aberto agora: as sessões com a atualização ao vivo conectada.
async function conectados() {
  const tokens = [...new Set(streams.values())];
  if (!tokens.length) return [];
  const rows = await db.all('SELECT token, uid FROM sessions WHERE token = ANY(?) AND expires > ?', tokens, Date.now());
  const abas = new Map();
  for (const key of streams.values()) {
    const uid = rows.find((row) => row.token === key)?.uid;
    if (uid) abas.set(uid, (abas.get(uid) || 0) + 1);
  }
  return [...abas].map(([uid, total]) => ({ uid, abas: total }));
}

// Projeto ou ação a que pertence um anexo, para o registro de download.
function dono(state, id) {
  const projeto = state.projetos.find((row) => row.anexos.some((file) => file.arquivoId === id));
  if (projeto) return { alvoTipo: 'projeto', alvoId: projeto.id, detalhe: `Anexo do projeto ${projeto.nome}` };
  const acao = state.acoes.find((row) => row.evidencias.some((file) => file.arquivoId === id));
  return acao ? { alvoTipo: 'acao', alvoId: acao.id, detalhe: `Evidência da ação ${acao.oque}` } : {};
}

const server = createServer({ requestTimeout: 30_000, headersTimeout: 10_000 }, (req, res) => contexto.run(origem(req), () => atender(req, res)));

async function atender(req, res) {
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
      const payload = await transaction(async () => {
        let current;
        try { current = await session(req, true); }
        catch (error) { if (error.status !== 401) throw error; }
        return !current ? {} : current.auth.change_required
          ? { pending: { id: current.user.id, nome: current.user.nome } } : publicState(current);
      });
      return json(res, 200, { ...payload, demoUsers });
    }
    if (route === 'GET /api/captcha') {
      // Desenhar a imagem custa alguns milissegundos de CPU; o limite evita que alguém ocupe o servidor só com isso.
      if (!allow(captchaByAddress, req.socket.remoteAddress, 120, 60 * 1000)) {
        throw new HttpError(429, 'Muitos pedidos de código de verificação. Aguarde um minuto e tente novamente.');
      }
      return json(res, 200, challenges.create());
    }
    if (route === 'GET /api/updates') return await openStream(req, res);
    if (req.method === 'GET' && /^\/api\/files\/[a-z][a-z0-9-]{0,50}$/i.test(path)) {
      const file = await transaction(async () => {
        const current = await session(req);
        const id = path.split('/').at(-1);
        if (!canReadAttachment(current.state, current.user, id)) return null;
        const stored = await db.get('SELECT name, content FROM attachments WHERE id = ?', id);
        if (stored) await audit.registrar(current.user, { categoria: 'arquivos', acao: 'Baixou arquivo', alvo: stored.name, ...dono(current.state, id) });
        return stored;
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
      const result = await login(req, body);
      if (!result) throw new HttpError(401, 'E-mail ou senha inválidos, ou acesso indisponível.');
      return json(res, 200, result.payload, result.sessionCookie);
    }
    if (route === 'POST /api/logout') {
      await transaction(async () => {
        let current;
        try { current = await session(req, true); }
        catch (error) { if (error.status !== 401) throw error; }
        if (current) await logAccess(current.user, true, 'logout');
        if (current) await audit.registrar(current.user, { categoria: 'acesso', acao: 'Saiu do sistema' });
        await db.run('DELETE FROM sessions WHERE token = ?', sessionKey(req));
      });
      return json(res, 200, {}, cookie('', 0));
    }
    if (route === 'POST /api/password/forgot') {
      const target = await forgotPassword(req, body);
      if (target) {
        if (demo) console.log(`Demonstração: senha temporária de recuperação para ${target.user.email}: ${target.password}`);
        mailCredentials(req, target.user, target.password, 'recuperacao').catch(() => {});
      }
      return json(res, 200, { message: 'Se o e-mail estiver cadastrado e ativo, você vai receber uma senha temporária em alguns minutos.' });
    }
    if (route === 'POST /api/password') {
      const result = await changePassword(req, body);
      return json(res, 200, result.payload, result.sessionCookie);
    }
    if (route === 'POST /api/state') {
      const result = await saveState(req, body);
      result.credentials = await Promise.all(result.credentials.map(async ({ id, password, user }) =>
        ({ id, password, email: await mailCredentials(req, user, password, 'criada') })));
      return json(res, 200, result);
    }
    if (route === 'POST /api/meetings/resend-calendar') {
      return json(res, 200, await transaction(async () => {
        const current = await session(req);
        await invitations.resend({ ...current, state: visibleState(current.state, current.user) }, body.id);
        const reuniao = current.state.reunioes.find((item) => item.id === body.id);
        await audit.registrar(current.user, { categoria: 'reunioes', acao: 'Reenviou convite da reunião', alvo: reuniao?.titulo,
          alvoTipo: 'reuniao', alvoId: reuniao?.id });
        return publicState(current);
      }));
    }
    if (route === 'POST /api/pasta/salvar' || route === 'POST /api/pasta/excluir') {
      return json(res, 200, await transaction(async () => {
        const { user } = await session(req);
        const id = route.endsWith('salvar') ? await pasta.salvar(user.id, body.item) : await pasta.excluir(user.id, body.id);
        return { id, pasta: await pasta.listar(user.id) };
      }));
    }
    if (route === 'POST /api/avisos/salvar' || route === 'POST /api/avisos/excluir' || route === 'POST /api/avisos/lido') {
      return json(res, 200, await transaction(async () => {
        const current = await session(req);
        const operation = path.split('/').at(-1);
        const antes = operation === 'excluir' && typeof body.id === 'string' && await db.get('SELECT dados FROM avisos WHERE id = ?', body.id);
        const id = operation === 'salvar' ? await avisos.salvar(current.state, current.user, body.aviso)
          : operation === 'excluir' ? await avisos.excluir(current.user, body.id)
            : await avisos.marcarLido(current.state, current.user, body.id, today());
        if (operation !== 'lido') {
          const titulo = operation === 'excluir' ? (antes ? JSON.parse(antes.dados).titulo : '') : body.aviso.titulo;
          await audit.registrar(current.user, { categoria: 'avisos', alvo: titulo, alvoTipo: 'aviso', alvoId: operation === 'excluir' ? '' : id,
            acao: operation === 'excluir' ? 'Excluiu aviso' : body.aviso.id === undefined ? 'Publicou aviso' : 'Editou aviso' });
        }
        return { id, avisos: await avisos.listar(current.state, current.user, today()) };
      }));
    }
    if (route === 'POST /api/espacos/salvar' || route === 'POST /api/espacos/excluir') {
      return json(res, 200, await transaction(async () => {
        const current = await session(req);
        if (route.endsWith('salvar')) {
          const r = await espacos.salvar(current.state, current.user, body.item);
          const detalhe = r.antes && r.antes.nome !== r.nome ? `Nome: ${r.antes.nome} → ${r.nome}` : '';
          await audit.registrar(current.user, { categoria: 'espacos', alvo: r.nome, alvoTipo: 'espaco', alvoId: r.id, detalhe,
            acao: `${r.novo ? 'Criou' : 'Editou'} ${rotuloEspaco[r.tipo]}` });
          return { id: r.id, espacos: await espacos.listar(current.state, current.user) };
        }
        const r = await espacos.excluir(current.user, body.id);
        await audit.registrar(current.user, { categoria: 'espacos', alvo: r.item.nome, alvoTipo: 'espaco', alvoId: r.item.id,
          acao: `Mandou para a lixeira ${rotuloEspaco[r.item.tipo]}`, detalhe: r.total > 1 ? `Junto com ${r.total - 1} item(ns) que estavam dentro` : '' });
        return { espacos: await espacos.listar(current.state, current.user) };
      }));
    }
    // 1.33.0: lixeira (restaurar, excluir para sempre), arquivar/desarquivar e duplicar.
    if (['POST /api/espacos/restaurar', 'POST /api/espacos/excluir-definitivo', 'POST /api/espacos/arquivar', 'POST /api/espacos/duplicar'].includes(route)) {
      return json(res, 200, await transaction(async () => {
        const current = await session(req);
        const op = route.split('/').at(-1);
        let extra = {};
        if (op === 'restaurar') {
          const r = await espacos.restaurar(current.user, body.id);
          await audit.registrar(current.user, { categoria: 'espacos', alvo: r.item.nome, alvoTipo: 'espaco', alvoId: r.item.id, acao: `Restaurou ${rotuloEspaco[r.item.tipo]} da lixeira` });
        } else if (op === 'excluir-definitivo') {
          const r = await espacos.excluirDefinitivo(current.user, body.id);
          await audit.registrar(current.user, { categoria: 'espacos', alvo: r.item.nome, alvoTipo: 'espaco',
            acao: `Excluiu para sempre ${rotuloEspaco[r.item.tipo]}`, detalhe: r.total > 1 ? `Junto com ${r.total - 1} item(ns) que estavam dentro` : '' });
          extra = { listas: r.listas };
        } else if (op === 'arquivar') {
          const r = await espacos.arquivar(current.user, body.id, body.arquivar === true);
          await audit.registrar(current.user, { categoria: 'espacos', alvo: r.item.nome, alvoTipo: 'espaco', alvoId: r.item.id,
            acao: `${r.arquivado ? 'Arquivou' : 'Desarquivou'} ${rotuloEspaco[r.item.tipo]}` });
        } else {
          const r = await espacos.duplicar(current.state, current.user, body.id, body.opcoes);
          await audit.registrar(current.user, { categoria: 'espacos', alvo: r.nome, alvoTipo: 'espaco', alvoId: r.id,
            acao: `Duplicou ${rotuloEspaco[r.tipo]}`, detalhe: `Cópia de ${r.origem.nome} (${r.total} item(ns))` });
          extra = { id: r.id, mapa: r.mapa };
        }
        return { ...extra, espacos: await espacos.listar(current.state, current.user) };
      }));
    }
    if (route === 'POST /api/espacos/favoritos') {
      return json(res, 200, await transaction(async () => {
        const current = await session(req);
        const r = await espacos.salvarFavoritos(current.user, body.id, body.favoritos);
        await audit.registrar(current.user, { categoria: 'espacos', acao: 'Alterou favoritos', alvo: r.nome, alvoTipo: 'espaco', alvoId: r.id,
          detalhe: `${r.total} favorito(s)` });
        return { id: r.id, espacos: await espacos.listar(current.state, current.user) };
      }));
    }
    if (route === 'POST /api/espacos/documento' || route === 'POST /api/espacos/documento/salvar') {
      return json(res, 200, await transaction(async () => {
        const current = await session(req);
        if (route.endsWith('documento')) return espacos.lerDocumento(current.user, body.id);
        const r = await espacos.salvarDocumento(current.user, body.id, body.conteudo, body.base);
        await audit.registrar(current.user, { categoria: 'espacos', acao: 'Editou documento', alvo: r.nome, alvoTipo: 'espaco', alvoId: r.id });
        return { ...r, espacos: await espacos.listar(current.state, current.user) };
      }));
    }
    if (route === 'POST /api/auditoria') {
      return json(res, 200, await transaction(async () => {
        const current = await session(req);
        if (current.user.perfil !== 'Administrador') throw new HttpError(403, 'Acesso restrito à administração.');
        return audit.consultar(current.state, body, await conectados());
      }));
    }
    if (route === 'POST /api/balanco') {
      return json(res, 200, await transaction(async () => {
        const current = await session(req);
        if (current.user.perfil !== 'Administrador') throw new HttpError(403, 'Acesso restrito à administração.');
        return audit.balanco(current.state, body);
      }));
    }
    if (route === 'POST /api/users/reset-password' || route === 'POST /api/users/toggle-block') {
      const { reset, ...result } = await manageUser(req, body, path.split('/').at(-1));
      if (reset) result.email = await mailCredentials(req, reset, result.password, 'redefinida');
      return json(res, 200, result);
    }
    if (route === 'POST /api/demo/reset' && demo) {
      await transaction(async () => {
        if ((await session(req)).user.perfil !== 'Administrador') throw new HttpError(403, 'Acesso restrito à administração.');
        await db.exec('DELETE FROM sessions; DELETE FROM credentials; DELETE FROM reads; DELETE FROM attachments; DELETE FROM access_log; DELETE FROM pasta_segura; DELETE FROM password_recovery; DELETE FROM avisos_leitura; DELETE FROM avisos; DELETE FROM espacos; DELETE FROM auditoria; DELETE FROM workspace');
        await initialize();
      });
      return json(res, 200, { demoUsers }, cookie('', 0));
    }
    throw new HttpError(404, 'Endereço não encontrado.');
  } catch (error) {
    if (!(error instanceof HttpError)) console.error(error);
    if (!res.destroyed && !res.headersSent) {
      json(res, error.status || 500, { message: error.status ? error.message : 'Não foi possível concluir a solicitação.',
        ...(error.captcha ? { captcha: true } : {}) });
    }
  }
}

server.listen(port, host, () => {
  invitations.start();
  const address = host.includes(':') ? `[${host}]` : host;
  console.log(`Painel de Gestão em ${process.env.PUBLIC_ORIGIN || `http://${address}:${server.address().port}`}${demo ? ' (demonstração)' : ''}`);
});
