import { randomBytes } from 'node:crypto';
import { HttpError, record } from './state.js';

// Pasta Segura: tarefas, lembretes e anotações pessoais. Cada item pertence a um único usuário (uid) e todas as
// consultas filtram por ele, inclusive para administradores. Os itens não fazem parte do workspace compartilhado.

export const pastaSql = `
  CREATE TABLE IF NOT EXISTS pasta_segura (
    id TEXT PRIMARY KEY, uid TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('tarefa', 'lembrete', 'anotacao')),
    dados TEXT NOT NULL, criado BIGINT NOT NULL, atualizado BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS pasta_segura_uid ON pasta_segura (uid, tipo);
`;

const limitePorTipo = 500;
const reject = (message) => { throw new HttpError(422, message); };
const texto = (value, max, nome, obrigatorio) => {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string' || value.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) {
    reject(`${nome}: use até ${max} caracteres.`);
  }
  if (obrigatorio && !value.trim()) reject(`Preencha ${nome.toLowerCase()}.`);
  return value;
};
const valido = (value, pattern, check) => typeof value === 'string' && pattern.test(value) && check(value);
const data = (value) => valido(value, /^\d{4}-\d{2}-\d{2}$/, (v) => {
  const time = Date.parse(v + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === v;
});
const dataHora = (value) => valido(value, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, (v) => data(v.slice(0, 10)) &&
  Number(v.slice(11, 13)) < 24 && Number(v.slice(14, 16)) < 60);
const bool = (value) => value === true;

// Recebe o que o navegador enviou e devolve somente os campos conhecidos de cada tipo.
function limpar(tipo, item) {
  if (tipo === 'tarefa') {
    const prazo = item.prazo || '';
    if (prazo && !data(prazo)) reject('Prazo da tarefa inválido.');
    return { texto: texto(item.texto, 300, 'Tarefa', true).trim(), feita: bool(item.feita), prazo };
  }
  if (tipo === 'lembrete') {
    if (!dataHora(item.quando)) reject('Informe a data e a hora do lembrete.');
    return { titulo: texto(item.titulo, 200, 'Lembrete', true).trim(), texto: texto(item.texto, 2000, 'Detalhes'),
      quando: item.quando, concluido: bool(item.concluido) };
  }
  if (tipo === 'anotacao') {
    const titulo = texto(item.titulo, 200, 'Título').trim();
    const corpo = texto(item.texto, 20_000, 'Anotação');
    if (!titulo && !corpo.trim()) reject('A anotação está vazia.');
    return { titulo, texto: corpo, fixada: bool(item.fixada) };
  }
  return reject('Tipo de item inválido.');
}

export function pastaSegura(db) {
  const listar = async (uid) => (await db.all(
    'SELECT id, tipo, dados, criado, atualizado FROM pasta_segura WHERE uid = ? ORDER BY criado', uid))
    .map(({ id, tipo, dados, criado, atualizado }) => ({ id, tipo, ...JSON.parse(dados), criado, atualizado }));

  async function salvar(uid, item) {
    if (!record(item)) reject('Item inválido.');
    const now = Date.now();
    if (item.id === undefined) {
      const dados = limpar(item.tipo, item);
      const total = (await db.get('SELECT count(*) AS n FROM pasta_segura WHERE uid = ? AND tipo = ?', uid, item.tipo)).n;
      if (total >= limitePorTipo) reject(`Você pode guardar até ${limitePorTipo} itens deste tipo.`);
      const id = 'ps' + randomBytes(12).toString('hex');
      await db.run('INSERT INTO pasta_segura (id, uid, tipo, dados, criado, atualizado) VALUES (?, ?, ?, ?, ?, ?)',
        id, uid, item.tipo, JSON.stringify(dados), now, now);
      return id;
    }
    if (typeof item.id !== 'string' || !/^ps[a-f0-9]{24}$/.test(item.id)) reject('Item inválido.');
    // O filtro por uid garante que ninguém altera o item de outra pessoa, nem sabendo o id.
    const atual = await db.get('SELECT tipo FROM pasta_segura WHERE id = ? AND uid = ?', item.id, uid);
    if (!atual) throw new HttpError(404, 'Item não encontrado na sua Pasta Segura.');
    const dados = limpar(atual.tipo, item);
    await db.run('UPDATE pasta_segura SET dados = ?, atualizado = ? WHERE id = ? AND uid = ?',
      JSON.stringify(dados), now, item.id, uid);
    return item.id;
  }

  async function excluir(uid, id) {
    const { changes } = await db.run('DELETE FROM pasta_segura WHERE id = ? AND uid = ?', String(id ?? ''), uid);
    if (!changes) throw new HttpError(404, 'Item não encontrado na sua Pasta Segura.');
  }

  return {
    listar,
    salvar,
    excluir,
    // Ao excluir um usuário, a pasta dele vai junto.
    removerUsuario: (uid) => db.run('DELETE FROM pasta_segura WHERE uid = ?', uid)
  };
}
