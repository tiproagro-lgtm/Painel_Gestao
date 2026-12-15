import { isDeepStrictEqual as same } from 'node:util';
import { resultadoMeta } from '../public/meta-status.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const reject = (message) => { throw new HttpError(422, message); };
const deny = () => { throw new HttpError(403, 'Seu perfil não permite esta alteração.'); };
export const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
export const emailPattern = /^[a-z0-9.!#$%&*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const id = (value) => typeof value === 'string' && /^[a-z][a-z0-9-]{0,50}$/i.test(value);
const text = (value) => typeof value === 'string' && value.length <= 500_000;
const required = (value) => text(value) && Boolean(value.trim());
const number = (min, max) => (value) => typeof value === 'number' && value >= min && value <= max;
const nonnegative = (value) => number(0, Number.MAX_SAFE_INTEGER)(value) ||
  (typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value) && number(0, Number.MAX_SAFE_INTEGER)(Number(value)));
const emptyOr = (check) => (value) => value === '' || check(value);
const optional = (check) => (value) => value === undefined || check(value);
const month = (value) => typeof value === 'string' && /^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/.test(value);
const entries = (keyCheck, valueCheck) => (value) => record(value) &&
  Object.entries(value).every(([key, item]) => keyCheck(key) && valueCheck(item));
const oneOf = (...choices) => (value) => choices.includes(value);
const list = (check) => (value) => Array.isArray(value) && value.every(check);
const bool = (value) => typeof value === 'boolean';
const date = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
};
const shape = (fields) => (value) => record(value) &&
  Object.keys(value).every((key) => Object.hasOwn(fields, key)) &&
  Object.entries(fields).every(([key, check]) => check(value[key]));
const priority = oneOf('Baixa', 'Média', 'Alta', 'Crítica');
const history = list(shape({ data: text, user: text, texto: text }));
const fileFields = { nome: required, tam: text, data: text, arquivoId: optional(id) };
const presence = shape({ uid: id, presenca: oneOf('Confirmado', 'Ausente', 'Pendente') });
const goalNumber = number(-1e12, 1e12);
const monthlyGoal = shape({
  meta: optional(emptyOr(goalNumber)), real: optional(emptyOr(goalNumber)), obs: optional(text),
  lancadoEm: optional(emptyOr(date)), por: optional(emptyOr(id)),
  etapas: optional(entries(id, shape({
    feita: bool, obs: text, data: optional(emptyOr(date)), por: optional(emptyOr(id))
  })))
});

export const linkLimit = 500;
// 1.9.0: tarefas do checklist da ação. `data` e `por` são preenchidos pelo servidor ao marcar.
export const checklistLimit = 100;
const checkItem = shape({
  id, texto: (value) => required(value) && value.length <= 300, feita: bool,
  data: optional(emptyOr(date)), por: optional(emptyOr(id)),
  // 1.15.0: subação criada a partir de um comentário (posição do comentário na ação).
  comentario: optional((value) => Number.isInteger(value) && value >= 0),
  // 1.25.0: responsável e prazo da subação (opcionais).
  resp: optional(emptyOr(id)), prazo: optional(emptyOr(date))
});

// 1.26.0: colunas personalizadas da aba Ações do projeto. A definição fica no projeto (`colunas`);
// o valor de cada ação fica em `acao.campos`, pela id da coluna.
export const columnLimit = 20;
export const columnTypes = ['texto', 'numero', 'data', 'lista', 'check'];
const columnName = (value) => required(value) && value.length <= 60;
const column = shape({
  id, nome: columnName, tipo: oneOf(...columnTypes),
  opcoes: optional((value) => list(columnName)(value) && value.length <= 30),
  criadoPor: optional(id)
});
const fieldValue = (value) => (typeof value === 'string' && value.length <= 2000) || bool(value) ||
  (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1e15);
const fields = (value) => entries(id, fieldValue)(value) && Object.keys(value).length <= 100;

const schemas = {
  departamentos: shape({ id, nome: required }),
  areas: shape({ id, nome: required, departamento: emptyOr(id) }),
  users: shape({
    id, nome: required, cargo: required, email: (value) => typeof value === 'string' && value.length <= 254 && emailPattern.test(value),
    cor: (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value),
    perfil: oneOf('Administrador', 'Gestor', 'Membro', 'Leitor'), ativo: bool, capacidade: number(1, 50),
    area: optional(text), telefone: optional(text), entrada: optional(emptyOr(date)),
    gestor: optional(emptyOr(id)), areaGestao: optional(text), alcada: optional(emptyOr(nonnegative)),
    substituto: optional(emptyOr(id))
  }),
  projetos: shape({
    id, nome: required, descricao: text, objetivo: text, responsavel: id, equipe: list(id),
    inicio: date, fimPrevisto: date, fimReal: emptyOr(date), orcamento: emptyOr(nonnegative), prioridade: priority,
    status: oneOf('Planejamento', 'Em andamento', 'Pausado', 'Concluído', 'Cancelado'),
    marcos: list(shape({ id, nome: required, data: date, status: oneOf('Concluído', 'Pendente') })),
    anexos: list(shape(fileFields)), historico: history,
    colunas: optional(list(column))
  }),
  reunioes: shape({
    id, titulo: required, tipo: oneOf('Kick-off', 'Acompanhamento', 'Comitê', 'Diária', 'Outra'),
    data: date, hora: (value) => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value),
    duracao: number(5, 1440), local: text, organizador: id, projetoId: emptyOr(id), participantes: list(presence),
    pauta: text, ata: text, decisoes: list(text), recorrencia: oneOf('', 'Diária', 'Semanal', 'Quinzenal', 'Mensal'),
    anteriorId: emptyOr(id), ataEnviada: emptyOr(date), transcricao: optional(text)
  }),
  acoes: shape({
    id, oque: required, porque: text, onde: text, quando: date, quem: id, como: text, quanto: text,
    origem: oneOf('Projeto', 'Reunião', 'Avulsa'), projetoId: emptyOr(id), reuniaoId: emptyOr(id),
    status: oneOf('Não iniciada', 'Em andamento', 'Concluída', 'Cancelada'), prioridade: priority, pct: number(0, 100),
    comentarios: list(shape({ user: id, data: text, texto: required })), evidencias: list(shape({ ...fileFields, user: text })),
    reprogramacoes: list(shape({ de: date, para: date, motivo: required, data: text, user: text })),
    historico: history, criadaEm: date, criadoPor: id, metaId: optional(id), metaMes: optional(month),
    checklist: optional(list(checkItem)),
    campos: optional(fields),
    // 1.28.0: lista de um espaço onde a ação aparece (a lista fica na tabela espacos).
    listaId: optional(id),
    // 1.30.0: status personalizado da lista (id do status configurado no espaço, na pasta ou na lista).
    etapa: optional(id),
    // 1.31.0: etiquetas livres da ação (como as tags do ClickUp).
    etiquetas: optional((value) => Array.isArray(value) && value.length <= 10 &&
      value.every((tag) => typeof tag === 'string' && tag.trim().length > 0 && tag.length <= 30))
  }),
  metas: shape({
    id, nome: required, descricao: text, unidade: text, polaridade: oneOf('maior', 'menor', 'igual'),
    metaPadrao: goalNumber, tolerancia: number(0, 100), area: text, responsavel: id,
    projetoId: emptyOr(id), ativo: bool, valores: entries(month, monthlyGoal),
    etapas: list(shape({ id, nome: required })), historico: history,
    // 1.16.0: quem criou (carimbado pelo servidor) e pessoas vinculadas pelo criador.
    criadoPor: optional(id), vinculados: optional(list(id))
  })
};

const byId = (rows) => new Map(rows.map((row) => [row.id, row]));
export const structureName = (value) => (typeof value === 'string' ? value : '').trim().replace(/\s+/g, ' ');
export const nameKey = (value) => structureName(value).toLocaleLowerCase('pt-BR');

// Cria o cadastro de áreas/setores a partir dos nomes já usados nas pessoas e nos indicadores (versões até a 1.5.0).
// `groups` (opcional) agrupa as áreas em departamentos: { 'Departamento': ['Área', ...] }.
export function seedStructure(state, groups = {}) {
  const areas = new Map();
  for (const name of [...state.users.map((user) => user.area), ...(state.metas ?? []).map((goal) => goal.area)]) {
    const key = nameKey(name);
    if (key && !areas.has(key)) areas.set(key, structureName(name));
  }
  const departamentos = Object.keys(groups).map((nome, index) => ({ id: `dp${index + 1}`, nome }));
  const parent = new Map(departamentos.flatMap((dept) => groups[dept.nome].map((area) => [nameKey(area), dept.id])));
  state.departamentos = departamentos;
  state.areas = [...areas].map(([key, nome], index) => ({ id: `ar${index + 1}`, nome, departamento: parent.get(key) || '' }));
  return state;
}
const unique = (values) => values.length === new Set(values).size;
const collections = Object.keys(schemas);

export function validateState(state) {
  if (!record(state) || Object.keys(state).length !== collections.length) reject('Dados do painel inválidos.');
  for (const name of collections) {
    const rows = state[name];
    if (!list(schemas[name])(rows) || !unique(rows.map(({ id: key }) => key))) reject(`Dados inválidos em ${name}.`);
  }
  const users = byId(state.users);
  const projects = byId(state.projetos);
  const meetings = byId(state.reunioes);
  const goals = byId(state.metas);
  if (!unique(state.departamentos.map((dept) => nameKey(dept.nome)))) reject('Já existe um departamento com este nome.');
  if (!unique(state.areas.map((area) => nameKey(area.nome)))) reject('Já existe uma área / setor com este nome.');
  const departments = byId(state.departamentos);
  if (state.areas.some((area) => area.departamento && !departments.has(area.departamento))) reject('Departamento da área inválido.');
  const userRef = (key) => !key || users.has(key);
  if (!unique(state.users.map((user) => user.email.toLowerCase()))) reject('Já existe alguém com este e-mail.');
  if (state.users.some((user) => !userRef(user.gestor) || !userRef(user.substituto))) reject('Gestor ou substituto inválido.');
  for (const project of state.projetos) {
    if (!users.has(project.responsavel) || !project.equipe.every(userRef)) reject('Equipe ou responsável do projeto inválido.');
    if (project.fimPrevisto < project.inicio) reject('Término previsto antes do início.');
    if (!unique(project.marcos.map((milestone) => milestone.id))) reject('Marcos duplicados.');
    const cols = project.colunas ?? [];
    if (cols.length > columnLimit) reject(`Use até ${columnLimit} colunas personalizadas por projeto.`);
    if (!unique(cols.map((col) => col.id)) || !unique(cols.map((col) => nameKey(col.nome)))) reject('Já existe uma coluna com este nome.');
    if (cols.some((col) => col.tipo === 'lista' && (!col.opcoes?.length || !unique(col.opcoes.map(nameKey))))) {
      reject('Uma coluna de lista precisa de opções com nomes distintos.');
    }
  }
  for (const meeting of state.reunioes) {
    if (!users.has(meeting.organizador) || !meeting.participantes.every((person) => users.has(person.uid)) ||
        !unique(meeting.participantes.map((person) => person.uid))) reject('Organizador ou participantes inválidos.');
    if ((meeting.projetoId && !projects.has(meeting.projetoId)) ||
        (meeting.anteriorId && (!meetings.has(meeting.anteriorId) || meeting.anteriorId === meeting.id))) reject('Vínculo de reunião inválido.');
  }
  for (const action of state.acoes) {
    if (!users.has(action.quem) || (action.projetoId && !projects.has(action.projetoId)) ||
        (action.reuniaoId && !meetings.has(action.reuniaoId))) reject('Responsável, projeto ou reunião da ação inválido.');
    if ((action.origem === 'Projeto' && (!action.projetoId || action.reuniaoId)) ||
        (action.origem === 'Reunião' && !action.reuniaoId) ||
        (action.origem === 'Avulsa' && (action.projetoId || action.reuniaoId))) reject('Origem da ação inválida.');
    if (action.status === 'Concluída' && action.pct !== 100) reject('Uma ação concluída precisa ter 100% de progresso.');
    const checklist = action.checklist ?? [];
    if (checklist.length > checklistLimit || !unique(checklist.map((item) => item.id))) reject(`Use até ${checklistLimit} tarefas no checklist.`);
    const subacoes = checklist.filter((item) => item.comentario !== undefined);
    if (subacoes.some((item) => item.comentario >= action.comentarios.length) ||
        !unique(subacoes.map((item) => item.comentario))) reject('Subação ligada a um comentário inválido.');
    if (checklist.some((item) => item.resp && !users.has(item.resp))) reject('Responsável da subação inválido.');
    if (action.status === 'Concluída' && subacoes.some((item) => !item.feita)) {
      reject('Conclua as subações antes de concluir a ação.');
    }
    if (Boolean(action.metaId) !== Boolean(action.metaMes) || (action.metaId && !goals.has(action.metaId))) reject('Vínculo com indicador inválido.');
  }
  for (const goal of state.metas) {
    if (!users.has(goal.responsavel) || (goal.projetoId && !projects.has(goal.projetoId))) reject('Responsável ou projeto do indicador inválido.');
    if (goal.etapas.length > 50 || !unique(goal.etapas.map((step) => step.id)) ||
        !unique(goal.etapas.map((step) => step.nome.toLowerCase()))) reject('Use até 50 etapas com nomes distintos.');
    const links = goal.vinculados ?? [];
    if (links.length > linkLimit || !unique(links) || !links.every((key) => users.has(key)) ||
        (goal.criadoPor && !users.has(goal.criadoPor))) reject('Pessoas vinculadas ao indicador inválidas.');
  }
}

function changes(before, after) {
  const old = byId(before);
  const next = byId(after);
  return [...new Set([...old.keys(), ...next.keys()])]
    .map((key) => [old.get(key), next.get(key)])
    .filter(([previous, current]) => !same(previous, current));
}

export function authorizeState(before, next, actor, today) {
  const admin = actor.perfil === 'Administrador';
  const manager = admin || actor.perfil === 'Gestor';
  const member = actor.perfil === 'Membro';
  const userChanges = changes(before.users, next.users);

  if ((changes(before.departamentos, next.departamentos).length || changes(before.areas, next.areas).length) && !manager) deny();

  for (const [old, user] of userChanges) {
    if (!manager || (!admin && (old?.perfil === 'Administrador' || user?.perfil === 'Administrador'))) deny();
    if (old?.id === actor.id && (!user?.ativo || user.perfil !== actor.perfil)) deny();
  }

  for (const [old, project] of changes(before.projetos, next.projetos)) {
    const columnsChanged = Boolean(project) && checkColumns(old, project, actor, admin);
    if (manager) continue;
    if (!member || !old || !project ||
        !same({ ...old, anexos: project.anexos, historico: project.historico, colunas: project.colunas }, project) ||
        !appended(old.anexos, project.anexos) || !prepended(old.historico, project.historico) ||
        project.anexos.length - old.anexos.length + (columnsChanged ? 1 : 0) !== project.historico.length - old.historico.length) deny();
  }

  for (const [old, meeting] of changes(before.reunioes, next.reunioes)) {
    if (manager) continue;
    if (member && meeting?.organizador === actor.id && (!old || old.organizador === actor.id)) continue;
    if (!old || !meeting) deny();
    const participantes = old.participantes.map((person) => person.uid === actor.id
      ? (meeting.participantes.find((entry) => entry.uid === actor.id) ?? person) : person);
    if (!same({ ...old, participantes }, meeting)) deny();
  }

  for (const [old, action] of changes(before.acoes, next.acoes)) {
    if (!action) {
      if (!manager) deny();
      continue;
    }
    stampChecklist(old, action, actor, today);
    if (!old) {
      if ((!manager && !member) || action.criadoPor !== actor.id) deny();
      if (!action.comentarios.every((comment) => comment.user === actor.id)) deny();
      continue;
    }
    if (action.criadoPor !== old.criadoPor || action.criadaEm !== old.criadaEm ||
        action.metaId !== old.metaId || action.metaMes !== old.metaMes ||
        !appended(old.comentarios, action.comentarios) ||
        !action.comentarios.slice(old.comentarios.length).every((comment) => comment.user === actor.id)) deny();
    if (manager || (member && old.quem === actor.id)) continue;
    if (member && onlyOwnSubactions(old, action, actor)) continue;
    if (member && onlyOwnColumnValues(old, action, actor, next)) continue;
    if (!member || action.comentarios.length === old.comentarios.length ||
        !same({ ...old, comentarios: action.comentarios, historico: action.historico }, action) ||
        !prepended(old.historico, action.historico) ||
        action.historico.length - old.historico.length !== action.comentarios.length - old.comentarios.length) deny();
  }
  const people = new Set(next.users.map((user) => user.id));
  for (const [old, goal] of changes(before.metas, next.metas)) {
    if (!goal || (!old && !manager) || ((old?.ativo ?? true) !== goal.ativo && !admin)) deny();
    // 1.16.0: o servidor registra quem criou; só o criador (ou um administrador) muda as pessoas vinculadas.
    // Indicadores criados antes da 1.16.0 não têm criador: gestores e administradores podem vincular.
    if (!old) goal.criadoPor = actor.id;
    else if (goal.criadoPor !== old.criadoPor) deny();
    if (old && linksChanged(old, goal, people) && !admin && !(old.criadoPor ? old.criadoPor === actor.id : manager)) deny();
    if (!manager && (!member || !old.ativo || old.responsavel !== actor.id ||
        !same({ ...old, valores: goal.valores, historico: goal.historico }, goal))) deny();
    if (old && !prepended(old.historico, goal.historico)) deny();
    checkGoalMonths(old, goal, actor, manager, today);
  }
}

// Tirar da lista uma pessoa excluída do cadastro não conta como mudança de vínculo.
function linksChanged(old, goal, people) {
  const before = new Set(old.vinculados ?? []);
  const after = new Set(goal.vinculados ?? []);
  return [...after].some((key) => !before.has(key)) || [...before].some((key) => !after.has(key) && people.has(key));
}

function checkGoalMonths(old, goal, actor, manager, today) {
  const previous = old?.valores ?? {};
  if (Object.keys(previous).some((key) => !Object.hasOwn(goal.valores, key))) deny();
  const stepIds = new Set(goal.etapas.map((step) => step.id));
  for (const [key, value] of Object.entries(goal.valores)) {
    const prior = previous[key] ?? {};
    if (same(prior, value)) continue;
    if (!manager && value.meta !== prior.meta &&
        (prior.meta !== undefined || value.meta !== goal.metaPadrao)) deny();
    const meta = value.meta ?? goal.metaPadrao;
    if (resultadoMeta(meta, value.real, goal.polaridade, goal.tolerancia) === 'fora' && !value.obs?.trim()) {
      reject('Resultado fora da meta. Informe a causa e o que será feito.');
    }
    const hasResult = value.real !== undefined && value.real !== '';
    if (hasResult && value.meta === undefined) value.meta = meta;
    value.lancadoEm = hasResult ? prior.lancadoEm || today : '';
    value.por = hasResult ? prior.por || actor.id : '';
    const priorSteps = prior.etapas ?? {};
    const steps = value.etapas ?? {};
    for (const [step, entry] of Object.entries(steps)) {
      const last = Object.hasOwn(priorSteps, step) ? priorSteps[step] : undefined;
      if (!stepIds.has(step) && !same(entry, last)) deny();
      entry.data = entry.feita ? (last?.feita ? last.data : today) : '';
      entry.por = entry.feita ? (last?.feita ? last.por : actor.id) : '';
    }
    value.etapas = { ...priorSteps, ...steps };
  }
}

// Quem marcou e quando: mantém o registro de quem marcou primeiro; desmarcar limpa.
function stampChecklist(old, action, actor, today) {
  if (!action.checklist) return;
  const previous = new Map((old?.checklist ?? []).map((item) => [item.id, item]));
  for (const item of action.checklist) {
    const last = previous.get(item.id);
    item.data = item.feita ? (last?.feita ? last.data || '' : today) : '';
    item.por = item.feita ? (last?.feita ? last.por || '' : actor.id) : '';
  }
}

// 1.25.0: o responsável por uma subação (sem ser o responsável pela ação) só marca ou desmarca
// as subações dele; pode comentar junto. Nada mais na ação muda.
// `data` e `por` são carimbados pelo servidor (stampChecklist), então não entram na comparação.
const bare = ({ data, por, ...item }) => item;
function onlyOwnSubactions(old, action, actor) {
  const before = old.checklist ?? [];
  const after = action.checklist ?? [];
  if (!same({ ...old, checklist: action.checklist, comentarios: action.comentarios, historico: action.historico }, action) ||
      !prepended(old.historico, action.historico) || before.length !== after.length) return false;
  let changed = false;
  for (const [index, item] of after.entries()) {
    const prior = before[index];
    if (prior.id !== item.id) return false;
    if (same(bare(prior), bare(item))) continue;
    if (prior.resp !== actor.id || prior.comentario === undefined ||
        !same({ ...bare(prior), feita: item.feita }, bare(item))) return false;
    changed = true;
  }
  return changed;
}

// 1.26.0: qualquer pessoa que edita o painel (menos Leitor) cria colunas; o servidor registra quem criou.
// Só quem criou a coluna (ou um administrador) renomeia, muda as opções ou remove. Devolve se as colunas mudaram.
function checkColumns(old, project, actor, admin) {
  const before = new Map((old?.colunas ?? []).map((col) => [col.id, col]));
  const after = project.colunas ?? [];
  if (same(old?.colunas ?? [], after)) return false;
  if (actor.perfil === 'Leitor') deny();
  const owns = (col) => admin || col.criadoPor === actor.id;
  for (const col of after) {
    const prior = before.get(col.id);
    before.delete(col.id);
    if (!prior) {
      col.criadoPor = actor.id;
      continue;
    }
    if (col.criadoPor !== prior.criadoPor || col.tipo !== prior.tipo) deny();
    if (!same(prior, col) && !owns(prior)) deny();
  }
  for (const prior of before.values()) if (!owns(prior)) deny();
  return true;
}

// 1.26.0: quem criou uma coluna preenche os valores dela em qualquer ação do projeto, mesmo sem ser
// o responsável pela ação. Nada mais na ação muda, além de uma linha no histórico.
function onlyOwnColumnValues(old, action, actor, next) {
  const cols = new Map((next.projetos.find((project) => project.id === action.projetoId)?.colunas ?? []).map((col) => [col.id, col]));
  const before = old.campos ?? {};
  const after = action.campos ?? {};
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => !same(before[key], after[key]));
  return keys.length > 0 && old.projetoId === action.projetoId &&
    keys.every((key) => cols.get(key)?.criadoPor === actor.id) &&
    same({ ...old, campos: action.campos, historico: action.historico }, action) &&
    prepended(old.historico, action.historico) && action.historico.length - old.historico.length === 1;
}

// Valor de uma coluna personalizada conforme o tipo; undefined quando não serve (fica vazio).
export function columnValue(col, value) {
  if (value === '' || value === undefined || value === null) return undefined;
  if (col.tipo === 'check') return value === true ? true : undefined;
  if (col.tipo === 'numero') return typeof value === 'number' ? value : undefined;
  if (col.tipo === 'data') return date(value) ? value : undefined;
  if (col.tipo === 'lista') return (col.opcoes ?? []).includes(value) ? value : undefined;
  return typeof value === 'string' && value.trim() ? value : undefined;
}

// Depois de autorizar: tira das ações os valores de colunas removidas, de opções que saíram da lista
// ou de ações que mudaram de projeto.
export function pruneCustomFields(state) {
  const projects = new Map(state.projetos.map((project) => [project.id, project]));
  for (const action of state.acoes) {
    if (!action.campos) continue;
    const cols = new Map((projects.get(action.projetoId)?.colunas ?? []).map((col) => [col.id, col]));
    const kept = {};
    for (const [key, value] of Object.entries(action.campos)) {
      const col = cols.get(key);
      const clean = col ? columnValue(col, value) : undefined;
      if (clean !== undefined) kept[key] = clean;
    }
    if (Object.keys(kept).length) action.campos = kept;
    else delete action.campos;
  }
  return state;
}

function appended(old, current) {
  return same(old, current.slice(0, old.length));
}

function prepended(old, current) {
  return same(old, current.slice(current.length - old.length));
}

// 1.8.0: o perfil Membro só recebe os projetos, reuniões e ações com que tem vínculo.
// Projeto: responsável, equipe ou responsável por alguma ação do projeto.
// Reunião: organizador, participante ou responsável por alguma ação da reunião.
// Ação: responsável, quem criou, responsável por uma subação (1.25.0), ou ação de um projeto/reunião visível.
export const restricted = (user) => user.perfil === 'Membro';
// 1.16.0: Gestão de Metas. Quem não é Administrador só recebe os indicadores com que tem vínculo
// ou que são do seu departamento / setor (ver goalVisible).
export const goalsRestricted = (user) => user.perfil !== 'Administrador';
const hiddenCollections = (user) => [
  ...(restricted(user) ? ['projetos', 'reunioes', 'acoes'] : []), ...(goalsRestricted(user) ? ['metas'] : [])
];

// Departamento de uma área pelo nome: id, '' (área sem departamento) ou null (área não cadastrada).
export function areaDepartment(state, name) {
  const key = nameKey(name);
  const area = key ? (state.areas ?? []).find((item) => nameKey(item.nome) === key) : undefined;
  return area ? area.departamento || '' : null;
}
// Mesma regra da aba Departamentos: a área do indicador; se a área não estiver cadastrada, a do responsável.
function goalDepartment(state, goal) {
  const dept = areaDepartment(state, goal.area);
  if (dept !== null) return dept;
  const owner = state.users.find((user) => user.id === goal.responsavel);
  return owner ? areaDepartment(state, owner.area) || '' : '';
}

// Vínculo: responsável, quem criou, pessoa vinculada ou responsável por uma ação ligada ao indicador.
// Departamento / setor: mesma área / setor da pessoa, mesmo departamento, ou a área / departamento sob sua gestão.
export function goalVisible(state, user, goal) {
  const uid = user.id;
  if (goal.responsavel === uid || goal.criadoPor === uid || (goal.vinculados ?? []).includes(uid)) return true;
  if (state.acoes.some((action) => action.metaId === goal.id && action.quem === uid)) return true;
  const area = nameKey(goal.area);
  if (area && area === nameKey(user.area)) return true;
  const dept = goalDepartment(state, goal);
  if (dept && dept === areaDepartment(state, user.area)) return true;
  const managed = nameKey(user.areaGestao);
  if (!managed) return false;
  const deptName = (state.departamentos ?? []).find((item) => item.id === dept)?.nome;
  return area === managed || (Boolean(deptName) && nameKey(deptName) === managed);
}

export function visibleIds(state, user) {
  const uid = user.id;
  const own = state.acoes.filter((action) => action.quem === uid);
  const projetos = new Set(state.projetos.filter((project) => project.responsavel === uid ||
    project.equipe.includes(uid) || own.some((action) => action.projetoId === project.id)).map((project) => project.id));
  const reunioes = new Set(state.reunioes.filter((meeting) => meeting.organizador === uid ||
    meeting.participantes.some((person) => person.uid === uid) ||
    own.some((action) => action.reuniaoId === meeting.id)).map((meeting) => meeting.id));
  const acoes = new Set(state.acoes.filter((action) => action.quem === uid || action.criadoPor === uid ||
    (action.checklist ?? []).some((item) => item.resp === uid) ||
    projetos.has(action.projetoId) || reunioes.has(action.reuniaoId)).map((action) => action.id));
  const metas = new Set((state.metas ?? []).filter((goal) => goalVisible(state, user, goal)).map((goal) => goal.id));
  return { projetos, reunioes, acoes, metas };
}

export function visibleState(state, user) {
  const names = hiddenCollections(user);
  if (!names.length) return state;
  const ids = visibleIds(state, user);
  const view = { ...state };
  for (const name of names) view[name] = state[name].filter((row) => ids[name].has(row.id));
  return view;
}

// Recoloca nos dados enviados os itens que a pessoa não recebeu, nas posições originais.
export function mergeHidden(state, data, user) {
  const names = hiddenCollections(user);
  if (!names.length || !record(data)) return data;
  const ids = visibleIds(state, user);
  for (const name of names) {
    if (!Array.isArray(data[name])) continue;
    if (data[name].some((row) => record(row) && state[name].some((item) => item.id === row.id && !ids[name].has(item.id)))) deny();
    // Cada item oculto volta logo depois do item que o antecedia no servidor (ou antes do primeiro já conhecido).
    const rows = [...data[name]];
    const known = new Set(state[name].map((row) => row.id));
    let previous = null;
    for (const row of state[name]) {
      if (ids[name].has(row.id)) {
        if (rows.some((item) => item?.id === row.id)) previous = row.id;
        continue;
      }
      const first = rows.findIndex((item) => known.has(item?.id));
      const at = previous === null ? (first < 0 ? rows.length : first) : rows.findIndex((item) => item?.id === previous) + 1;
      rows.splice(at, 0, name === 'metas' ? hiddenGoal(state, data, row) : row);
      previous = row.id;
    }
    data[name] = rows;
  }
  return data;
}

// Indicador oculto: acompanha a renomeação de áreas e a exclusão de pessoas feitas por quem não o vê.
function hiddenGoal(state, data, goal) {
  const copy = { ...goal };
  if (Array.isArray(data.areas)) {
    const renamed = new Map(data.areas.filter(record).map((area) => [area.id, area.nome]));
    const old = (state.areas ?? []).find((area) => nameKey(area.nome) === nameKey(goal.area));
    if (old && typeof renamed.get(old.id) === 'string' && renamed.get(old.id) !== old.nome) copy.area = renamed.get(old.id);
  }
  if (copy.vinculados && Array.isArray(data.users)) {
    const people = new Set(data.users.filter(record).map((user) => user.id));
    copy.vinculados = copy.vinculados.filter((key) => people.has(key));
  }
  return copy;
}

export function canReadAttachment(state, user, fileId) {
  if (!restricted(user)) return true;
  const ids = visibleIds(state, user);
  return state.projetos.some((project) => ids.projetos.has(project.id) && project.anexos.some((file) => file.arquivoId === fileId)) ||
    state.acoes.some((action) => ids.acoes.has(action.id) && action.evidencias.some((file) => file.arquivoId === fileId));
}
