/* ===================== Espaços (1.28.0) =====================
   Modelo do ClickUp: Espaço > Pasta > Lista > Ações, com Documentos em qualquer nível.
   O servidor envia em db.espacos só os espaços que a pessoa vê (e tudo o que há dentro), sem o conteúdo dos
   documentos, que vem de /api/espacos/documento ao abrir. As ações de uma lista são ações do painel com `listaId`. */
const ES_CORES=['#00703c','#2f9e44','#0ca678','#1971c2','#4263eb','#7048e8','#ae3ec9','#d6336c','#e03131','#f76707','#f59f00','#8d6e63','#495057'];
const ES_TIPO={espaco:['Espaço','espaço'],pasta:['Pasta','pasta'],lista:['Lista','lista'],doc:['Documento','documento']};
const ESI=()=>db.espacos||[];
const ES=id=>id?ESI().find(x=>x.id===id):undefined;
const esFilhos=(pai,tipo)=>ESI().filter(x=>x.pai===pai&&x.tipo!=='espaco'&&(!tipo||x.tipo===tipo));
const esEspacos=()=>ESI().filter(x=>x.tipo==='espaco').sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
const esPodeCriarEspaco=()=>isMgr();
const esPodeEscrever=()=>canEdit();
const esLetra=nome=>(nome.trim().match(/[\p{L}\p{N}]/u)||['?'])[0].toUpperCase();
const esAvatar=(e,cls='')=>`<span class="es-av ${cls}" style="background:${esc(e.cor||ES_CORES[0])}" aria-hidden="true">${esc(esLetra(e.nome))}</span>`;
const esIcone=x=>x.tipo==='espaco'?esAvatar(x):x.tipo==='pasta'?'<span class="es-ic" aria-hidden="true">📁</span>':x.tipo==='lista'?'<span class="es-ic es-ponto" aria-hidden="true"></span>':'<span class="es-ic" aria-hidden="true">📄</span>';
// Caminho do item até o espaço (para a trilha de navegação).
function esCaminho(x){const out=[];let cur=x;while(cur){out.unshift(cur);cur=cur.tipo==='espaco'?null:ES(cur.pai)}return out}
const esNomeLista=id=>{const l=ES(id);if(!l)return '';const c=esCaminho(l);return c.map(x=>x.nome).join(' › ')};
const esAcoesLista=id=>db.acoes.filter(a=>a.listaId===id);
// Listas dentro de um item (o próprio item, se for lista; as listas das pastas, se for espaço).
function esListasDe(x){if(x.tipo==='lista')return [x];if(x.tipo==='doc')return [];return esFilhos(x.id).flatMap(f=>f.tipo==='lista'?[f]:f.tipo==='pasta'?esListasDe(f):[])}
const esDocsDe=x=>esFilhos(x.id,'doc');
function esResumoAcoes(listas){const ids=new Set(listas.map(l=>l.id));const as=db.acoes.filter(a=>ids.has(a.listaId));
  const ab=as.filter(aberta),atr=ab.filter(a=>stA(a)==='Atrasada').length,conc=as.filter(a=>a.status==='Concluída').length,val=as.filter(a=>a.status!=='Cancelada').length;
  return {total:as.length,abertas:ab.length,atrasadas:atr,pct:val?Math.round(conc/val*100):0}}
const esData=t=>t?new Date(t).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'';

/* ----- Árvore aberta/fechada: lembrada por pessoa neste navegador ----- */
function esAbertos(){
  if(!state.esAbertos){
    // Na primeira visita os espaços começam abertos, mostrando pastas, listas e documentos.
    let v=null;try{v=JSON.parse(localStorage.getItem('painel.espacos.abertos.'+ME().id)||'null')}catch{}
    state.esAbertos=new Set(Array.isArray(v)?v:esEspacos().map(e=>e.id));
  }
  return state.esAbertos;
}
function esGuardarAbertos(){try{localStorage.setItem('painel.espacos.abertos.'+ME().id,JSON.stringify([...esAbertos()]))}catch{}}
function esAlternar(id,ev){ev?.stopPropagation();const s=esAbertos();s.has(id)?s.delete(id):s.add(id);esGuardarAbertos();render()}

/* ----- Navegação ----- */
function esAbrir(id){
  if(!esPodeSair())return;
  const x=ES(id);
  state.esSel=x?x.id:null;state.esFiltro='abertas';state.esBusca='';state.esQa=null;
  if(x){const s=esAbertos();esCaminho(x).slice(0,-1).forEach(p=>s.add(p.id));if(x.tipo!=='doc'&&x.tipo!=='lista')s.add(x.id);esGuardarAbertos()}
  if(state.view!=='espacos'){go('espacos');}else{alternarMenu(false,false);render();window.scrollTo(0,0)}
  if(x?.tipo==='doc')esCarregarDoc(x.id);
}
function esPodeSair(){
  const d=state.esDoc;
  if(state.view==='espacos'&&d&&d.sujo&&d.id===state.esSel)return confirm('O documento tem alterações não salvas. Sair sem salvar?')&&(state.esDoc=null,true);
  return true;
}
window.addEventListener('beforeunload',e=>{if(state.esDoc?.sujo){e.preventDefault();e.returnValue=''}});

async function esEnviar(op,body){
  let r=null;
  await conta(async()=>{
    r=await api('/api/espacos/'+op,body);
    if(r.espacos){db.espacos=r.espacos;confirmed.espacos=structuredClone(r.espacos)}
  });
  render();
  return r;
}

/* ----- Formulários (criar / editar) ----- */
function esLocais(tipo,espacoId,excluir){
  // Onde o item pode ficar: lista → espaço ou pasta; documento → espaço, pasta ou lista. Pasta fica sempre no espaço.
  const e=ES(espacoId);if(!e)return [];
  const out=[[e.id,'🧩 '+e.nome+' (direto no espaço)']];
  const add=(pai,nivel)=>esFilhos(pai).filter(f=>f.id!==excluir).forEach(f=>{
    if(f.tipo==='pasta'){out.push([f.id,' '.repeat(nivel*2)+'📁 '+f.nome]);add(f.id,nivel+1)}
    else if(f.tipo==='lista'&&tipo==='doc')out.push([f.id,' '.repeat(nivel*2)+'☰ '+f.nome]);
  });
  if(tipo!=='pasta')add(e.id,1);
  return out;
}
function esNovo(tipo,pai){
  if(tipo==='espaco')return esForm({tipo:'espaco',nome:'',descricao:'',cor:ES_CORES[(esEspacos().length*3)%ES_CORES.length],privado:false,membros:[]});
  const p=ES(pai);if(!p)return;
  esForm({tipo,nome:'',descricao:'',espacoId:p.espacoId,pai:p.id});
}
function esEditar(id){const x=ES(id);if(x)esForm(x)}
function esForm(x){
  const novo=!x.id;
  const ed=novo||x.gerir;
  const dis=ed?'':'disabled';
  let campos=`<label class="f full">Nome *<input name="nome" maxlength="120" required value="${esc(x.nome)}" ${dis} ${x.tipo==='espaco'?'oninput="esPreviaCor()"':''} placeholder="${x.tipo==='espaco'?'Ex.: Gestão de Projetos, TI, Fábrica':x.tipo==='pasta'?'Ex.: Documentos, Implantação':x.tipo==='lista'?'Ex.: Chamados, Sprint atual':'Ex.: Procedimento de compras'}"></label>`;
  if(x.tipo!=='doc')campos+=`<label class="f full">Descrição<textarea name="descricao" maxlength="1000" ${dis} style="min-height:70px" placeholder="Opcional">${esc(x.descricao||'')}</textarea></label>`;
  if(x.tipo==='espaco'){
    campos+=`<div class="f full"><span class="ind-tit">Cor e ícone</span><div class="es-cores" role="radiogroup" aria-label="Cor do espaço">${ES_CORES.map(c=>`<label class="es-cor" style="--c:${c}"><input type="radio" name="cor" value="${c}" ${x.cor===c?'checked':''} ${dis} onchange="esPreviaCor()"><span aria-label="${c}"></span></label>`).join('')}<span class="es-previa" id="esPrevia">${esAvatar(x,'grande')}</span></div></div>
    <fieldset class="f full av-publico"><legend class="ind-tit">Quem vê o espaço?</legend>
      <div class="av-imp"><label class="av-imp-op"><input type="radio" name="privado" value="nao" ${x.privado?'':'checked'} ${dis} onchange="esPrivado()"><span>🌐 Todos do painel</span></label><label class="av-imp-op"><input type="radio" name="privado" value="sim" ${x.privado?'checked':''} ${dis} onchange="esPrivado()"><span>🔒 Privado (só as pessoas escolhidas)</span></label></div>
      <div class="es-membros" ${x.privado?'':'hidden'}><div class="small muted" style="margin:6px 0">Além das pessoas marcadas, quem criou o espaço e os administradores sempre veem.</div>${listaPessoas('membros',db.users.filter(u=>u.ativo!==false||(x.membros||[]).includes(u.id)),x.membros||[],'Pessoas do espaço')}</div>
    </fieldset>`;
  }else if(x.tipo!=='pasta'){
    campos+=`<label class="f full">Fica em<select name="pai" ${dis}>${esLocais(x.tipo,x.espacoId,x.id).map(([v,t])=>`<option value="${v}" ${v===x.pai?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  }
  const info=novo?'':`<div class="small muted full">Criado por ${esc(NC(x.autor))} em ${esData(x.criado)}${x.atualizado>x.criado+60000?` · alterado em ${esData(x.atualizado)}`:''}${ed?'':' · Só quem criou, o dono do espaço ou um administrador altera.'}</div>`;
  abrirModal(novo?{espaco:'Novo espaço',pasta:'Nova pasta',lista:'Nova lista',doc:'Novo documento'}[x.tipo]:`${ed?'Editar':'Detalhes d'+(x.tipo==='pasta'||x.tipo==='lista'?'a':'o')} ${ES_TIPO[x.tipo][1]}`,
    `<form id="fes" class="grid g2" onsubmit="event.preventDefault();esGravar()"><input type="hidden" name="id" value="${x.id||''}"><input type="hidden" name="tipo" value="${x.tipo}"><input type="hidden" name="espacoId" value="${x.espacoId||''}">${x.tipo==='pasta'?`<input type="hidden" name="pai" value="${x.pai||''}">`:''}${campos}${info}</form>`,
    `${!novo&&x.gerir?`<button class="btn danger" style="margin-right:auto" onclick="esExcluir('${x.id}')">Excluir</button>`:''}<button class="btn" onclick="fecharModal()">${ed?'Cancelar':'Fechar'}</button>${ed?`<button class="btn pri" onclick="esGravar()">${novo?'Criar':'Salvar'}</button>`:''}`);
  if(novo)document.querySelector('#fes [name=nome]')?.focus();
}
function esPreviaCor(){const f=document.getElementById('fes');const c=new FormData(f).get('cor');const n=f.nome.value||'?';document.getElementById('esPrevia').innerHTML=esAvatar({nome:n,cor:c},'grande')}
function esPrivado(){const f=document.getElementById('fes');f.querySelector('.es-membros').hidden=new FormData(f).get('privado')!=='sim'}
async function esGravar(){
  const f=document.getElementById('fes');if(!f.reportValidity())return;
  const fd=new FormData(f),tipo=fd.get('tipo'),id=fd.get('id');
  const item={...(id?{id}:{}),tipo,nome:fd.get('nome').trim(),descricao:fd.get('descricao')||''};
  if(tipo==='espaco'){item.cor=fd.get('cor')||ES_CORES[0];item.privado=fd.get('privado')==='sim';item.membros=item.privado?fd.getAll('membros'):[]}
  else{item.espacoId=fd.get('espacoId');item.pai=fd.get('pai')||item.espacoId}
  const r=await esEnviar('salvar',{item});
  if(!r)return;
  fecharModal();
  if(!id){toast(`${ES_TIPO[tipo][0]} criad${tipo==='pasta'||tipo==='lista'?'a':'o'}.`);esAbrir(r.id)}
  else toast('Alterações salvas.');
}
async function esExcluir(id){
  const x=ES(id);if(!x)return;
  const dentro=x.tipo==='doc'?0:ESI().filter(y=>y.id!==x.id&&esCaminho(y).some(c=>c.id===x.id)).length;
  const acs=esListasDe(x).reduce((n,l)=>n+esAcoesLista(l.id).length,0);
  const msg=`Excluir ${x.tipo==='pasta'||x.tipo==='lista'?'a':'o'} ${ES_TIPO[x.tipo][1]} "${x.nome}"?`+
    (dentro?`\n\nTudo o que está dentro também será excluído (${dentro} item(ns): pastas, listas e documentos).`:'')+
    (acs?`\n\nAs ${acs} ação(ões) das listas continuam em Planos de Ação, só deixam de aparecer no espaço.`:'')+
    (x.tipo==='doc'?'\n\nO texto do documento será apagado.':'');
  if(!confirm(msg))return;
  const sel=ES(state.esSel),caiu=sel&&esCaminho(sel).some(c=>c.id===x.id);
  const pai=x.tipo==='espaco'?null:x.pai;
  const r=await esEnviar('excluir',{id});
  if(!r)return;
  fecharModal();
  if(caiu){state.esDoc=null;state.esSel=pai&&ES(pai)?pai:null;render()}
  toast(`${ES_TIPO[x.tipo][0]} excluíd${x.tipo==='pasta'||x.tipo==='lista'?'a':'o'}.`);
}
// "+" de um espaço ou pasta: escolher o que criar ali.
function esMenuCriar(id,ev){
  ev?.stopPropagation();const x=ES(id);if(!x)return;
  const op=(t,i,d)=>`<button type="button" class="es-opcao" onclick="fecharModal();esNovo('${t}','${x.id}')"><span class="es-opcao-ic" aria-hidden="true">${i}</span><span><b>${ES_TIPO[t][0]}</b><small>${d}</small></span></button>`;
  abrirModal(`Criar em ${esc(x.nome)}`,`<div class="es-opcoes">
    ${x.tipo==='espaco'?op('pasta','📁','Agrupa listas e documentos'):''}
    ${x.tipo!=='lista'?op('lista','☰','Ações com responsável, prazo e status'):''}
    ${op('doc','📄','Texto livre: procedimentos, atas, guias')}</div>`,
    `<button class="btn" onclick="fecharModal()">Cancelar</button>`);
}

/* ----- Árvore lateral ----- */
function esNo(x,nivel){
  const filhos=x.tipo==='doc'?[]:esFilhos(x.id).sort(esOrdem);
  const temFilhos=filhos.length>0,aberto=esAbertos().has(x.id),sel=state.esSel===x.id;
  const cnt=x.tipo==='lista'?esAcoesLista(x.id).filter(aberta).length:0;
  const criar=esPodeEscrever()&&x.tipo!=='doc'&&x.tipo!=='lista';
  return `<div class="es-no${sel?' sel':''} t-${x.tipo}" style="--n:${nivel}">
    ${temFilhos?`<button type="button" class="es-seta${aberto?' aberta':''}" aria-label="${aberto?'Recolher':'Expandir'} ${esc(x.nome)}" aria-expanded="${aberto}" onclick="esAlternar('${x.id}',event)">▸</button>`:'<span class="es-seta vazia"></span>'}
    <button type="button" class="es-nome" onclick="esAbrir('${x.id}')" ${sel?'aria-current="true"':''} title="${esc(x.nome)}">${x.tipo==='lista'?`<span class="es-ic es-ponto" style="--c:${esc(ES(x.espacoId)?.cor||'')}" aria-hidden="true"></span>`:esIcone(x)}<span class="es-txt">${esc(x.nome)}</span>${x.tipo==='espaco'&&x.privado?'<span class="es-cad" title="Espaço privado" aria-label="privado">🔒</span>':''}${cnt?`<span class="es-cnt" title="Ações em aberto">${cnt}</span>`:''}</button>
    <span class="es-bts">${x.gerir||x.tipo!=='espaco'?`<button type="button" title="${x.gerir?'Editar':'Detalhes'}" aria-label="${x.gerir?'Editar':'Detalhes de'} ${esc(x.nome)}" onclick="esEditar('${x.id}')">⋯</button>`:''}${criar?`<button type="button" title="Criar aqui" aria-label="Criar em ${esc(x.nome)}" onclick="esMenuCriar('${x.id}',event)">+</button>`:''}</span>
  </div>${temFilhos&&aberto?filhos.map(f=>esNo(f,nivel+1)).join(''):''}`;
}
const ES_ORDEM={pasta:0,lista:1,doc:2};
const esOrdem=(a,b)=>(ES_ORDEM[a.tipo]-ES_ORDEM[b.tipo])||a.nome.localeCompare(b.nome,'pt-BR');
function esArvore(){
  const lista=esEspacos();
  return `<nav class="es-arvore card" aria-label="Espaços">
    <div class="es-arv-topo"><span>Espaços</span>${esPodeCriarEspaco()?`<button type="button" class="es-mais" title="Novo espaço" aria-label="Novo espaço" onclick="esNovo('espaco')">+</button>`:''}</div>
    <div class="es-no t-todos${!state.esSel?' sel':''}" style="--n:0"><span class="es-seta vazia"></span><button type="button" class="es-nome" onclick="esAbrir(null)"><span class="es-av todos" aria-hidden="true">▦</span><span class="es-txt">Todos os espaços</span></button></div>
    ${lista.map(e=>esNo(e,0)).join('')||`<div class="small muted" style="padding:10px 12px">${esPodeCriarEspaco()?'Nenhum espaço ainda. Clique em + para criar o primeiro.':'Nenhum espaço disponível para você ainda.'}</div>`}
  </nav>`;
}

/* ----- Árvore no menu lateral (1.29.0): seção "Espaços" logo abaixo de Gestão de Metas ----- */
function esNoLateral(x){
  const filhos=x.tipo==='doc'?[]:esFilhos(x.id).sort(esOrdem);
  const aberto=esAbertos().has(x.id),sel=state.view==='espacos'&&state.esSel===x.id;
  const cnt=x.tipo==='lista'?esAcoesLista(x.id).filter(aberta).length:0;
  const criar=esPodeEscrever()&&(x.tipo==='espaco'||x.tipo==='pasta');
  const ic=x.tipo==='espaco'?esAvatar(x):x.tipo==='pasta'?`<span class="es-lat-ic" aria-hidden="true">${aberto&&filhos.length?'📂':'📁'}</span>`:x.tipo==='lista'?`<span class="es-ponto" style="--c:${esc(ES(x.espacoId)?.cor||'')}" aria-hidden="true"></span>`:'<span class="es-lat-ic" aria-hidden="true">📄</span>';
  return `<div class="es-lat-no t-${x.tipo}${sel?' on':''}">
    ${filhos.length?`<button type="button" class="es-lat-seta${aberto?' aberta':''}" aria-label="${aberto?'Recolher':'Expandir'} ${esc(x.nome)}" aria-expanded="${aberto}" onclick="esAlternar('${x.id}',event)">▸</button>`:'<span class="es-lat-seta vazia"></span>'}
    <button type="button" class="es-lat-nome" onclick="esAbrir('${x.id}')" ${sel?'aria-current="page"':''} title="${esc(x.nome)}">${ic}<span class="es-txt">${esc(x.nome)}</span>${x.tipo==='espaco'&&x.privado?'<span class="es-cad" aria-label="privado">🔒</span>':''}${cnt?`<span class="es-lat-cnt" title="Ações em aberto">${cnt}</span>`:''}</button>
    <span class="es-lat-bts">${x.gerir||x.tipo!=='espaco'?`<button type="button" title="${x.gerir?'Editar':'Detalhes'}" aria-label="${x.gerir?'Editar':'Detalhes de'} ${esc(x.nome)}" onclick="event.stopPropagation();esEditar('${x.id}')">⋯</button>`:''}${criar?`<button type="button" title="Criar aqui" aria-label="Criar em ${esc(x.nome)}" onclick="esMenuCriar('${x.id}',event)">+</button>`:''}</span>
  </div>${filhos.length&&aberto?`<div class="es-lat-filhos">${filhos.map(esNoLateral).join('')}</div>`:''}`;
}
function esMenuLateral(){
  const lista=esEspacos(),todos=state.view==='espacos'&&!state.esSel;
  return `<div class="sep es-lat-sep"><button type="button" class="es-lat-titulo${todos?' on':''}" onclick="esAbrir(null)" title="Ver todos os espaços" ${todos?'aria-current="page"':''}>Espaços</button>${esPodeCriarEspaco()?`<button type="button" class="es-lat-mais" title="Novo espaço" aria-label="Novo espaço" onclick="esNovo('espaco')">+</button>`:''}</div>
    <div class="es-lat" role="group" aria-label="Espaços">${lista.map(esNoLateral).join('')||`<button type="button" class="es-lat-vazio" onclick="esAbrir(null)">${esPodeCriarEspaco()?'+ Criar o primeiro espaço':'Nenhum espaço ainda'}</button>`}</div>`;
}

/* ----- Conteúdo ----- */
function esTrilha(x){
  const c=esCaminho(x);
  return `<div class="es-trilha small"><button type="button" class="es-voltar" onclick="esAbrir(${c.length>1?`'${c[c.length-2].id}'`:'null'})" aria-label="Voltar">‹</button><a onclick="esAbrir(null)">Espaços</a>${c.map((p,i)=>` <span aria-hidden="true">›</span> ${i===c.length-1?`<b>${esc(p.nome)}</b>`:`<a onclick="esAbrir('${p.id}')">${esc(p.nome)}</a>`}`).join('')}</div>`;
}
function esCartaoEspaco(e){
  const ls=esListasDe(e),r=esResumoAcoes(ls),pastas=esFilhos(e.id,'pasta').length,docs=ESI().filter(y=>y.espacoId===e.id&&y.tipo==='doc').length;
  return `<button type="button" class="card es-cartao" onclick="esAbrir('${e.id}')">
    <div class="es-cartao-topo">${esAvatar(e,'medio')}<div class="grow"><b>${esc(e.nome)}</b>${e.privado?' <span class="small muted">🔒 Privado</span>':''}<div class="small muted">${pastas} pasta(s) · ${ls.length} lista(s) · ${docs} documento(s)</div></div></div>
    ${e.descricao?`<div class="small es-desc">${esc(e.descricao)}</div>`:''}
    <div class="es-cartao-pe">${r.total?`${bar(r.pct)}<span class="small muted">${r.abertas} em aberto${r.atrasadas?` · <span class="pill-late">${r.atrasadas} atrasada(s)</span>`:''} · ${r.pct}% concluído</span>`:'<span class="small muted">Nenhuma ação nas listas</span>'}</div>
  </button>`;
}
function esTabelaListas(listas,mostrarLocal){
  if(!listas.length)return '';
  return `<div class="card tbl"><table data-cards><thead><tr><th>Lista</th>${mostrarLocal?'<th>Fica em</th>':''}<th>Em aberto</th><th>Atrasadas</th><th style="width:170px">Progresso</th></tr></thead><tbody>
    ${listas.map(l=>{const r=esResumoAcoes([l]);const p=ES(l.pai);return `<tr class="click" onclick="esAbrir('${l.id}')"><td><span class="es-ic es-ponto" style="--c:${esc(ES(l.espacoId)?.cor||'')}" aria-hidden="true"></span> <b>${esc(l.nome)}</b>${l.descricao?`<div class="small muted">${esc(l.descricao)}</div>`:''}</td>${mostrarLocal?`<td class="small">${p&&p.tipo==='pasta'?'📁 '+esc(p.nome):'<span class="muted">No espaço</span>'}</td>`:''}<td>${r.abertas} <span class="small muted">de ${r.total}</span></td><td>${r.atrasadas?`<span class="pill-late">${r.atrasadas}</span>`:'—'}</td><td><div style="display:flex;gap:6px;align-items:center">${bar(r.pct)}<span class="small">${r.pct}%</span></div></td></tr>`}).join('')}
  </tbody></table></div>`;
}
// Resumo sem repetir o nome do documento quando o texto começa pelo título.
const esResumo=d=>{const r=(d.resumo||'').trim();return r.toLowerCase().startsWith(d.nome.toLowerCase())?r.slice(d.nome.length).trim():r};
function esListaDocs(docs){
  if(!docs.length)return '';
  return `<div class="es-docs">${docs.sort((a,b)=>b.atualizado-a.atualizado).map(d=>`<button type="button" class="card es-doc-cartao" onclick="esAbrir('${d.id}')"><span class="es-doc-ic" aria-hidden="true">📄</span><span class="grow"><b>${esc(d.nome)}</b><span class="small muted es-doc-res">${esc(esResumo(d)||'Documento vazio')}</span><span class="small muted">Editado por ${esc(NC(d.editadoPor||d.autor))} em ${esData(d.atualizado)}</span></span></button>`).join('')}</div>`;
}
function esSecao(titulo,botao,conteudo,vazio){
  return `<section class="es-secao"><div class="es-secao-topo"><h2>${titulo}</h2>${botao||''}</div>${conteudo||`<div class="card empty small">${vazio}</div>`}</section>`;
}
function esBotao(tipo,pai,texto){return esPodeEscrever()?`<button class="btn sm" onclick="esNovo('${tipo}','${pai}')">${texto}</button>`:''}

function esInicio(){
  const lista=esEspacos();
  return `<div class="head"><div class="grow"><h1>🧩 Espaços</h1><div class="muted">Organize o trabalho de cada área em pastas, listas de ações e documentos</div></div>${esPodeCriarEspaco()?`<button class="btn pri" onclick="esNovo('espaco')">+ Novo espaço</button>`:''}</div>
    ${lista.length?`<div class="es-grade">${lista.map(esCartaoEspaco).join('')}</div>`:`<div class="card empty">${esPodeCriarEspaco()?'Nenhum espaço criado ainda.<br><button class="btn pri" style="margin-top:12px" onclick="esNovo(\'espaco\')">+ Criar o primeiro espaço</button>':'Nenhum espaço disponível para você. Os espaços são criados por gestores e administradores.'}</div>`}
    <div class="small muted" style="margin-top:14px">Como funciona: <b>Espaço</b> (uma área ou equipe) › <b>Pasta</b> (agrupa) › <b>Lista</b> (ações com responsável, prazo e status) e <b>Documentos</b> em qualquer nível. As ações das listas também aparecem em Planos de Ação e Minhas ações.</div>`;
}
function esCabecalho(x,botoes){
  const e=ES(x.espacoId);
  return `<div class="head es-head"><div class="grow">${esTrilha(x)}<h1>${x.tipo==='espaco'?esAvatar(x,'medio'):x.tipo==='pasta'?'📁':x.tipo==='lista'?`<span class="es-ic es-ponto grande" style="--c:${esc(e?.cor||'')}" aria-hidden="true"></span>`:'📄'} ${esc(x.nome)}${x.tipo==='espaco'&&x.privado?' <span class="badge b-gray">🔒 Privado</span>':''}</h1>${x.descricao?`<div class="muted es-desc">${esc(x.descricao)}</div>`:''}</div>
    ${botoes}<button class="btn" onclick="esEditar('${x.id}')" title="${x.gerir?'Editar':'Detalhes'}">${x.gerir?'⚙️ Editar':'ℹ️ Detalhes'}</button></div>`;
}
function esVerEspaco(x){
  const pastas=esFilhos(x.id,'pasta').sort(esOrdem),listas=esFilhos(x.id,'lista').sort(esOrdem),docs=esDocsDe(x);
  const todas=esListasDe(x),r=esResumoAcoes(todas);
  const membros=x.privado?`<div class="small muted es-quem">🔒 Veem este espaço: ${[x.autor,...x.membros.filter(u=>u!==x.autor)].map(u=>esc(NC(u))).join(', ')} e os administradores.</div>`:'';
  return `${esCabecalho(x,`${esBotao('pasta',x.id,'+ Pasta')}${esBotao('lista',x.id,'+ Lista')}${esBotao('doc',x.id,'+ Documento')}`)}${membros}
    ${todas.length?`<div class="grid g4 es-kpis"><div class="card kpi"><div class="l">Listas</div><div class="v">${todas.length}</div></div><div class="card kpi"><div class="l">Ações em aberto</div><div class="v">${r.abertas}</div></div><div class="card kpi"><div class="l">Atrasadas</div><div class="v" style="${r.atrasadas?'color:var(--red)':''}">${r.atrasadas}</div></div><div class="card kpi"><div class="l">Concluído</div><div class="v">${r.pct}%</div></div></div>`:''}
    ${esSecao('📁 Pastas',esBotao('pasta',x.id,'+ Pasta'),pastas.length?`<div class="es-grade">${pastas.map(p=>{const ls=esListasDe(p),rr=esResumoAcoes(ls);return `<button type="button" class="card es-cartao" onclick="esAbrir('${p.id}')"><div class="es-cartao-topo"><span class="es-pasta-ic" aria-hidden="true">📁</span><div class="grow"><b>${esc(p.nome)}</b><div class="small muted">${ls.length} lista(s) · ${esDocsDe(p).length+ls.reduce((n,l)=>n+esDocsDe(l).length,0)} documento(s)</div></div></div>${p.descricao?`<div class="small es-desc">${esc(p.descricao)}</div>`:''}<div class="es-cartao-pe">${rr.total?`${bar(rr.pct)}<span class="small muted">${rr.abertas} em aberto${rr.atrasadas?` · <span class="pill-late">${rr.atrasadas} atrasada(s)</span>`:''}</span>`:'<span class="small muted">Nenhuma ação</span>'}</div></button>`}).join('')}</div>`:'','Nenhuma pasta. Pastas agrupam listas e documentos, por exemplo "Documentos" ou "Implantação".')}
    ${esSecao('☰ Listas',esBotao('lista',x.id,'+ Lista'),esTabelaListas(listas),'Nenhuma lista direto no espaço. Crie uma lista para organizar ações.')}
    ${esSecao('📄 Documentos',esBotao('doc',x.id,'+ Documento'),esListaDocs(docs),'Nenhum documento direto no espaço.')}`;
}
function esVerPasta(x){
  const listas=esFilhos(x.id,'lista').sort(esOrdem),docs=esDocsDe(x);
  return `${esCabecalho(x,`${esBotao('lista',x.id,'+ Lista')}${esBotao('doc',x.id,'+ Documento')}`)}
    ${esSecao('☰ Listas',esBotao('lista',x.id,'+ Lista'),esTabelaListas(listas),'Nenhuma lista nesta pasta.')}
    ${esSecao('📄 Documentos',esBotao('doc',x.id,'+ Documento'),esListaDocs(docs),'Nenhum documento nesta pasta.')}`;
}
function esVerLista(x){
  const todas=esAcoesLista(x.id),st=state.esFiltro??'abertas',q=(state.esBusca||'').trim().toLowerCase();
  const as=acoesProjetoFiltradas(todas,st).filter(a=>!q||a.oque.toLowerCase().includes(q)||U(a.quem).nome.toLowerCase().includes(q)).sort((a,b)=>(aberta(b)-aberta(a))||a.quando.localeCompare(b.quando));
  const n=s=>acoesProjetoFiltradas(todas,s).length;
  const docs=esDocsDe(x);
  const modo=state.esModo==='quadro'?'quadro':'lista';
  const restrito=ME().perfil==='Membro';
  return `${esCabecalho(x,`<div class="seg"><button class="${modo==='lista'?'on':''}" onclick="state.esModo='lista';render()">☰ Lista</button><button class="${modo==='quadro'?'on':''}" onclick="state.esModo='quadro';render()">▦ Quadro</button></div>${canEdit()?`<button class="btn pri" onclick="esNovaAcao('${x.id}')">+ Nova ação</button>`:''}`)}
    ${docs.length||esPodeEscrever()?`<div class="es-docs-lista">${docs.map(d=>`<button type="button" class="es-chip" onclick="esAbrir('${d.id}')">📄 ${esc(d.nome)}</button>`).join('')}${esBotao('doc',x.id,'+ Documento')}</div>`:''}
    <div class="filters">
      <input type="search" placeholder="Buscar ação ou responsável…" value="${esc(state.esBusca||'')}" oninput="state.esBusca=this.value;agendarFiltro(this)">
      <select aria-label="Status" onchange="state.esFiltro=this.value;render()">${[['abertas','Em aberto (todas)'],['Em andamento','Em andamento'],['Não iniciada','Não iniciada'],['Atrasada','Atrasada'],['Concluída','Concluída'],['Cancelada','Cancelada'],['','Todos os status']].map(([v,t])=>`<option value="${v}" ${st===v?'selected':''}>${t} (${n(v)})</option>`).join('')}</select>
      <span class="small muted">${as.length} de ${todas.length} ação(ões)</span>
    </div>
    ${canEdit()?esQuickAdd(x):''}
    ${modo==='quadro'?kanban(as):as.length?`<div class="card es-tabela">${tabelaAcoes(as,true)}</div>`:`<div class="card empty">${todas.length?`Nenhuma ação com este filtro. <a onclick="state.esFiltro='';render()">Ver todas</a>`:'Nenhuma ação nesta lista ainda. Use o campo acima para adicionar a primeira.'}</div>`}
    ${restrito?'<div class="small muted" style="margin-top:8px">Você vê as ações da lista sob sua responsabilidade, criadas por você ou dos projetos e reuniões de que participa.</div>':''}`;
}
// Linha "+ Adicionar ação" no topo da lista, como no ClickUp: título, responsável e prazo.
function esQuickAdd(x){
  const q=state.esQa||{};
  return `<form class="es-qa card" onsubmit="event.preventDefault();esAdicionarRapido('${x.id}')" aria-label="Adicionar ação na lista">
    <span class="es-qa-mais" aria-hidden="true">+</span>
    <input id="esQaO" placeholder="Adicionar ação… (digite e tecle Enter)" maxlength="300" value="${esc(q.oque||'')}" oninput="(state.esQa||(state.esQa={})).oque=this.value">
    <select id="esQaQ" aria-label="Responsável" onchange="(state.esQa||(state.esQa={})).quem=this.value">${optU(q.quem||ME().id)}</select>
    <input id="esQaD" type="date" aria-label="Prazo" value="${q.quando||D(7)}" onchange="(state.esQa||(state.esQa={})).quando=this.value">
    <button class="btn pri sm" type="submit">Adicionar</button>
  </form>`;
}
async function esAdicionarRapido(lid){
  const o=document.getElementById('esQaO').value.trim(),quem=document.getElementById('esQaQ').value,quando=document.getElementById('esQaD').value;
  if(!o)return toast('Escreva a ação');if(!quem)return toast('Escolha o responsável');if(!quando)return toast('Informe o prazo');
  if(!ES(lid))return;
  db.acoes.push(novaAcao({oque:o,quem,quando,origem:'Avulsa',listaId:lid}));
  state.esQa={quem,quando};
  if(!await save())return;
  render();document.getElementById('esQaO')?.focus();toast('Ação adicionada');
}
function esNovaAcao(lid){abrirAcao(null,{listaId:lid,quem:ME().id})}

/* ----- Documentos ----- */
async function esCarregarDoc(id){
  if(state.esDoc?.id===id)return;
  state.esDoc={id,carregando:true};render();
  try{
    const r=await api('/api/espacos/documento',{id});
    if(state.esSel!==id)return;
    state.esDoc={id,base:r.atualizado,editadoPor:r.editadoPor,salvo:esLimpar(r.conteudo),atual:esLimpar(r.conteudo),sujo:false};
  }catch(e){state.esDoc={id,erro:e.message}}
  render();
}
// Só tags e atributos simples ficam no documento (o texto vem de outras pessoas).
const ES_TAGS=new Set(['P','BR','B','STRONG','I','EM','U','S','STRIKE','H1','H2','H3','UL','OL','LI','BLOCKQUOTE','A','HR','CODE','PRE','DIV']);
function esLimpar(html){
  const doc=new DOMParser().parseFromString(`<body>${html||''}</body>`,'text/html');
  const out=document.createElement('div');
  const copiar=(de,para)=>{for(const n of [...de.childNodes]){
    if(n.nodeType===3){para.appendChild(document.createTextNode(n.nodeValue));continue}
    if(n.nodeType!==1)continue;
    const tag=n.tagName;
    if(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','TEMPLATE','svg','SVG','MATH','NOSCRIPT'].includes(tag))continue;
    if(!ES_TAGS.has(tag)){copiar(n,para);continue}
    // Parágrafo com listas, títulos ou citações dentro (o navegador às vezes gera): fica só o conteúdo.
    if((tag==='P'||tag==='DIV')&&n.querySelector('ul,ol,h1,h2,h3,blockquote,pre,hr,p,div')){copiar(n,para);continue}
    const el=document.createElement(tag==='DIV'?'P':tag==='STRIKE'?'S':tag);
    if(tag==='A'){const h=n.getAttribute('href')||'';if(/^(https?:|mailto:)/i.test(h.trim())){el.setAttribute('href',h.trim());el.setAttribute('target','_blank');el.setAttribute('rel','noopener noreferrer')}}
    if(tag==='UL'&&n.hasAttribute('data-checklist'))el.setAttribute('data-checklist','1');
    if(tag==='LI'&&n.getAttribute('data-feito')==='1')el.setAttribute('data-feito','1');
    copiar(n,el);para.appendChild(el);
  }};
  copiar(doc.body,out);
  return out.innerHTML;
}
const ES_FERRAMENTAS=[['B','bold','Negrito (Ctrl+B)','<b>N</b>'],['I','italic','Itálico (Ctrl+I)','<i>I</i>'],['U','underline','Sublinhado (Ctrl+U)','<u>S</u>'],['S','strikeThrough','Riscado','<s>R</s>'],null,
  ['H1','h1','Título','T1'],['H2','h2','Subtítulo','T2'],['P','p','Texto normal','¶'],null,
  ['UL','insertUnorderedList','Lista com marcadores','• Lista'],['OL','insertOrderedList','Lista numerada','1. Lista'],['CK','checklist','Lista de tarefas','☑ Tarefas'],null,
  ['Q','blockquote','Citação','❝'],['HR','insertHorizontalRule','Linha divisória','―'],['A','link','Link','🔗']];
function esVerDoc(x){
  const d=state.esDoc&&state.esDoc.id===x.id?state.esDoc:null;
  const ed=esPodeEscrever();
  let corpo;
  if(!d||d.carregando)corpo='<div class="card empty">Carregando o documento…</div>';
  else if(d.erro)corpo=`<div class="card empty">${esc(d.erro)} <a onclick="state.esDoc=null;esCarregarDoc('${x.id}')">Tentar novamente</a></div>`;
  else corpo=`<div class="card es-editor-card">
    ${ed?`<div class="es-barra" role="toolbar" aria-label="Formatação">${ES_FERRAMENTAS.map(f=>f?`<button type="button" title="${f[2]}" aria-label="${f[2]}" onmousedown="event.preventDefault()" onclick="esFormatar('${f[1]}')">${f[3]}</button>`:'<span class="sep" aria-hidden="true"></span>').join('')}</div>`:''}
    <div id="esEditor" class="es-editor" ${ed?'contenteditable="true"':''} role="textbox" aria-multiline="true" aria-label="Texto do documento" data-vazio="${ed?'Comece a escrever… Use a barra acima para títulos, listas e tarefas.':'Documento vazio.'}" oninput="esDigitou()" onclick="esCliqueDoc(event)" onkeydown="esTeclaDoc(event)" onpaste="esColar(event)"></div>
    <div class="es-doc-pe small muted"><span id="esDocEstado">${esEstadoDoc(d)}</span>${ed?`<button class="btn pri sm" id="esDocSalvar" onclick="esSalvarDoc()" ${d.sujo?'':'disabled'}>Salvar</button>`:'<span>Somente leitura</span>'}</div>
  </div>`;
  return `${esCabecalho(x,'')}${corpo}`;
}
function esEstadoDoc(d){return d.sujo?'● Alterações não salvas (Ctrl+S salva)':`Salvo · editado por ${esc(NC(d.editadoPor||ES(d.id)?.autor))} em ${esData(d.base)}`}
function esPosRender(){
  const el=document.getElementById('esEditor'),d=state.esDoc;
  if(!el||!d||d.carregando||d.erro)return;
  el.innerHTML=d.atual;
}
function esDigitou(){
  const el=document.getElementById('esEditor'),d=state.esDoc;if(!el||!d)return;
  d.atual=el.innerHTML;d.sujo=d.atual!==d.salvo;
  const b=document.getElementById('esDocSalvar');if(b)b.disabled=!d.sujo;
  const s=document.getElementById('esDocEstado');if(s)s.textContent=d.sujo?'● Alterações não salvas (Ctrl+S salva)':'Sem alterações';
}
function esFormatar(cmd){
  const el=document.getElementById('esEditor');if(!el)return;el.focus();
  if(['h1','h2','p','blockquote'].includes(cmd))document.execCommand('formatBlock',false,cmd);
  else if(cmd==='link'){const u=prompt('Endereço do link (https://…)','https://');if(!u||!/^(https?:\/\/|mailto:)/i.test(u.trim()))return;document.execCommand('createLink',false,u.trim())}
  else if(cmd==='checklist'){
    const ul=esBlocoAtual('UL');
    if(ul&&ul.hasAttribute('data-checklist')){ul.removeAttribute('data-checklist');[...ul.children].forEach(li=>li.removeAttribute('data-feito'))}
    else{if(!ul)document.execCommand('insertUnorderedList');const novo=esBlocoAtual('UL');if(novo)novo.setAttribute('data-checklist','1')}
  }
  else document.execCommand(cmd);
  esDigitou();
}
function esBlocoAtual(tag){const s=getSelection();let n=s&&s.anchorNode;const el=document.getElementById('esEditor');while(n&&n!==el){if(n.nodeType===1&&n.tagName===tag)return n;n=n.parentNode}return null}
function esCliqueDoc(ev){
  const li=ev.target.closest?.('ul[data-checklist] > li');if(!li||!esPodeEscrever())return;
  const r=li.getBoundingClientRect();if(ev.clientX-r.left>26)return;
  ev.preventDefault();li.toggleAttribute('data-feito');if(li.hasAttribute('data-feito'))li.setAttribute('data-feito','1');esDigitou();
}
function esTeclaDoc(ev){if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='s'){ev.preventDefault();esSalvarDoc()}}
function esColar(ev){
  const html=ev.clipboardData?.getData('text/html'),txt=ev.clipboardData?.getData('text/plain');
  ev.preventDefault();
  if(html)document.execCommand('insertHTML',false,esLimpar(html));
  else if(txt)document.execCommand('insertText',false,txt);
  esDigitou();
}
async function esSalvarDoc(){
  const d=state.esDoc;if(!d||!d.sujo||d.salvando)return;
  const conteudo=esLimpar(d.atual);
  d.salvando=true;
  try{
    const r=await api('/api/espacos/documento/salvar',{id:d.id,conteudo,base:d.base});
    Object.assign(d,{base:r.atualizado,editadoPor:r.editadoPor,salvo:conteudo,sujo:d.atual!==conteudo&&esLimpar(d.atual)!==conteudo});
    if(r.espacos){db.espacos=r.espacos;confirmed.espacos=structuredClone(r.espacos)}
    const s=document.getElementById('esDocEstado');if(s)s.innerHTML=esEstadoDoc(d);
    const b=document.getElementById('esDocSalvar');if(b)b.disabled=!d.sujo;
    toast('Documento salvo');
  }catch(e){toast(e.message)}
  finally{d.salvando=false}
}

/* ----- Tela ----- */
function vEspacos(){
  let x=ES(state.esSel);
  if(state.esSel&&!x){state.esSel=null;state.esDoc=null}
  let conteudo;
  if(!x)conteudo=esInicio();
  else if(x.tipo==='espaco')conteudo=esVerEspaco(x);
  else if(x.tipo==='pasta')conteudo=esVerPasta(x);
  else if(x.tipo==='lista')conteudo=esVerLista(x);
  else{conteudo=esVerDoc(x);if(!state.esDoc||state.esDoc.id!==x.id)setTimeout(()=>esCarregarDoc(x.id))}
  return `<div class="es-wrap${x?' com-sel':''}">${esArvore()}<section class="es-conteudo">${conteudo}</section></div>`;
}
VIEWS.espacos=vEspacos;
