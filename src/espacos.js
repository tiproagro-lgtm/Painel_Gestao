import { randomBytes } from 'node:crypto';
import { HttpError, record } from './state.js';

// 1.28.0: Espaços (modelo do ClickUp). Hierarquia: Espaço > Pasta > Lista > Ações, com Documentos em qualquer nível.
// - Espaço: criado por Gestor ou Administrador. Público (todos veem) ou privado (só as pessoas escolhidas).
// - Pasta: fica direto no espaço. Lista: no espaço ou numa pasta. Documento: no espaço, numa pasta ou numa lista.
// - As ações de uma lista são as ações do painel (campo `listaId` na ação), com 5W2H, checklist, prazo e histórico.
// Os itens ficam numa tabela própria (fora do JSON do workspace). O conteúdo dos documentos só é enviado ao abrir.

export const espacosSql = `
  CREATE TABLE IF NOT EXISTS espacos (
    id TEXT PRIMARY KEY, tipo TEXT NOT NULL CHECK (tipo IN ('espaco', 'pasta', 'lista', 'doc')),
    espaco TEXT NOT NULL, pai TEXT NOT NULL, dados TEXT NOT NULL, conteudo TEXT NOT NULL DEFAULT '',
    autor TEXT NOT NULL, editado_por TEXT NOT NULL DEFAULT '', criado BIGINT NOT NULL, atualizado BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS espacos_espaco ON espacos (espaco);
`;

export const tiposEspaco = ['espaco', 'pasta', 'lista', 'doc'];
export const coresEspaco = ['#00703c', '#2f9e44', '#0ca678', '#1971c2', '#4263eb', '#7048e8', '#ae3ec9',
  '#d6336c', '#e03131', '#f76707', '#f59f00', '#8d6e63', '#495057'];
const limiteEspacos = 200;
const limiteItens = 5000;
const limiteMembros = 500;
export const limiteDocumento = 400_000;
const reject = (message) => { throw new HttpError(422, message); };
const deny = (message = 'Seu perfil não permite esta alteração no espaço.') => { throw new HttpError(403, message); };
const naoExiste = () => { throw new HttpError(404, 'Este item não existe mais. Atualize a página.'); };
const idPattern = /^es[a-f0-9]{20}$/;
const controle = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const pais = { pasta: ['espaco'], lista: ['espaco', 'pasta'], doc: ['espaco', 'pasta', 'lista'] };
export const rotuloTipo = { espaco: 'espaço', pasta: 'pasta', lista: 'lista', doc: 'documento' };

function texto(value, max, nome, obrigatorio) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string' || value.length > max || controle.test(value)) reject(`${nome}: use até ${max} caracteres.`);
  if (obrigatorio && !value.trim()) reject(`Preencha ${nome.toLowerCase()}.`);
  return value.trim();
}

// Texto simples do documento, para o resumo mostrado nas listas.
export function resumoDocumento(html) {
  return html.replace(/<(?:br|\/p|\/div|\/li|\/h[1-6])\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 200);
}

const admin = (user) => user.perfil === 'Administrador';
export const podeCriarEspaco = (user) => admin(user) || user.perfil === 'Gestor';
// Vê o espaço: administrador, quem criou, espaço público ou pessoa escolhida no espaço privado.
export const veEspaco = (user, espaco) => admin(user) || espaco.autor === user.id || !espaco.privado ||
  espaco.membros.includes(user.id);
// Gerencia o espaço (renomear, cor, quem participa, excluir): quem criou ou administrador.
const geriEspaco = (user, espaco) => admin(user) || espaco.autor === user.id;
// Renomeia, move ou exclui pasta, lista ou documento: quem criou, o dono do espaço ou administrador.
// 1.30.0: permissão padrão do espaço para quem não é dono nem administrador (modelo do ClickUp).
// total: cria, edita, move e exclui qualquer item; editar: cria e edita, e só move/exclui o que criou; ver: só lê.
export const permissoes = ['total', 'editar', 'ver'];
const permissao = (espaco) => (permissoes.includes(espaco.permissao) ? espaco.permissao : 'editar');
const escreve = (user) => user.perfil !== 'Leitor';
// Cria itens e edita o texto dos documentos dentro do espaço.
const escreveEm = (user, espaco) => escreve(user) && (geriEspaco(user, espaco) || permissao(espaco) !== 'ver');
// 1.32.0: pasta ou lista privada (como o "Tornar privado" do ClickUp): só quem criou, as pessoas escolhidas,
// o dono do espaço e os administradores veem o item e o que há dentro dele.
const vePrivado = (user, espaco, item) => !item.privado || admin(user) || espaco.autor === user.id ||
  item.autor === user.id || (item.membros || []).includes(user.id);
const geriItem = (user, espaco, item) => geriEspaco(user, espaco) ||
  (escreveEm(user, espaco) && (permissao(espaco) === 'total' || item.autor === user.id));

// 1.30.0: status personalizados (como o "Editar status" do ClickUp). Sem `status`, o item herda da pasta ou do
// espaço; sem nenhum, valem os status do painel. Ativos: o primeiro equivale a "Não iniciada", os demais a
// "Em andamento". Fechados equivalem a "Concluída". A ação guarda o id em `etapa`.
export const coresStatus = ['escuro', 'gray', 'purple', 'indigo', 'blue', 'green', 'yellow', 'orange', 'red', 'pink', 'magenta',
  'brown', 'teal', 'amber'];
const idStatus = /^[a-z][a-z0-9-]{0,20}$/;
function limparStatus(valor) {
  if (valor === undefined || valor === null) return undefined;
  if (!record(valor) || !Array.isArray(valor.ativos) || !Array.isArray(valor.fechados)) reject('Status inválidos.');
  if (valor.ativos.length < 1 || valor.ativos.length > 12) reject('Use de 1 a 12 status ativos.');
  if (valor.fechados.length < 1 || valor.fechados.length > 6) reject('Use de 1 a 6 status fechados.');
  // 1.31.0: "Concluídos" (Done do ClickUp), opcional: também equivalem a "Concluída", mas o grupo fica aberto na lista.
  const feitos = valor.feitos === undefined ? [] : valor.feitos;
  if (!Array.isArray(feitos) || feitos.length > 6) reject('Use até 6 status concluídos.');
  const ids = new Set();
  const nomes = new Set();
  const um = (s) => {
    if (!record(s) || typeof s.id !== 'string' || !idStatus.test(s.id) || ids.has(s.id)) reject('Status inválidos.');
    const nome = texto(s.nome, 40, 'Nome do status', true);
    if (nomes.has(nome.toLowerCase())) reject(`O status "${nome}" aparece duas vezes.`);
    ids.add(s.id); nomes.add(nome.toLowerCase());
    // 1.34.0: além da paleta, cor livre em hexadecimal ("Adicionar cor").
    const cor = coresStatus.includes(s.cor) ? s.cor : typeof s.cor === 'string' && /^#[0-9a-f]{6}$/i.test(s.cor) ? s.cor.toLowerCase() : 'gray';
    return { id: s.id, nome, cor };
  };
  const ativos = valor.ativos.map(um);
  const lista = feitos.map(um);
  return { ativos, ...(lista.length ? { feitos: lista } : {}), fechados: valor.fechados.map(um) };
}

// 1.30.0: visualizações e recursos do espaço (como os ClickApps), e favoritos do espaço ou da pasta.
export const visoesEspaco = ['lista', 'quadro', 'calendario', 'gantt', 'equipe'];
export const recursosEspaco = ['prioridade', 'progresso', 'indicadores', 'projeto'];
const limiteFavoritos = 30;
function limparVisoes(valor) {
  if (valor === undefined || valor === null) return undefined;
  if (!Array.isArray(valor) || !valor.every((v) => visoesEspaco.includes(v))) reject('Visualizações inválidas.');
  return visoesEspaco.filter((v) => v === 'lista' || valor.includes(v));
}
// 1.31.0: visualização salva da lista (colunas, grupos, ordem, cálculos, subações, filtros), igual para todos.
const chaveVista = /^[a-zA-Z][a-zA-Z0-9-]{0,30}$/;
function limparVista(valor) {
  if (valor === undefined || valor === null) return undefined;
  if (!record(valor) || JSON.stringify(valor).length > 6000) reject('Visualização inválida.');
  const nomes = (v, max = 40) => (Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'string' && chaveVista.test(x)) ? [...new Set(v)] : undefined);
  const out = {};
  if (nomes(valor.ordem)) out.ordem = nomes(valor.ordem);
  if (nomes(valor.ocultas)) out.ocultas = nomes(valor.ocultas);
  if (nomes(valor.mostrar)) out.mostrar = nomes(valor.mostrar);
  if (nomes(valor.ocultosSt)) out.ocultosSt = nomes(valor.ocultosSt);
  if (nomes(valor.quem, 200)) out.quem = nomes(valor.quem, 200);
  if (record(valor.ordenar) && chaveVista.test(String(valor.ordenar.col)) && ['asc', 'desc'].includes(valor.ordenar.dir)) out.ordenar = { col: valor.ordenar.col, dir: valor.ordenar.dir };
  if (typeof valor.grupo === 'string' && chaveVista.test(valor.grupo)) out.grupo = valor.grupo;
  if (['recolhidas', 'expandidas', 'separar'].includes(valor.sub)) out.sub = valor.sub;
  if (typeof valor.fechadas === 'boolean') out.fechadas = valor.fechadas;
  if (record(valor.calc)) out.calc = Object.fromEntries(Object.entries(valor.calc).filter(([k, v]) => chaveVista.test(k) && typeof v === 'string' && chaveVista.test(v)).slice(0, 30));
  return out;
}
function limparRecursos(valor) {
  if (valor === undefined || valor === null) return undefined;
  if (!record(valor)) reject('Recursos inválidos.');
  return Object.fromEntries(recursosEspaco.map((k) => [k, valor[k] !== false]));
}
function limparFavoritos(valor) {
  if (valor === undefined || valor === null) return undefined;
  if (!Array.isArray(valor) || valor.length > limiteFavoritos) reject(`Use até ${limiteFavoritos} favoritos.`);
  return valor.map((f) => {
    if (!record(f)) reject('Favorito inválido.');
    const nome = texto(f.nome, 120, 'Nome do favorito', true);
    const url = texto(f.url, 2000, 'Endereço do favorito', true);
    if (!/^https?:\/\/[^\s]+$/i.test(url) && !/^#es[a-f0-9]{20}$/.test(url)) reject('Use um endereço que comece com http:// ou https://.');
    return { nome, url };
  });
}

function linha(row) {
  return { id: row.id, tipo: row.tipo, espacoId: row.espaco, pai: row.pai, ...JSON.parse(row.dados),
    autor: row.autor, editadoPor: row.editado_por, criado: row.criado, atualizado: row.atualizado };
}

export function espacos(db) {
  const todos = async () => (await db.all(
    'SELECT id, tipo, espaco, pai, dados, autor, editado_por, criado, atualizado FROM espacos ORDER BY criado, id')).map(linha);

  async function item(id) {
    if (typeof id !== 'string' || !idPattern.test(id)) naoExiste();
    const row = await db.get('SELECT id, tipo, espaco, pai, dados, autor, editado_por, criado, atualizado FROM espacos WHERE id = ?', id);
    return row ? linha(row) : naoExiste();
  }

  // Confere se a pessoa vê o item: espaço visível e nenhuma pasta ou lista privada no caminho que ela não vê.
  // 1.33.0: devolve o item da lixeira no caminho (o próprio, uma pasta acima ou o espaço), ou null.
  async function conferirAcesso(user, espaco, atual) {
    if (!veEspaco(user, espaco)) naoExiste();
    let lixeira = espaco.excluido ? espaco : null;
    for (let x = atual, passos = 0; x && x.tipo !== 'espaco' && passos < 10; passos++) {
      if (!vePrivado(user, espaco, x)) naoExiste();
      if (x.excluido && !lixeira) lixeira = x;
      x = x.pai && x.pai !== espaco.id ? await item(x.pai).catch(() => null) : null;
    }
    return lixeira;
  }
  const naLixeira = () => reject('Este item está na lixeira. Restaure antes de alterar.');
  // Para alterar: com acesso e fora da lixeira.
  async function conferirAtivo(user, espaco, atual) { if (await conferirAcesso(user, espaco, atual)) naLixeira(); }

  // Só os espaços que a pessoa vê, com tudo o que há dentro (sem o conteúdo dos documentos).
  async function listar(state, user) {
    await limparLixeira().catch(() => 0);
    const pessoas = new Set(state.users.map((row) => row.id));
    const itens = await todos();
    const visiveis = new Map(itens.filter((row) => row.tipo === 'espaco' && veEspaco(user, row)).map((row) => [row.id, row]));
    const porId = new Map(itens.map((row) => [row.id, row]));
    // Some o item que está numa pasta ou lista privada (ou é uma) que a pessoa não vê.
    const liberado = (row) => {
      const espaco = visiveis.get(row.espacoId);
      for (let atual = row, passos = 0; atual && atual.tipo !== 'espaco' && passos < 10; atual = porId.get(atual.pai), passos++) {
        if (!vePrivado(user, espaco, atual)) return false;
      }
      return true;
    };
    return itens.filter((row) => visiveis.has(row.espacoId) && liberado(row)).map((row) => {
      const espaco = visiveis.get(row.espacoId);
      const extra = row.tipo === 'espaco' || row.privado ? { membros: (row.membros || []).filter((key) => pessoas.has(key)) } : {};
      const gerir = row.tipo === 'espaco' ? geriEspaco(user, row) : geriItem(user, espaco, row);
      return { ...row, ...extra, gerir, criar: escreveEm(user, espaco),
        ...(row.excluido ? { restaurar: gerir || row.excluido.por === user.id } : {}) };
    });
  }

  function limpar(tipo, entrada, state) {
    const nome = texto(entrada.nome, 120, 'Nome', true);
    if (tipo === 'espaco') {
      const pessoas = new Set(state.users.map((row) => row.id));
      const membros = entrada.membros === undefined ? [] : entrada.membros;
      if (!Array.isArray(membros) || membros.length > limiteMembros || !membros.every((key) => typeof key === 'string')) {
        reject('Pessoas do espaço inválidas.');
      }
      const unicos = [...new Set(membros)];
      if (!unicos.every((key) => pessoas.has(key))) reject('Uma das pessoas escolhidas não existe mais. Atualize a página.');
      const privado = entrada.privado === true;
      return { nome, descricao: texto(entrada.descricao, 1000, 'Descrição'),
        cor: coresEspaco.includes(entrada.cor) ? entrada.cor : coresEspaco[0], privado, membros: privado ? unicos : [],
        permissao: permissoes.includes(entrada.permissao) ? entrada.permissao : 'editar' };
    }
    if (tipo === 'doc') return { nome };
    const dados = { nome, descricao: texto(entrada.descricao, 1000, 'Descrição') };
    if (tipo === 'pasta' && coresEspaco.includes(entrada.cor)) dados.cor = entrada.cor;
    if (entrada.privado === true) {
      const pessoas = new Set(state.users.map((row) => row.id));
      const membros = entrada.membros === undefined ? [] : entrada.membros;
      if (!Array.isArray(membros) || membros.length > limiteMembros || !membros.every((key) => typeof key === 'string')) {
        reject('Pessoas escolhidas inválidas.');
      }
      const unicos = [...new Set(membros)];
      if (!unicos.every((key) => pessoas.has(key))) reject('Uma das pessoas escolhidas não existe mais. Atualize a página.');
      dados.privado = true;
      dados.membros = unicos;
    }
    return dados;
  }

  // Confere se o "pai" escolhido existe, é do mesmo espaço e aceita este tipo de item.
  async function conferirPai(tipo, espacoId, paiId, user, espaco) {
    if (paiId === espacoId) return;
    const pai = await item(paiId).catch(() => reject('A pasta ou lista escolhida não existe mais. Atualize a página.'));
    if (pai.espacoId === espacoId && user) await conferirAtivo(user, espaco, pai);
    if (pai.espacoId !== espacoId || !pais[tipo].includes(pai.tipo)) reject(`Não é possível colocar ${rotuloTipo[tipo] === 'pasta' ? 'uma pasta' : 'este item'} aí.`);
  }

  async function salvar(state, user, entrada) {
    if (!record(entrada)) reject('Dados do item inválidos.');
    const agora = Date.now();
    if (entrada.id === undefined) {
      const tipo = tiposEspaco.includes(entrada.tipo) ? entrada.tipo : reject('Tipo de item inválido.');
      const dados = limpar(tipo, entrada, state);
      const status = tipo === 'doc' ? undefined : limparStatus(entrada.status);
      if (status) dados.status = status;
      if (tipo === 'espaco') {
        const visoes = limparVisoes(entrada.visoes);
        const recursos = limparRecursos(entrada.recursos);
        if (visoes) dados.visoes = visoes;
        if (recursos) dados.recursos = recursos;
      }
      if (tipo === 'lista') { const visoes = limparVisoes(entrada.visoes); if (visoes) dados.visoes = visoes; }
      const favoritos = tipo === 'espaco' || tipo === 'pasta' ? limparFavoritos(entrada.favoritos) : undefined;
      if (favoritos) dados.favoritos = favoritos;
      if (!escreve(user)) deny();
      const id = 'es' + randomBytes(10).toString('hex');
      const total = Number((await db.get('SELECT count(*) AS n FROM espacos'))?.n || 0);
      if (total >= limiteItens) reject(`O painel chegou ao limite de ${limiteItens} itens nos espaços.`);
      let espacoId = id;
      let pai = '';
      if (tipo === 'espaco') {
        if (!podeCriarEspaco(user)) deny('Só gestores e administradores criam espaços.');
        const n = Number((await db.get("SELECT count(*) AS n FROM espacos WHERE tipo = 'espaco'"))?.n || 0);
        if (n >= limiteEspacos) reject(`Use até ${limiteEspacos} espaços.`);
      } else {
        const espaco = await item(entrada.espacoId);
        if (espaco.tipo !== 'espaco' || !veEspaco(user, espaco)) naoExiste();
        if (espaco.excluido) naLixeira();
        if (!escreveEm(user, espaco)) deny('Neste espaço você tem permissão só para ver.');
        espacoId = espaco.id;
        pai = typeof entrada.pai === 'string' && entrada.pai ? entrada.pai : espaco.id;
        await conferirPai(tipo, espacoId, pai, user, espaco);
      }
      await db.run(`INSERT INTO espacos (id, tipo, espaco, pai, dados, conteudo, autor, editado_por, criado, atualizado)
        VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?)`, id, tipo, espacoId, pai, JSON.stringify(tipo === 'doc' ? { ...dados, resumo: '' } : dados),
      user.id, user.id, agora, agora);
      return { id, tipo, nome: dados.nome, novo: true };
    }
    const atual = await item(entrada.id);
    const espaco = atual.tipo === 'espaco' ? atual : await item(atual.espacoId);
    await conferirAtivo(user, espaco, atual);
    if (!(atual.tipo === 'espaco' ? geriEspaco(user, atual) : geriItem(user, espaco, atual))) {
      deny(atual.tipo === 'espaco' ? 'Só quem criou o espaço (ou um administrador) altera o espaço.'
        : `Só quem criou ${rotuloTipo[atual.tipo] === 'pasta' ? 'a pasta' : rotuloTipo[atual.tipo] === 'lista' ? 'a lista' : 'o documento'}, o dono do espaço ou um administrador altera este item.`);
    }
    const dados = limpar(atual.tipo, entrada, state);
    // 1.32.0: sem as chaves, a pasta ou lista mantém a privacidade e a cor que tinha.
    if (atual.tipo === 'pasta' || atual.tipo === 'lista') {
      if (entrada.privado === undefined && atual.privado) { dados.privado = true; dados.membros = atual.membros || []; }
      if (atual.tipo === 'pasta' && entrada.cor === undefined && atual.cor) dados.cor = atual.cor;
    }
    if (atual.arquivado) dados.arquivado = atual.arquivado;
    let pai = atual.pai;
    if (atual.tipo !== 'espaco' && typeof entrada.pai === 'string' && entrada.pai && entrada.pai !== atual.pai) {
      if (entrada.pai === atual.id) reject('Escolha outro lugar para o item.');
      await conferirPai(atual.tipo, atual.espacoId, entrada.pai, user, espaco);
      pai = entrada.pai;
    }
    if (atual.tipo === 'doc') dados.resumo = atual.resumo || '';
    else {
      // Sem a chave, mantém os status como estão; null volta a herdar.
      const status = entrada.status === undefined ? atual.status : limparStatus(entrada.status);
      if (status) dados.status = status;
    }
    // Sem a chave, mantém como está.
    const manter = (chave, limpa) => { const v = entrada[chave] === undefined ? atual[chave] : limpa(entrada[chave]); if (v) dados[chave] = v; };
    if (atual.tipo === 'espaco' || atual.tipo === 'lista') manter('visoes', limparVisoes);
    if (atual.tipo === 'espaco') manter('recursos', limparRecursos);
    if (atual.tipo === 'lista') manter('vista', limparVista);
    if (atual.tipo === 'espaco' || atual.tipo === 'pasta') manter('favoritos', limparFavoritos);
    await db.run('UPDATE espacos SET dados = ?, pai = ?, atualizado = ? WHERE id = ?', JSON.stringify(dados), pai, agora, atual.id);
    return { id: atual.id, tipo: atual.tipo, nome: dados.nome, novo: false, antes: atual };
  }

  const podeGerir = (user, espaco, atual) => (atual.tipo === 'espaco' ? geriEspaco(user, atual) : geriItem(user, espaco, atual));
  const semMeta = ({ id: _i, tipo: _t, espacoId: _e, pai: _p, autor: _a, editadoPor: _ed, criado: _c, atualizado: _u, ...dados }) => dados;
  async function gravarDados(row, dados) { await db.run('UPDATE espacos SET dados = ? WHERE id = ?', JSON.stringify(dados), row.id); }

  // 1.33.0: excluir manda para a lixeira (como no ClickUp). Tudo o que está dentro vai junto e volta junto.
  // Fica 30 dias na lixeira; depois disso, ou ao "Excluir para sempre", sai do banco.
  async function excluir(user, id) {
    const atual = await item(id);
    const espaco = atual.tipo === 'espaco' ? atual : await item(atual.espacoId);
    await conferirAtivo(user, espaco, atual);
    if (!podeGerir(user, espaco, atual)) deny();
    const dados = semMeta(atual);
    dados.excluido = { em: Date.now(), por: user.id };
    await gravarDados(atual, dados);
    const itens = await db.all('SELECT id, pai FROM espacos WHERE espaco = ?', atual.espacoId);
    return { item: atual, total: descendentes(itens, atual.id).size };
  }
  function descendentes(itens, raiz) {
    const out = new Set([raiz]);
    for (let mudou = true; mudou;) {
      mudou = false;
      for (const row of itens) if (!out.has(row.id) && out.has(row.pai)) { out.add(row.id); mudou = true; }
    }
    return out;
  }
  // Restaura da lixeira: quem pode gerenciar o item ou quem o excluiu.
  async function restaurar(user, id) {
    const atual = await item(id);
    if (!atual.excluido) reject('Este item não está na lixeira.');
    const espaco = atual.tipo === 'espaco' ? atual : await item(atual.espacoId);
    const lixeira = await conferirAcesso(user, espaco, atual);
    if (lixeira && lixeira.id !== atual.id) reject(`Restaure antes "${lixeira.nome}", que está na lixeira.`);
    if (!podeGerir(user, espaco, atual) && atual.excluido.por !== user.id) deny('Só quem excluiu, o dono do espaço ou um administrador restaura.');
    const dados = semMeta(atual);
    delete dados.excluido;
    await gravarDados(atual, dados);
    return { item: atual };
  }
  async function apagar(atual) {
    const itens = await db.all('SELECT id, tipo, pai FROM espacos WHERE espaco = ?', atual.espacoId);
    const remover = descendentes(itens, atual.id);
    if (atual.tipo === 'espaco') await db.run('DELETE FROM espacos WHERE espaco = ?', atual.id);
    else for (const key of remover) await db.run('DELETE FROM espacos WHERE id = ?', key);
    return { listas: itens.filter((row) => row.tipo === 'lista' && remover.has(row.id)).map((row) => row.id), total: remover.size };
  }
  // Excluir para sempre: só o que já está na lixeira, por quem gerencia o item.
  async function excluirDefinitivo(user, id) {
    const atual = await item(id);
    if (!atual.excluido) reject('Mande o item para a lixeira antes de excluir para sempre.');
    const espaco = atual.tipo === 'espaco' ? atual : await item(atual.espacoId);
    await conferirAcesso(user, espaco, atual);
    if (!podeGerir(user, espaco, atual)) deny('Só o dono do espaço, quem criou o item ou um administrador exclui para sempre.');
    return { item: atual, ...(await apagar(atual)) };
  }
  const prazoLixeira = 30 * 86_400_000;
  let ultimaLimpeza = 0;
  // Tira do banco o que passou de 30 dias na lixeira (no máximo uma vez por hora).
  async function limparLixeira(agora = Date.now()) {
    if (agora - ultimaLimpeza < 3_600_000) return 0;
    ultimaLimpeza = agora;
    let n = 0;
    for (const row of await todos()) {
      if (row.excluido && agora - row.excluido.em > prazoLixeira && await item(row.id).catch(() => null)) { await apagar(row); n++; }
    }
    return n;
  }

  // 1.33.0: arquivar some com o item do menu e das visões gerais, sem apagar nada. Desarquivar traz de volta.
  async function arquivar(user, id, valor) {
    const atual = await item(id);
    const espaco = atual.tipo === 'espaco' ? atual : await item(atual.espacoId);
    await conferirAtivo(user, espaco, atual);
    if (!podeGerir(user, espaco, atual)) deny();
    const dados = semMeta(atual);
    if (valor) dados.arquivado = { em: Date.now(), por: user.id }; else delete dados.arquivado;
    await gravarDados(atual, dados);
    return { item: atual, arquivado: Boolean(valor) };
  }

  // 1.33.0: duplicar espaço, pasta ou lista com tudo o que há dentro (o que a pessoa vê e não está na lixeira).
  // `docs`: copia também o texto dos documentos. Devolve o mapa id antigo → id novo para a cópia das ações.
  async function duplicar(state, user, id, opcoes = {}) {
    if (!record(opcoes)) reject('Opções inválidas.');
    const atual = await item(id);
    const espaco = atual.tipo === 'espaco' ? atual : await item(atual.espacoId);
    await conferirAtivo(user, espaco, atual);
    if (atual.tipo === 'espaco') {
      if (!podeCriarEspaco(user)) deny('Só gestores e administradores criam espaços.');
      const n = Number((await db.get("SELECT count(*) AS n FROM espacos WHERE tipo = 'espaco'"))?.n || 0);
      if (n >= limiteEspacos) reject(`Use até ${limiteEspacos} espaços.`);
    } else if (!escreveEm(user, espaco)) deny('Neste espaço você tem permissão só para ver.');
    const nome = texto(opcoes.nome, 120, 'Nome', true);
    const linhas = await db.all('SELECT id, tipo, espaco, pai, dados, conteudo, autor, editado_por, criado, atualizado FROM espacos WHERE espaco = ?', atual.espacoId);
    const porId = new Map(linhas.map((row) => [row.id, { ...linha(row), conteudo: row.conteudo }]));
    const dentro = descendentes(linhas, atual.id);
    // Fica de fora o que está na lixeira ou é privado para a pessoa (com tudo o que há dentro).
    const fora = new Set();
    for (const key of dentro) {
      const x = porId.get(key);
      if (key !== atual.id && (x.excluido || !vePrivado(user, espaco, x))) for (const y of descendentes(linhas, key)) fora.add(y);
    }
    const copiar = [...dentro].filter((key) => !fora.has(key));
    const total = Number((await db.get('SELECT count(*) AS n FROM espacos'))?.n || 0);
    if (total + copiar.length > limiteItens) reject(`O painel chegou ao limite de ${limiteItens} itens nos espaços.`);
    const mapa = Object.fromEntries(copiar.map((key) => [key, 'es' + randomBytes(10).toString('hex')]));
    const agora = Date.now();
    const novoEspaco = atual.tipo === 'espaco' ? mapa[atual.id] : atual.espacoId;
    // Pais antes dos filhos, para a ordem de criação ficar natural.
    const nivel = (key) => { let n = 0; for (let x = porId.get(key); x && x.id !== atual.id; x = porId.get(x.pai)) n++; return n; };
    copiar.sort((a, b) => nivel(a) - nivel(b) || porId.get(a).criado - porId.get(b).criado);
    for (const [index, key] of copiar.entries()) {
      const x = porId.get(key);
      const dados = semMeta(x);
      delete dados.conteudo; delete dados.gerir; delete dados.criar; delete dados.arquivado; delete dados.excluido;
      if (key === atual.id) {
        dados.nome = nome;
      }
      const doc = x.tipo === 'doc';
      const conteudo = doc && opcoes.docs !== false ? x.conteudo : '';
      if (doc) dados.resumo = conteudo ? x.resumo || '' : '';
      const pai = key === atual.id ? (atual.tipo === 'espaco' ? '' : atual.pai) : mapa[x.pai];
      await db.run(`INSERT INTO espacos (id, tipo, espaco, pai, dados, conteudo, autor, editado_por, criado, atualizado)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, mapa[key], x.tipo, novoEspaco, pai, JSON.stringify(dados), conteudo, user.id, user.id,
      agora + index, agora + index);
    }
    return { id: mapa[atual.id], tipo: atual.tipo, nome, mapa, total: copiar.length, origem: atual };
  }

  // Favoritos do espaço ou da pasta: quem pode criar itens no espaço edita.
  async function salvarFavoritos(user, id, favoritos) {
    const atual = await item(id);
    if (atual.tipo !== 'espaco' && atual.tipo !== 'pasta') naoExiste();
    const espaco = atual.tipo === 'espaco' ? atual : await item(atual.espacoId);
    await conferirAtivo(user, espaco, atual);
    if (!escreveEm(user, espaco)) deny('Neste espaço você tem permissão só para ver.');
    const { id: _i, tipo: _t, espacoId: _e, pai: _p, autor: _a, editadoPor: _ed, criado: _c, atualizado: _u, ...dados } = atual;
    const lista = limparFavoritos(favoritos) || [];
    if (lista.length) dados.favoritos = lista; else delete dados.favoritos;
    await db.run('UPDATE espacos SET dados = ? WHERE id = ?', JSON.stringify(dados), atual.id);
    return { id: atual.id, nome: atual.nome, total: lista.length };
  }

  async function lerDocumento(user, id) {
    const atual = await item(id);
    if (atual.tipo !== 'doc') naoExiste();
    const espaco = await item(atual.espacoId);
    await conferirAcesso(user, espaco, atual);
    const { conteudo } = await db.get('SELECT conteudo FROM espacos WHERE id = ?', id);
    return { id, conteudo, atualizado: atual.atualizado, editadoPor: atual.editadoPor };
  }

  // Grava o conteúdo do documento. `base` é o "atualizado" que a pessoa abriu: se outra pessoa salvou depois, recusa.
  async function salvarDocumento(user, id, conteudo, base) {
    const atual = await item(id);
    if (atual.tipo !== 'doc') naoExiste();
    const espaco = await item(atual.espacoId);
    await conferirAtivo(user, espaco, atual);
    if (!escreveEm(user, espaco)) deny(escreve(user) ? 'Neste espaço você tem permissão só para ver.' : 'O perfil Leitor só lê os documentos.');
    if (typeof conteudo !== 'string' || conteudo.length > limiteDocumento) {
      reject(`O documento passou do limite de ${Math.round(limiteDocumento / 1000)} mil caracteres.`);
    }
    if (base !== atual.atualizado) {
      throw new HttpError(409, 'Outra pessoa salvou este documento enquanto você editava. Copie o seu texto, recarregue o documento e aplique de novo.');
    }
    const agora = Math.max(Date.now(), atual.atualizado + 1);
    const { id: _i, tipo: _t, espacoId: _e, pai: _p, autor: _a, editadoPor: _ed, criado: _c, atualizado: _u, ...dados } = atual;
    dados.resumo = resumoDocumento(conteudo);
    await db.run('UPDATE espacos SET conteudo = ?, dados = ?, editado_por = ?, atualizado = ? WHERE id = ?',
      conteudo, JSON.stringify(dados), user.id, agora, id);
    return { id, atualizado: agora, editadoPor: user.id, nome: atual.nome };
  }

  // Pessoa excluída do cadastro sai da lista de pessoas dos espaços privados.
  async function removerUsuario(uid) {
    for (const row of await db.all("SELECT id, dados FROM espacos")) {
      const dados = JSON.parse(row.dados);
      if (!dados.membros?.includes(uid)) continue;
      dados.membros = dados.membros.filter((key) => key !== uid);
      await db.run('UPDATE espacos SET dados = ? WHERE id = ?', JSON.stringify(dados), row.id);
    }
  }

  // Modo demonstração: itens prontos. Cada entrada: { ref, tipo, pai (ref), autor, nome, ..., conteudo }.
  async function exemplo(entradas) {
    const ids = new Map();
    const base = Date.now() - entradas.length * 60_000;
    for (const [index, entrada] of entradas.entries()) {
      const { ref, id: fixo, tipo, pai: paiRef, autor, conteudo = '', ...dados } = entrada;
      const id = fixo || 'es' + randomBytes(10).toString('hex');
      ids.set(ref, id);
      const pai = paiRef ? ids.get(paiRef) : '';
      const espacoId = tipo === 'espaco' ? id : (await db.get('SELECT espaco FROM espacos WHERE id = ?', pai)).espaco;
      if (tipo === 'doc') dados.resumo = resumoDocumento(conteudo);
      const quando = base + index * 60_000;
      await db.run(`INSERT INTO espacos (id, tipo, espaco, pai, dados, conteudo, autor, editado_por, criado, atualizado)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, tipo, espacoId, pai, JSON.stringify(dados), conteudo, autor, autor, quando, quando);
    }
    return ids;
  }

  return { listar, salvar, excluir, restaurar, excluirDefinitivo, limparLixeira, arquivar, duplicar, salvarFavoritos, lerDocumento, salvarDocumento, removerUsuario, exemplo };
}
