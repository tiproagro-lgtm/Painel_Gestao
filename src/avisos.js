import { randomBytes } from 'node:crypto';
import { areaDepartment, HttpError, nameKey, record } from './state.js';

// 1.20.0: Quadro de avisos. Só Gestor e Administrador publicam. Cada aviso tem um público (todos, departamentos,
// áreas / setores, perfis ou pessoas) e o servidor só envia a cada pessoa os avisos destinados a ela.
// Quem publicou e os administradores também veem o aviso, para acompanhar a leitura e editar.

export const avisosSql = `
  CREATE TABLE IF NOT EXISTS avisos (
    id TEXT PRIMARY KEY, autor TEXT NOT NULL, dados TEXT NOT NULL, criado BIGINT NOT NULL, atualizado BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS avisos_leitura (
    aviso_id TEXT NOT NULL, uid TEXT NOT NULL, lido BIGINT NOT NULL, PRIMARY KEY (aviso_id, uid)
  );
`;

export const importancias = ['normal', 'importante', 'urgente'];
const perfis = ['Administrador', 'Gestor', 'Membro', 'Leitor'];
const limiteAvisos = 2000;
const limiteLista = 500;
const reject = (message) => { throw new HttpError(422, message); };
const deny = (message = 'Só gestores e administradores publicam e editam avisos.') => { throw new HttpError(403, message); };
const idPattern = /^av[a-f0-9]{24}$/;
const controle = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;

function texto(value, max, nome, obrigatorio) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string' || value.length > max || controle.test(value)) reject(`${nome}: use até ${max} caracteres.`);
  if (obrigatorio && !value.trim()) reject(`Preencha ${nome.toLowerCase()}.`);
  return value;
}
const data = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value + 'T00:00:00Z')) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;

function ids(value, validos, nome) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > limiteLista || !value.every((key) => typeof key === 'string')) reject(`${nome} inválidos.`);
  const unicos = [...new Set(value)];
  if (!unicos.every((key) => validos.has(key))) reject(`${nome}: um dos itens escolhidos não existe mais. Atualize a página.`);
  return unicos;
}

// Recebe o que o navegador enviou e devolve só os campos conhecidos.
function limpar(item, state) {
  const publico = record(item.publico) ? item.publico : reject('Escolha para quem é o aviso.');
  const limpo = {
    titulo: texto(item.titulo, 200, 'Título', true).trim(),
    texto: texto(item.texto, 5000, 'Texto do aviso'),
    importancia: importancias.includes(item.importancia) ? item.importancia : reject('Importância inválida.'),
    fixado: item.fixado === true,
    validade: item.validade ? (data(item.validade) ? item.validade : reject('Data de validade inválida.')) : '',
    publico: {
      todos: publico.todos === true,
      departamentos: ids(publico.departamentos, new Set((state.departamentos ?? []).map((row) => row.id)), 'Departamentos'),
      areas: ids(publico.areas, new Set((state.areas ?? []).map((row) => row.id)), 'Áreas / setores'),
      perfis: ids(publico.perfis, new Set(perfis), 'Perfis'),
      pessoas: ids(publico.pessoas, new Set(state.users.map((row) => row.id)), 'Pessoas')
    }
  };
  const p = limpo.publico;
  if (p.todos) Object.assign(p, { departamentos: [], areas: [], perfis: [], pessoas: [] });
  else if (!p.departamentos.length && !p.areas.length && !p.perfis.length && !p.pessoas.length) {
    reject('Escolha para quem é o aviso: todos, departamentos, áreas / setores, perfis ou pessoas.');
  }
  return limpo;
}

// O aviso é destinado à pessoa se ela se encaixa em qualquer um dos grupos escolhidos.
// Departamento: o departamento da área / setor da pessoa, ou o departamento sob sua gestão.
// Área / setor: a área / setor da pessoa, ou a área sob sua gestão.
export function destinado(state, user, aviso) {
  const p = aviso.publico;
  if (p.todos || p.pessoas.includes(user.id) || p.perfis.includes(user.perfil)) return true;
  const minhaArea = nameKey(user.area);
  const gestao = nameKey(user.areaGestao);
  const areas = (state.areas ?? []).filter((area) => p.areas.includes(area.id)).map((area) => nameKey(area.nome));
  if (minhaArea && areas.includes(minhaArea)) return true;
  if (gestao && areas.includes(gestao)) return true;
  if (!p.departamentos.length) return false;
  const dept = areaDepartment(state, user.area);
  if (dept && p.departamentos.includes(dept)) return true;
  return Boolean(gestao) && (state.departamentos ?? [])
    .some((item) => p.departamentos.includes(item.id) && nameKey(item.nome) === gestao);
}

const gestor = (user) => user.perfil === 'Administrador' || user.perfil === 'Gestor';
const podeEditar = (user, autor) => user.perfil === 'Administrador' || (user.perfil === 'Gestor' && autor === user.id);
const encerrado = (aviso, hoje) => Boolean(aviso.validade) && aviso.validade < hoje;

export function quadroDeAvisos(db) {
  const todos = async () => (await db.all('SELECT id, autor, dados, criado, atualizado FROM avisos ORDER BY criado DESC'))
    .map(({ id, autor, dados, criado, atualizado }) => ({ id, autor, ...JSON.parse(dados), criado, atualizado }));

  // Avisos que a pessoa recebe: os destinados a ela e ainda válidos. Quem publicou e os administradores
  // também recebem os seus (inclusive encerrados), com o resumo de leitura.
  async function listar(state, user, hoje) {
    const leituras = await db.all('SELECT aviso_id, uid, lido FROM avisos_leitura');
    const lidos = new Map();
    for (const row of leituras) {
      if (!lidos.has(row.aviso_id)) lidos.set(row.aviso_id, new Map());
      lidos.get(row.aviso_id).set(row.uid, row.lido);
    }
    const ativos = state.users.filter((person) => person.ativo);
    const out = [];
    for (const aviso of await todos()) {
      const meu = destinado(state, user, aviso);
      const editar = podeEditar(user, aviso.autor);
      if (!editar && !(meu && !encerrado(aviso, hoje))) continue;
      const leitura = lidos.get(aviso.id) ?? new Map();
      const item = { ...aviso, paraMim: meu, editar, lido: leitura.get(user.id) ?? null };
      if (editar) {
        const publico = ativos.filter((person) => destinado(state, person, aviso)).map((person) => person.id);
        item.leitura = { publico, lidos: publico.filter((uid) => leitura.has(uid)).map((uid) => [uid, leitura.get(uid)]) };
      } else {
        // Quem só recebe o aviso não precisa saber quem mais recebeu.
        delete item.publico;
      }
      out.push(item);
    }
    return out;
  }

  async function salvar(state, user, item) {
    if (!gestor(user)) deny();
    if (!record(item)) reject('Aviso inválido.');
    const dados = limpar(item, state);
    const now = Date.now();
    if (item.id === undefined) {
      const total = (await db.get('SELECT count(*) AS n FROM avisos')).n;
      if (total >= limiteAvisos) reject(`O quadro aceita até ${limiteAvisos} avisos. Exclua avisos antigos.`);
      const id = 'av' + randomBytes(12).toString('hex');
      await db.run('INSERT INTO avisos (id, autor, dados, criado, atualizado) VALUES (?, ?, ?, ?, ?)',
        id, user.id, JSON.stringify(dados), now, now);
      return id;
    }
    if (typeof item.id !== 'string' || !idPattern.test(item.id)) reject('Aviso inválido.');
    const atual = await db.get('SELECT autor FROM avisos WHERE id = ?', item.id);
    if (!atual) throw new HttpError(404, 'Aviso não encontrado. Ele pode ter sido excluído.');
    if (!podeEditar(user, atual.autor)) deny('Só quem publicou o aviso ou um administrador pode alterá-lo.');
    await db.run('UPDATE avisos SET dados = ?, atualizado = ? WHERE id = ?', JSON.stringify(dados), now, item.id);
    return item.id;
  }

  async function excluir(user, id) {
    if (!gestor(user)) deny();
    if (typeof id !== 'string' || !idPattern.test(id)) reject('Aviso inválido.');
    const atual = await db.get('SELECT autor FROM avisos WHERE id = ?', id);
    if (!atual) throw new HttpError(404, 'Aviso não encontrado. Ele pode ter sido excluído.');
    if (!podeEditar(user, atual.autor)) deny('Só quem publicou o aviso ou um administrador pode excluí-lo.');
    await db.run('DELETE FROM avisos_leitura WHERE aviso_id = ?', id);
    await db.run('DELETE FROM avisos WHERE id = ?', id);
  }

  // "Li o aviso": só vale para quem recebeu o aviso (destinado e ainda válido).
  async function marcarLido(state, user, id, hoje) {
    if (typeof id !== 'string' || !idPattern.test(id)) reject('Aviso inválido.');
    const row = await db.get('SELECT id, autor, dados FROM avisos WHERE id = ?', id);
    const aviso = row && { ...JSON.parse(row.dados), autor: row.autor };
    if (!aviso || !destinado(state, user, aviso) || encerrado(aviso, hoje)) {
      throw new HttpError(404, 'Aviso não encontrado. Ele pode ter sido excluído ou encerrado.');
    }
    await db.run('INSERT INTO avisos_leitura (aviso_id, uid, lido) VALUES (?, ?, ?) ON CONFLICT (aviso_id, uid) DO NOTHING',
      id, user.id, Date.now());
  }

  return {
    listar, salvar, excluir, marcarLido,
    removerUsuario: (uid) => db.run('DELETE FROM avisos_leitura WHERE uid = ?', uid),
    async exemplo(itens) {
      const now = Date.now();
      for (const [index, { autor, lidos = [], ...dados }] of itens.entries()) {
        const id = 'av' + randomBytes(12).toString('hex');
        const criado = now - (itens.length - index) * 3_600_000;
        await db.run('INSERT INTO avisos (id, autor, dados, criado, atualizado) VALUES (?, ?, ?, ?, ?)',
          id, autor, JSON.stringify(dados), criado, criado);
        for (const uid of lidos) await db.run('INSERT INTO avisos_leitura (aviso_id, uid, lido) VALUES (?, ?, ?)', id, uid, criado + 600_000);
      }
    }
  };
}
