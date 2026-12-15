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

/* ----- Formulários (criar / editar) no estilo do ClickUp (1.30.0) ----- */
const ES_PERM={total:['Edição total','Cria, edita, move e exclui qualquer pasta, lista ou documento do espaço. O dono e os administradores gerenciam as configurações.'],
  editar:['Editar','Cria e edita pastas, listas e documentos. Só move ou exclui o que criou. Não gerencia as configurações do espaço.'],
  ver:['Apenas exibição','Somente leitura: vê o espaço, as listas e os documentos, mas não cria nem edita nada no espaço.']};
const esPerm=e=>ES_PERM[e?.permissao]?e.permissao:'editar';
const esEscreveEm=x=>Boolean(x&&(x.tipo==='espaco'?x:ES(x.espacoId))?.criar);
// Onde o item pode ficar. Pasta: em um espaço. Lista: espaço ou pasta. Documento: espaço, pasta ou lista.
// Ao criar, mostra todos os espaços em que a pessoa pode criar; ao editar, só o espaço do item.
function esLocais(tipo,espacoId,excluir,todos){
  const espacos=todos?esEspacos().filter(e=>e.criar):[ES(espacoId)].filter(Boolean);
  const out=[];
  for(const e of espacos){
    out.push([e.id,e.nome,e,0]);
    if(tipo==='pasta')continue;
    const add=(pai,nivel)=>esFilhos(pai).sort(esOrdem).filter(f=>f.id!==excluir).forEach(f=>{
      if(f.tipo==='pasta'){out.push([f.id,f.nome,f,nivel]);add(f.id,nivel+1)}
      else if(f.tipo==='lista'&&tipo==='doc')out.push([f.id,f.nome,f,nivel]);
    });
    add(e.id,1);
  }
  return out;
}
const ES_ICONE_LOCAL={espaco:'🧩',pasta:'📁',lista:'☰',doc:'📄'};
function esNovo(tipo,pai){
  esFecharPop();
  if(tipo==='espaco')return esForm({tipo:'espaco',nome:'',descricao:'',cor:ES_CORES[(esEspacos().length*3)%ES_CORES.length],privado:false,membros:[],permissao:'editar'});
  const p=ES(pai);if(!p)return;
  esForm({tipo,nome:'',descricao:'',espacoId:p.espacoId,pai:p.id});
}
function esEditar(id){esFecharPop();const x=ES(id);if(x)esForm(x)}
function esToggle(nome,on,texto,sub,dis,onchange){
  return `<label class="es-toggle-linha"><span><b>${texto}</b><small>${sub}</small></span><input type="checkbox" name="${nome}" class="es-toggle" role="switch" ${on?'checked':''} ${dis} ${onchange?`onchange="${onchange}"`:''}></label>`;
}
function esForm(x){
  const novo=!x.id,ed=novo||x.gerir,dis=ed?'':'disabled';
  const sub={espaco:'Um espaço representa equipes, departamentos ou grupos, cada um com suas próprias pastas, listas e documentos.',
    pasta:'Use pastas para organizar suas listas e documentos.',lista:'Todas as listas ficam num espaço. Elas guardam as ações, com responsável, prazo e status.',
    doc:'Texto livre: procedimentos, atas, guias e combinados da equipe.'}[x.tipo];
  const ph={espaco:'Por exemplo: Marketing, Engenharia, RH',pasta:'Por exemplo: Projeto, cliente, equipe',lista:'Nome da sua lista ou projeto',doc:'Por exemplo: Procedimento de compras'}[x.tipo];
  let campos='';
  if(x.tipo==='espaco'){
    campos+=`<div class="f full"><span class="es-rot">Ícone e nome</span><div class="es-icone-nome"><button type="button" class="es-icone-bt" id="esPrevia" onclick="esPaleta()" ${dis} title="Escolher a cor" aria-label="Escolher a cor do espaço">${esAvatar(x,'grande')}</button><input name="nome" maxlength="120" required value="${esc(x.nome)}" ${dis} oninput="esPreviaCor()" placeholder="${ph}"></div>
      <div class="es-cores" id="esCores" hidden role="radiogroup" aria-label="Cor do espaço">${ES_CORES.map(c=>`<label class="es-cor" style="--c:${c}"><input type="radio" name="cor" value="${c}" ${x.cor===c?'checked':''} ${dis} onchange="esPreviaCor()"><span aria-label="${c}"></span></label>`).join('')}</div></div>
    <label class="f full"><span class="es-rot">Descrição <small>(opcional)</small></span><textarea name="descricao" maxlength="1000" ${dis} rows="2">${esc(x.descricao||'')}</textarea></label>
    <div class="f full es-perm-linha"><span class="es-rot-ic">👥 Permissão padrão <span class="es-info" title="O que as pessoas do espaço podem fazer. Quem criou o espaço e os administradores sempre podem tudo. O perfil Leitor sempre só lê.">ⓘ</span></span>
      <div class="es-perm"><input type="hidden" name="permissao" value="${esPerm(x)}"><button type="button" class="es-perm-bt" ${dis} onclick="esAbrirPerm(event)" aria-haspopup="listbox"><span id="esPermRot">${ES_PERM[esPerm(x)][0]}</span> ▾</button>
      <div class="es-perm-lista" id="esPermLista" hidden role="listbox">${Object.entries(ES_PERM).map(([k,[t,d]])=>`<button type="button" role="option" data-v="${k}" aria-selected="${esPerm(x)===k}" onclick="esEscolherPerm('${k}')"><b>${t}</b><span class="es-ok">✓</span><small>${d}</small></button>`).join('')}</div></div></div>
    ${esToggle('privado',x.privado,'Tornar privado','Somente você, as pessoas convidadas e os administradores têm acesso',dis,'esPrivado()')}
    <div class="f full es-membros" ${x.privado?'':'hidden'} onchange="esAtualizarAvs()"><div class="es-compart"><span class="es-rot">Compartilhar apenas com:</span><span class="es-avs" id="esAvs">${esAvs(x.autor||ME().id,x.membros||[])}</span></div>${listaPessoas('membros',db.users.filter(u=>u.ativo!==false||(x.membros||[]).includes(u.id)),x.membros||[],'Pessoas do espaço')}</div>`;
  }else{
    campos+=`<label class="f full"><span class="es-rot">Nome${x.tipo==='lista'?' <b class="es-obr">*</b>':''}</span><input name="nome" maxlength="120" required value="${esc(x.nome)}" ${dis} placeholder="${ph}"></label>`;
    if(x.tipo!=='doc')campos+=`<label class="f full"><span class="es-rot">Descrição</span><input name="descricao" maxlength="1000" value="${esc(x.descricao||'')}" ${dis} placeholder="${x.tipo==='pasta'?'Conte um pouco sobre sua pasta (opcional)':'Para que serve esta lista (opcional)'}"></label>`;
    const locais=esLocais(x.tipo,x.espacoId,x.id,novo);
    campos+=`<label class="f full"><span class="es-rot">${x.tipo==='pasta'?'Selecione uma localização':x.tipo==='lista'?'Espaço (localização)':'Localização'}</span><select name="pai" ${dis}>${locais.map(([v,t,o,n])=>`<option value="${v}" ${v===x.pai?'selected':''}>${'   '.repeat(n)}${ES_ICONE_LOCAL[o.tipo]} ${esc(t)}</option>`).join('')}</select></label>`;
  }
  if(x.tipo==='espaco'&&!novo&&x.gerir)campos+=`<button type="button" class="es-fx-linha full" onclick="esFluxoEditar('${x.id}')"><span class="es-fx-ic" aria-hidden="true">⊞</span><span class="grow"><b>Fluxo de trabalho</b><small>Visualizações, status das ações e recursos do espaço</small></span><span aria-hidden="true">›</span></button>`;
  const info=novo?'':`<div class="small muted full">Criado por ${esc(NC(x.autor))} em ${esData(x.criado)}${x.atualizado>x.criado+60000?` · alterado em ${esData(x.atualizado)}`:''}${ed?'':' · Você não tem permissão para alterar este item.'}</div>`;
  const tit=novo?{espaco:'Criar espaço',pasta:'Criar pasta',lista:'Criar lista',doc:'Criar documento'}[x.tipo]:`${ed?'Editar':'Detalhes d'+(x.tipo==='pasta'||x.tipo==='lista'?'a':'o')} ${ES_TIPO[x.tipo][1]}`;
  abrirModal(tit,`<p class="es-sub">${sub}</p><form id="fes" class="grid es-form" onsubmit="event.preventDefault();esGravar()"><input type="hidden" name="id" value="${x.id||''}"><input type="hidden" name="tipo" value="${x.tipo}">${campos}${info}</form>`,
    `${!novo&&x.gerir?`<button class="btn danger" style="margin-right:auto" onclick="esExcluir('${x.id}')">Excluir</button>`:''}<button class="btn" onclick="fecharModal()">${ed?'Cancelar':'Fechar'}</button>${ed?`<button class="btn es-escuro" onclick="esGravar()">${novo?(x.tipo==='espaco'?'Continuar':'Criar'):'Salvar'}</button>`:''}`);
  document.getElementById('modal').classList.add('es-modal');
  if(novo)document.querySelector('#fes [name=nome]')?.focus();
}
function esPaleta(){const c=document.getElementById('esCores');if(c)c.hidden=!c.hidden}
function esAbrirPerm(ev){ev.stopPropagation();const l=document.getElementById('esPermLista');l.hidden=!l.hidden;if(!l.hidden)setTimeout(()=>document.addEventListener('click',()=>{l.hidden=true},{once:true}))}
function esEscolherPerm(v){const f=document.getElementById('fes');f.permissao.value=v;document.getElementById('esPermRot').textContent=ES_PERM[v][0];
  document.querySelectorAll('#esPermLista [role=option]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.v===v)));document.getElementById('esPermLista').hidden=true}
function esPreviaCor(){const f=document.getElementById('fes');const c=new FormData(f).get('cor');const n=f.nome.value||'?';document.getElementById('esPrevia').innerHTML=esAvatar({nome:n,cor:c},'grande')}
function esAvs(dono,membros){const ids=[dono,...membros.filter(u=>u!==dono)],mais=ids.length-6;
  return ids.slice(0,6).map(u=>`<span class="es-av-p" title="${esc(U(u).nome)}${u===dono?' (dono)':''}">${av(u)}</span>`).join('')+(mais>0?`<span class="es-av-mais">+${mais}</span>`:'')}
function esAtualizarAvs(){const f=document.getElementById('fes'),el=document.getElementById('esAvs');if(!f||!el)return;const id=f.id.value;el.innerHTML=esAvs(id?ES(id)?.autor:ME().id,new FormData(f).getAll('membros'))}
function esPrivado(){const f=document.getElementById('fes');f.querySelector('.es-membros').hidden=!f.privado.checked}
async function esGravar(){
  const f=document.getElementById('fes');if(!f.reportValidity())return;
  const fd=new FormData(f),tipo=fd.get('tipo'),id=fd.get('id');
  const item={...(id?{id}:{}),tipo,nome:fd.get('nome').trim(),descricao:fd.get('descricao')||''};
  if(tipo==='espaco'){item.cor=fd.get('cor')||ES_CORES[0];item.privado=f.privado.checked;item.membros=item.privado?fd.getAll('membros'):[];item.permissao=fd.get('permissao')||'editar'}
  else{const pai=ES(fd.get('pai'));if(!pai)return toast('Escolha a localização');item.pai=pai.id;item.espacoId=pai.espacoId}
  if(tipo==='espaco'&&!id)return esFluxoNovo(item);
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
// "+" de um espaço, pasta ou lista: menu suspenso "Criar", como no ClickUp.
function esMenuCriar(id,ev){
  ev?.stopPropagation();const x=ES(id);if(!x)return;
  const bt=ev?.currentTarget,aberto=document.getElementById('esPop');
  esFecharPop();if(aberto&&aberto.dataset.de===id)return;
  const op=(t,i,d)=>`<button type="button" role="menuitem" onclick="esNovo('${t}','${x.id}')"><span class="es-pop-ic" aria-hidden="true">${i}</span><span><b>${ES_TIPO[t][0]}</b>${d?`<small>${d}</small>`:''}</span></button>`;
  const pop=document.createElement('div');pop.id='esPop';pop.className='es-pop';pop.dataset.de=id;pop.setAttribute('role','menu');
  pop.innerHTML=`<div class="es-pop-tit">Criar em ${esc(x.nome)}</div>${x.tipo!=='lista'?op('lista','☰','Acompanhe ações, responsáveis e prazos'):''}${x.tipo==='espaco'?op('pasta','📁','Agrupe listas e documentos'):''}${x.tipo!=='lista'?'<hr>':''}${op('doc','📄','')}`;
  document.body.appendChild(pop);
  const r=bt?bt.getBoundingClientRect():{right:innerWidth/2,bottom:innerHeight/3,top:innerHeight/3};
  const w=pop.offsetWidth,h=pop.offsetHeight;
  let left=r.right+8,top=r.top-6;
  if(left+w>innerWidth-8)left=Math.max(8,r.right-w);
  if(left!==r.right+8)top=r.bottom+6;
  if(top+h>innerHeight-8)top=Math.max(8,innerHeight-h-8);
  pop.style.left=left+'px';pop.style.top=top+'px';
  pop.querySelector('button')?.focus();
  setTimeout(()=>document.addEventListener('click',function fora(e){if(!pop.contains(e.target)){esFecharPop();document.removeEventListener('click',fora)}}));
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')esFecharPop()});

/* ----- Árvore lateral ----- */
function esNo(x,nivel){
  const filhos=x.tipo==='doc'?[]:esFilhos(x.id).sort(esOrdem);
  const temFilhos=filhos.length>0,aberto=esAbertos().has(x.id),sel=state.esSel===x.id;
  const cnt=x.tipo==='lista'?esAcoesLista(x.id).filter(aberta).length:0;
  const criar=esEscreveEm(x)&&x.tipo!=='doc'&&x.tipo!=='lista';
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
  const criar=esEscreveEm(x)&&(x.tipo==='espaco'||x.tipo==='pasta');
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
    <div class="es-lat" role="group" aria-label="Espaços"><div class="es-lat-no t-todos${todos?' on':''}"><span class="es-lat-seta vazia"></span><button type="button" class="es-lat-nome" onclick="esAbrir(null)" ${todos?'aria-current="page"':''}><span class="es-av todos-lat" aria-hidden="true">✱</span><span class="es-txt">Todos os espaços</span></button></div>
    ${lista.map(esNoLateral).join('')}
    ${esPodeCriarEspaco()?`<button type="button" class="es-lat-novo" onclick="esNovo('espaco')"><span aria-hidden="true">+</span> Novo espaço</button>`:''}</div>`;
}

/* ----- Conteúdo (1.30.0: visão geral e lista agrupada por status, no estilo do ClickUp) ----- */
const ES_ST={'Atrasada':['red','◔'],'Em andamento':['blue','◑'],'Não iniciada':['gray','○'],'Concluída':['green','✓'],'Cancelada':['gray','⊘']};
const ES_PRIO={'Crítica':'red','Alta':'amber','Média':'blue','Baixa':'gray'};
const ES_PRIO_ORDEM=['Crítica','Alta','Média','Baixa'];
const esFlag=p=>p?`<span class="es-flag c-${ES_PRIO[p]||'gray'}"><span aria-hidden="true">⚑</span>${esc(p)}</span>`:'<span class="es-flag vazio" aria-label="Sem prioridade">⚐</span>';
const esStIc=s=>`<i class="es-sti c-${ES_ST[s]?.[0]||'gray'}${s==='Cancelada'?' canc':''}" aria-hidden="true"></i>`;
const esStatusPill=s=>`<span class="es-st c-${ES_ST[s]?.[0]||'gray'}">${esStIc(s)}${esc(s.toUpperCase())}</span>`;
function esTrilha(x){
  const c=esCaminho(x);
  return `<nav class="es-trilha" aria-label="Caminho"><button type="button" class="es-voltar" onclick="esAbrir(${c.length>1?`'${c[c.length-2].id}'`:'null'})" aria-label="Voltar">‹</button>${c.map((p,i)=>`${i?'<span class="es-barra-sep" aria-hidden="true">/</span>':''}<a onclick="esAbrir('${p.id}')" class="${i===c.length-1?'atual':''}">${p.tipo==='espaco'?esAvatar(p,'mini'):`<span aria-hidden="true">${ES_ICONE_LOCAL[p.tipo]}</span>`}${esc(p.nome)}</a>`).join('')}</nav>`;
}
function esCartaoEspaco(e){
  const ls=esListasDe(e),r=esResumoAcoes(ls),pastas=esFilhos(e.id,'pasta').length,docs=ESI().filter(y=>y.espacoId===e.id&&y.tipo==='doc').length;
  return `<button type="button" class="card es-cartao" onclick="esAbrir('${e.id}')">
    <div class="es-cartao-topo">${esAvatar(e,'medio')}<div class="grow"><b>${esc(e.nome)}</b>${e.privado?' <span class="small muted">🔒 Privado</span>':''}<div class="small muted">${pastas} pasta(s) · ${ls.length} lista(s) · ${docs} documento(s)</div></div></div>
    ${e.descricao?`<div class="small es-desc">${esc(e.descricao)}</div>`:''}
    <div class="es-cartao-pe">${r.total?`<div class="es-prog">${bar(r.pct)}<span class="small">${r.total-r.abertas}/${r.total}</span></div><span class="small muted">${r.abertas} em aberto${r.atrasadas?` · <span class="pill-late">${r.atrasadas} atrasada(s)</span>`:''}</span>`:'<span class="small muted">Nenhuma ação nas listas</span>'}</div>
  </button>`;
}
const esResumo=d=>{const r=(d.resumo||'').trim();return r.toLowerCase().startsWith(d.nome.toLowerCase())?r.slice(d.nome.length).trim():r};
function esBotao(tipo,pai,texto,cls='btn sm'){return esEscreveEm(ES(pai))?`<button class="${cls}" onclick="esNovo('${tipo}','${pai}')">${texto}</button>`:''}

function esInicio(){
  const lista=esEspacos();
  return `<div class="head"><div class="grow"><h1>🧩 Espaços</h1><div class="muted">Organize o trabalho de cada área em pastas, listas de ações e documentos</div></div>${esPodeCriarEspaco()?`<button class="btn es-escuro" onclick="esNovo('espaco')">+ Novo espaço</button>`:''}</div>
    ${lista.length?`<div class="es-grade">${lista.map(esCartaoEspaco).join('')}</div>`:`<div class="card empty">${esPodeCriarEspaco()?'Nenhum espaço criado ainda.<br><button class="btn pri" style="margin-top:12px" onclick="esNovo(\'espaco\')">+ Criar o primeiro espaço</button>':'Nenhum espaço disponível para você. Os espaços são criados por gestores e administradores.'}</div>`}
    <div class="small muted" style="margin-top:14px">Como funciona: <b>Espaço</b> (uma área ou equipe) › <b>Pasta</b> (agrupa) › <b>Lista</b> (ações com responsável, prazo e status) e <b>Documentos</b> em qualquer nível. As ações das listas também aparecem em Planos de Ação e Minhas ações.</div>`;
}
// Cabeçalho: trilha "Espaço / Pasta / Lista", título, abas (Visão geral, Lista, Quadro) e botões.
function esCabecalho(x,abas,botoes){
  const e=ES(x.espacoId);
  const criar=esEscreveEm(x)&&x.tipo!=='doc';
  return `<div class="es-topo">${esTrilha(x)}
    <div class="es-titulo-linha"><h1>${x.tipo==='espaco'?esAvatar(x,'medio'):x.tipo==='pasta'?'<span aria-hidden="true">📁</span>':x.tipo==='lista'?`<span class="es-ic es-ponto grande" style="--c:${esc(e?.cor||'')}" aria-hidden="true"></span>`:'<span aria-hidden="true">📄</span>'} ${esc(x.nome)}${x.tipo==='espaco'&&x.privado?' <span class="badge b-gray">🔒 Privado</span>':''}</h1>
      <div class="es-titulo-bts">${botoes||''}${x.tipo==='espaco'||x.tipo==='pasta'?`<button class="btn" onclick="esEditarStatus('${x.id}')" title="Status das ações ${x.tipo==='pasta'?'desta pasta':'deste espaço'}">◎ Status</button>`:''}${criar?`<button class="btn es-escuro" onclick="esMenuCriar('${x.id}',event)">+ Criar</button>`:''}<button class="btn" onclick="esEditar('${x.id}')" title="${x.gerir?'Editar':'Detalhes'}" aria-label="${x.gerir?'Editar':'Detalhes'}">${x.gerir?'⚙️':'ℹ️'}</button></div></div>
    ${x.descricao?`<div class="muted es-desc">${esc(x.descricao)}</div>`:''}
    ${abas?`<div class="es-abas" role="tablist">${abas}</div>`:''}
  </div>`;
}
function esAba(k,i,t,atual,acao){return `<button type="button" role="tab" aria-selected="${k===atual}" class="${k===atual?'on':''}" onclick="${acao}">${i} ${t}</button>`}

/* Visão geral do espaço ou da pasta: Recentes, Documentos, Pastas / Resumo e a tabela de Listas. */
function esRecentes(x){
  const dentro=ESI().filter(y=>y.id!==x.id&&y.tipo!=='espaco'&&esCaminho(y).some(c=>c.id===x.id)).sort((a,b)=>b.atualizado-a.atualizado).slice(0,7);
  return dentro.length?`<div class="es-mini-lista">${dentro.map(y=>{const p=ES(y.pai);return `<button type="button" onclick="esAbrir('${y.id}')"><span aria-hidden="true">${ES_ICONE_LOCAL[y.tipo]}</span><span class="es-txt">${esc(y.nome)} <span class="muted">· em ${esc(p?.nome||'')}</span></span><span class="small muted">${new Date(y.atualizado).toLocaleDateString('pt-BR')}</span></button>`}).join('')}</div>`
    :'<div class="es-vazio-card"><div class="es-vazio-ic">🕘</div><div class="small muted">Nada criado aqui ainda.</div></div>';
}
function esCardDocs(x){
  const docs=ESI().filter(y=>y.tipo==='doc'&&esCaminho(y).some(c=>c.id===x.id)).sort((a,b)=>b.atualizado-a.atualizado);
  return docs.length?`<div class="es-mini-lista">${docs.slice(0,6).map(d=>`<button type="button" onclick="esAbrir('${d.id}')" title="${esc(esResumo(d))}"><span aria-hidden="true">📄</span><span class="es-txt">${esc(d.nome)}</span><span class="small muted">${esc(NC(d.editadoPor||d.autor))}</span></button>`).join('')}</div>${esBotao('doc',x.id,'+ Novo documento','es-link-add')}`
    :`<div class="es-vazio-card"><div class="es-vazio-ic">📄</div><div class="small muted">Ainda não há documentos nesta localização.</div>${esBotao('doc',x.id,'Adicionar documento','btn sm es-escuro')}</div>`;
}
function esCardPastas(x){
  const ps=esFilhos(x.id,'pasta').sort(esOrdem);
  return ps.length?`<div class="es-mini-lista">${ps.map(p=>{const ls=esListasDe(p),r=esResumoAcoes(ls);return `<button type="button" onclick="esAbrir('${p.id}')"><span aria-hidden="true">📁</span><span class="es-txt">${esc(p.nome)}</span><span class="small muted">${ls.length} lista(s)${r.abertas?` · ${r.abertas} em aberto`:''}</span></button>`}).join('')}</div>${esBotao('pasta',x.id,'+ Nova pasta','es-link-add')}`
    :`<div class="es-vazio-card"><div class="es-vazio-ic">📁</div><div class="small muted">Pastas agrupam listas e documentos.</div>${esBotao('pasta',x.id,'Adicionar pasta','btn sm es-escuro')}</div>`;
}
function esCardResumo(x){
  const r=esResumoAcoes(esListasDe(x));
  return `<div class="es-resumo"><div><span class="small muted">Em aberto</span><b>${r.abertas}</b></div><div><span class="small muted">Atrasadas</span><b style="${r.atrasadas?'color:var(--red)':''}">${r.atrasadas}</b></div><div><span class="small muted">Concluídas</span><b>${r.total-r.abertas}</b></div><div><span class="small muted">Progresso</span><b>${r.pct}%</b></div></div>`;
}
function esLinhaLista(l,mostrarLocal){
  const as=esAcoesLista(l.id),ab=as.filter(aberta),val=as.filter(a=>a.status!=='Cancelada'),conc=as.filter(a=>a.status==='Concluída').length;
  const pct=val.length?Math.round(conc/val.length*100):0,atr=ab.filter(a=>stA(a)==='Atrasada').length;
  const termino=ab.map(a=>a.quando).sort().at(-1),prio=ES_PRIO_ORDEM.find(p=>ab.some(a=>a.prioridade===p));
  const p=ES(l.pai);
  return `<tr class="click" onclick="esAbrir('${l.id}')"><td><span class="es-ic es-ponto" style="--c:${esc(ES(l.espacoId)?.cor||'')}" aria-hidden="true"></span> <b>${esc(l.nome)}</b>${mostrarLocal&&p?.tipo==='pasta'?` <span class="small muted">· 📁 ${esc(p.nome)}</span>`:''}</td>
    <td><div class="es-prog">${bar(pct)}<span class="small">${conc}/${val.length}</span></div></td>
    <td>${ab.length}${atr?` <span class="pill-late small">(${atr} atrasada${atr>1?'s':''})</span>`:''}</td>
    <td class="small" style="white-space:nowrap">${termino?`<span class="${termino<HOJE?'pill-late':''}">${br(termino)}</span>`:'<span class="muted">—</span>'}</td>
    <td>${prio?esFlag(prio):esFlag('')}</td><td>${pessoa(l.autor)}</td></tr>`;
}
function esCardListasCorpo(x){
  const listas=(x.tipo==='espaco'?esListasDe(x):esFilhos(x.id,'lista')).sort(esOrdem);
  return `${listas.length?`<div class="tbl"><table data-cards><thead><tr><th>Nome</th><th style="width:200px">Progresso</th><th>Em aberto</th><th>Término</th><th>Prioridade</th><th>Responsável</th></tr></thead><tbody>${listas.map(l=>esLinhaLista(l,x.tipo==='espaco')).join('')}</tbody></table></div>`:`<div class="es-vazio-card"><div class="es-vazio-ic">☰</div><div class="small muted">As listas guardam as ações, com responsável, prazo e status. Elas podem ficar direto no ${x.tipo==='espaco'?'espaço ou dentro de uma pasta':'pasta'}.</div>${esBotao('lista',x.id,'Adicionar lista','btn sm es-escuro')}</div>`}
    ${esBotao('lista',x.id,'+ Nova lista','es-link-add')}`;
}
/* Favoritos do espaço ou da pasta (como o cartão Favoritos do ClickUp): links da web ou itens do painel. */
function esCardFavoritos(x){
  const fs=x.favoritos||[],pode=esEscreveEm(x)&&canEdit();
  return fs.length?`<div class="es-mini-lista">${fs.map((f,i)=>{const interno=f.url.startsWith('#es'),alvo=interno?ES(f.url.slice(1)):null;
      return `<div class="es-fav"><button type="button" onclick="${interno?`esAbrir('${f.url.slice(1)}')`:`window.open(${esc(JSON.stringify(f.url))},'_blank','noopener')`}" title="${esc(interno?esNomeLista(f.url.slice(1))||'Item excluído':f.url)}"><span aria-hidden="true">${interno?ES_ICONE_LOCAL[alvo?.tipo]||'⚠️':'🔖'}</span><span class="es-txt">${esc(f.nome)}</span><span class="small muted">${interno?(alvo?'no painel':'excluído'):esc(esHost(f.url))}</span></button>${pode?`<button type="button" class="es-fav-x" onclick="esRemoverFavorito('${x.id}',${i})" aria-label="Remover ${esc(f.nome)}" title="Remover">×</button>`:''}</div>`}).join('')}</div>${pode?`<button type="button" class="es-link-add" onclick="esNovoFavorito('${x.id}')">+ Adicionar favorito</button>`:''}`
    :`<div class="es-vazio-card"><div class="es-vazio-ic">🔖</div><div class="small muted">Os favoritos guardam itens do painel ou qualquer endereço da web para a equipe.</div>${pode?`<button class="btn sm es-escuro" onclick="esNovoFavorito('${x.id}')">Adicionar favorito</button>`:''}</div>`;
}
const esHost=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return ''}};
function esNovoFavorito(id){
  const x=ES(id);if(!x)return;
  const itens=ESI().filter(y=>y.espacoId===x.espacoId&&y.id!==x.id&&y.tipo!=='espaco');
  abrirModal('Adicionar favorito',`<form id="fFav" class="grid es-form" onsubmit="event.preventDefault();esGravarFavorito('${id}')">
    <div class="f full es-fav-tipo"><label class="es-radio"><input type="radio" name="tipo" value="web" checked onchange="esTipoFav()"> Endereço da web</label><label class="es-radio"><input type="radio" name="tipo" value="item" onchange="esTipoFav()" ${itens.length?'':'disabled'}> Item deste espaço</label></div>
    <label class="f full" id="favUrl"><span class="es-rot">Endereço</span><input name="url" placeholder="https://…" maxlength="2000"></label>
    <label class="f full" id="favItem" hidden><span class="es-rot">Item</span><select name="item">${itens.map(y=>`<option value="${y.id}">${ES_ICONE_LOCAL[y.tipo]} ${esc(esNomeLista(y.id))}</option>`).join('')}</select></label>
    <label class="f full"><span class="es-rot">Nome</span><input name="nome" maxlength="120" placeholder="Como o favorito aparece (opcional para itens)"></label></form>`,
    `<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn es-escuro" onclick="esGravarFavorito('${id}')">Adicionar</button>`);
  document.getElementById('modal').classList.add('es-modal');
  document.querySelector('#fFav [name=url]')?.focus();
}
function esTipoFav(){const f=document.getElementById('fFav'),web=f.tipo.value==='web';document.getElementById('favUrl').hidden=!web;document.getElementById('favItem').hidden=web}
async function esGravarFavorito(id){
  const x=ES(id),f=document.getElementById('fFav');if(!x||!f)return;
  let nome=f.nome.value.trim(),url;
  if(f.tipo.value==='item'){const y=ES(f.item.value);if(!y)return toast('Escolha o item');url='#'+y.id;nome=nome||y.nome}
  else{url=f.url.value.trim();if(url&&!/^https?:\/\//i.test(url))url='https://'+url;if(!/^https?:\/\/[^\s]+$/i.test(url))return toast('Informe um endereço válido');nome=nome||esHost(url)||url}
  const r=await esEnviar('favoritos',{id,favoritos:[...(x.favoritos||[]),{nome,url}]});
  if(r){fecharModal();toast('Favorito adicionado.')}
}
async function esRemoverFavorito(id,i){
  const x=ES(id);if(!x)return;const fs=[...(x.favoritos||[])],[f]=fs.splice(i,1);
  if(!f||!confirm(`Remover o favorito "${f.nome}"?`))return;
  if(await esEnviar('favoritos',{id,favoritos:fs}))toast('Favorito removido.');
}

/* Visão geral: cartões que cada pessoa pode reorganizar arrastando (a ordem fica neste navegador). */
const ES_CARTOES={recentes:'Recentes',documentos:'Documentos',favoritos:'Favoritos',pastas:'Pastas',resumo:'Resumo',listas:'Listas'};
const esChaveCartoes=()=>'esCartoes:'+(ME()?.id||'');
function esOrdemCartoes(tipo){
  const padrao=tipo==='espaco'?['recentes','documentos','favoritos','pastas','listas']:['recentes','documentos','favoritos','resumo','listas'];
  let salvo=[];try{salvo=JSON.parse(localStorage.getItem(esChaveCartoes())||'[]')}catch{}
  const ordem=(Array.isArray(salvo)?salvo:[]).filter(k=>padrao.includes(k));
  padrao.forEach(k=>{if(!ordem.includes(k))ordem.push(k)});
  return ordem;
}
function esCartao(x,k){
  const corpo={recentes:()=>esRecentes(x),documentos:()=>esCardDocs(x),favoritos:()=>esCardFavoritos(x),pastas:()=>esCardPastas(x),resumo:()=>esCardResumo(x),listas:()=>esCardListasCorpo(x)}[k]();
  return `<section class="card es-card es-cartao-${k}" data-cartao="${k}"><h3><span class="es-alca" draggable="true" title="Arraste para reorganizar" aria-hidden="true">⠿</span>${ES_CARTOES[k]}</h3>${corpo}</section>`;
}
function esLigarCartoes(){
  const grade=document.querySelector('.es-cartoes');if(!grade)return;
  let arrastado=null;
  grade.querySelectorAll('.es-alca').forEach(h=>{const card=h.closest('[data-cartao]');
    h.addEventListener('dragstart',e=>{arrastado=card;e.dataTransfer.setData('text/plain',card.dataset.cartao);e.dataTransfer.setDragImage(card,20,20);card.classList.add('arrastando')});
    h.addEventListener('dragend',()=>{card.classList.remove('arrastando');grade.querySelectorAll('.alvo').forEach(c=>c.classList.remove('alvo'))})});
  grade.querySelectorAll('[data-cartao]').forEach(card=>{
    card.addEventListener('dragover',e=>{if(!arrastado||arrastado===card)return;e.preventDefault();card.classList.add('alvo')});
    card.addEventListener('dragleave',()=>card.classList.remove('alvo'));
    card.addEventListener('drop',e=>{e.preventDefault();card.classList.remove('alvo');if(!arrastado||arrastado===card)return;
      const ordem=[...grade.querySelectorAll('[data-cartao]')].map(c=>c.dataset.cartao),de=arrastado.dataset.cartao,para=card.dataset.cartao;
      ordem.splice(ordem.indexOf(de),1);ordem.splice(ordem.indexOf(para)+(ordem.indexOf(para)>=ordem.indexOf(de)?1:0),0,de);
      let todas=[];try{todas=JSON.parse(localStorage.getItem(esChaveCartoes())||'[]')}catch{}
      const final=[...ordem,...(Array.isArray(todas)?todas:[]).filter(k=>!ordem.includes(k))];
      try{localStorage.setItem(esChaveCartoes(),JSON.stringify(final))}catch{}
      arrastado=null;render()});
  });
}
function esVisaoGeral(x){
  const membros=x.tipo==='espaco'?`<div class="small muted es-quem">${x.privado?`🔒 Veem este espaço: ${[x.autor,...x.membros.filter(u=>u!==x.autor)].map(u=>esc(NC(u))).join(', ')} e os administradores.`:'🌐 Todos do painel veem este espaço.'} Permissão padrão: <b>${ES_PERM[esPerm(x)][0]}</b>.</div>`:'';
  return `${esCabecalho(x,esAba('geral','▦','Visão geral','geral',''))}${membros}
    <div class="es-cartoes">${esOrdemCartoes(x.tipo).map(k=>esCartao(x,k)).join('')}</div>
    <div class="small muted es-dica-cartoes">Dica: arraste os cartões pela alça ⠿ para reorganizar a visão geral.</div>`;
}
const esVerEspaco=esVisaoGeral,esVerPasta=esVisaoGeral;

/* Criar espaço, passo 2: "Defina seu fluxo de trabalho" (modelos, visualizações, status e recursos). */
const ES_RECURSOS={prioridade:['⚑','Prioridade','Coluna e bandeira de prioridade nas listas.'],progresso:['▰','Progresso (%)','Barra de % de conclusão nas listas e nos cartões.'],
  indicadores:['☑','Checklist, subações e anexos','Contadores de checklist, subações, comentários e anexos em cada ação.'],projeto:['📁','Etiqueta de projeto','Mostra o projeto da ação ao lado do nome.']};
const ES_VISOES={lista:['☰','Lista','Ações agrupadas por status, com colunas.',true],quadro:['▦','Quadro','Colunas por status, arrastando os cartões.',false]};
const ES_FLUXOS={
  iniciante:['Iniciante','Para tarefas do dia a dia',{visoes:['lista','quadro'],status:'painel',recursos:{prioridade:true,progresso:true,indicadores:true,projeto:false},listas:[['Tarefas']]}],
  marketing:['Equipes de marketing','Planeje campanhas e conteúdos',{visoes:['lista','quadro'],status:'marketing',recursos:{prioridade:true,progresso:false,indicadores:true,projeto:false},listas:[['Calendário de conteúdo'],['Campanhas']]}],
  projetos:['Gestão de projetos','Planeje, acompanhe e entregue projetos',{visoes:['lista','quadro'],status:'revisao',recursos:{prioridade:true,progresso:true,indicadores:true,projeto:true},listas:[['Tarefas do projeto','Projetos'],['Riscos e pendências','Projetos']]}],
  chamados:['Suporte e chamados','Atenda pedidos com prazo e prioridade',{visoes:['lista','quadro'],status:'chamados',recursos:{prioridade:true,progresso:false,indicadores:true,projeto:false},listas:[['Chamados']]}]
};
function esAplicarFluxo(k){const f=ES_FLUXOS[k];if(!f)return;const w=state.esWiz;w.modelo=k;w.visoes=[...f[2].visoes];w.status=f[2].status;w.recursos={...f[2].recursos}}
function esCadeiaSt(k){const m=k==='painel'?ES_ST_PAINEL:esModeloSt(k);if(!m)return '';const cfg=m;
  return esTodosSt(cfg).map(s=>`<span class="es-cadeia">${esIcCs(cfg,s)}${esc(s.nome.toUpperCase())}</span>`).join('<span class="muted" aria-hidden="true"> → </span>')}
function esFluxoNovo(item){
  state.esWiz={item,passo:'fluxo'};esAplicarFluxo('iniciante');esDesenharFluxo();
}
function esFluxoEditar(id){
  const x=ES(id);if(!x)return;
  state.esWiz={id,passo:'fluxo',edicao:true,visoes:[...(x.visoes||['lista','quadro'])],recursos:{prioridade:true,progresso:true,indicadores:true,projeto:true,...(x.recursos||{})}};
  esDesenharFluxo();
}
function esDesenharFluxo(){
  const w=state.esWiz;if(!w)return;
  const nomeRec=Object.keys(ES_RECURSOS).filter(k=>w.recursos[k]).map(k=>ES_RECURSOS[k][1]);
  const linha=(passo,ic,t,sub)=>`<button type="button" class="es-fx-linha" onclick="state.esWiz.passo='${passo}';esDesenharFluxo()"><span class="es-fx-ic" aria-hidden="true">${ic}</span><span class="grow"><b>${t}</b><small>${sub}</small></span><span aria-hidden="true">›</span></button>`;
  const voltar=`<button type="button" class="es-fx-voltar" onclick="state.esWiz.passo='fluxo';esDesenharFluxo()" aria-label="Voltar">←</button>`;
  let tit,corpo,pe;
  if(w.passo==='fluxo'){
    tit=w.edicao?'Fluxo de trabalho do espaço':'Defina seu fluxo de trabalho';
    const cards=w.edicao?'':`<div class="es-fx-modelos">${Object.entries(ES_FLUXOS).map(([k,[t,d]])=>`<button type="button" class="es-fx-modelo${w.modelo===k?' on':''}" aria-pressed="${w.modelo===k}" onclick="esAplicarFluxo('${k}');esDesenharFluxo()"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
      <div class="es-fx-sep">Personalizar os padrões para <b>${ES_FLUXOS[w.modelo][0]}</b></div>`;
    const x=w.edicao?ES(w.id):null;
    corpo=`<p class="es-sub">${w.edicao?'Visualizações e recursos que valem para todas as listas deste espaço.':'Escolha uma solução pronta ou personalize as visualizações, os status das ações e os recursos.'}</p>${cards}
      ${linha('visoes','◫','Visualizações padrão',w.visoes.map(v=>ES_VISOES[v][1]).join(', '))}
      ${w.edicao?`<button type="button" class="es-fx-linha" onclick="esEditarStatus('${w.id}')"><span class="es-fx-ic" aria-hidden="true">◎</span><span class="grow"><b>Status das ações</b><small>${x?.status?esTodosSt(x.status).map(s=>esc(s.nome)).join(' → '):'Padrão do painel'}</small></span><span aria-hidden="true">›</span></button>`:linha('status','◎','Status das ações',esCadeiaSt(w.status))}
      ${linha('recursos','⊞','Recursos',nomeRec.length?nomeRec.join(', '):'Nenhum recurso extra')}
      ${w.edicao?'':(()=>{const ls=ES_FLUXOS[w.modelo][2].listas;return `<p class="small muted" style="margin:12px 2px 0">Já cria: ${ls.map(([l,p])=>p?`📁 ${esc(p)} › ☰ ${esc(l)}`:`☰ ${esc(l)}`).join(', ')}.</p>`})()}`;
    pe=w.edicao?`<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn es-escuro" onclick="esSalvarFluxo()">Salvar</button>`
      :`<button class="btn" style="margin-right:auto" onclick="esVoltarPasso1()">Voltar</button><button class="btn es-escuro" onclick="esCriarEspaco()">Criar espaço</button>`;
  }else if(w.passo==='visoes'){
    tit=`${voltar}Visualizações padrão`;
    corpo=`<p class="es-sub">Visualizações que aparecem em cada lista do espaço. A visão geral do espaço e das pastas sempre aparece.</p><div class="es-fx-caixa">${Object.entries(ES_VISOES).map(([k,[ic,t,d,obr]])=>`<label class="es-toggle-linha"><span><b><span aria-hidden="true">${ic}</span> ${t}${obr?' <span class="muted">– Obrigatório</span>':''}</b><small>${d}</small></span><input type="checkbox" class="es-toggle" role="switch" ${w.visoes.includes(k)?'checked':''} ${obr?'disabled':''} onchange="esVisaoWiz('${k}',this.checked)"></label>`).join('')}</div>`;
    pe=`<button class="btn es-escuro es-feito" onclick="state.esWiz.passo='fluxo';esDesenharFluxo()">Feito</button>`;
  }else if(w.passo==='status'){
    tit=`${voltar}Status das ações`;
    corpo=`<p class="es-sub">Escolha um modelo. Depois dá para renomear, mudar cores e criar status em ◎ Status, no espaço, na pasta ou na lista.</p><div class="es-fx-caixa">${Object.entries(ES_MODELOS_ST).map(([k,[t]])=>`<label class="es-fx-st${w.status===k?' on':''}"><input type="radio" name="esWizSt" ${w.status===k?'checked':''} onchange="state.esWiz.status='${k}';esDesenharFluxo()"><span><b>${t}</b><span class="es-cadeias">${esCadeiaSt(k)}</span></span></label>`).join('')}</div>`;
    pe=`<button class="btn es-escuro es-feito" onclick="state.esWiz.passo='fluxo';esDesenharFluxo()">Feito</button>`;
  }else{
    const todos=Object.keys(ES_RECURSOS).every(k=>w.recursos[k]);
    tit=`${voltar}Habilitar recursos`;
    corpo=`<label class="es-fx-todos"><input type="checkbox" class="es-toggle" role="switch" ${todos?'checked':''} onchange="esTodosRecursos(this.checked)"> ${todos?'Desativar todos os recursos':'Ativar todos os recursos'}</label>
      <div class="es-fx-recursos">${Object.entries(ES_RECURSOS).map(([k,[ic,t,d]])=>`<button type="button" class="es-fx-rec${w.recursos[k]?' on':''}" aria-pressed="${!!w.recursos[k]}" onclick="state.esWiz.recursos.${k}=!state.esWiz.recursos.${k};esDesenharFluxo()"><span class="es-fx-rec-ic" aria-hidden="true">${ic}</span><span class="grow">${t}</span><span class="es-ajuda" title="${d}">ⓘ</span></button>`).join('')}</div>
      <p class="small muted">Responsável, prazo e status fazem parte de toda ação e não podem ser desligados.</p>`;
    pe=`<button class="btn es-escuro es-feito" onclick="state.esWiz.passo='fluxo';esDesenharFluxo()">Feito</button>`;
  }
  abrirModal(tit,corpo,pe);
  document.getElementById('modal').classList.add('es-modal','es-modal-fx');
}
function esVisaoWiz(k,on){const w=state.esWiz;w.visoes=Object.keys(ES_VISOES).filter(v=>v===k?on:w.visoes.includes(v));esDesenharFluxo()}
function esTodosRecursos(on){const w=state.esWiz;Object.keys(ES_RECURSOS).forEach(k=>w.recursos[k]=on);esDesenharFluxo()}
function esVoltarPasso1(){const w=state.esWiz;esForm({...w.item,tipo:'espaco'})}
async function esCriarEspaco(){
  const w=state.esWiz;if(!w)return;
  const status=w.status==='painel'?undefined:esModeloSt(w.status);
  const r=await esEnviar('salvar',{item:{...w.item,visoes:w.visoes,recursos:w.recursos,...(status?{status}:{})}});
  if(!r)return;
  const pastas={};
  for(const [l,p] of ES_FLUXOS[w.modelo][2].listas){
    let pai=r.id;
    if(p){if(!pastas[p]){const rp=await esEnviar('salvar',{item:{tipo:'pasta',nome:p,descricao:'',espacoId:r.id,pai:r.id}});if(!rp)break;pastas[p]=rp.id}pai=pastas[p]}
    if(!await esEnviar('salvar',{item:{tipo:'lista',nome:l,descricao:'',espacoId:r.id,pai}}))break;
  }
  state.esWiz=null;fecharModal();toast('Espaço criado.');esAbrir(r.id);
}
async function esSalvarFluxo(){
  const w=state.esWiz,x=ES(w?.id);if(!x)return;
  const r=await esEnviar('salvar',{item:{id:x.id,tipo:'espaco',nome:x.nome,descricao:x.descricao||'',cor:x.cor,privado:x.privado,membros:x.membros,permissao:x.permissao||'editar',visoes:w.visoes,recursos:w.recursos}});
  if(r){state.esWiz=null;fecharModal();toast('Fluxo de trabalho salvo.')}
}
// Recursos e visualizações do espaço onde o item está.
const esEspDe=x=>x&&(x.tipo==='espaco'?x:ES(x.espacoId));
const esRec=(x,k)=>esEspDe(x)?.recursos?.[k]!==false;
const esTemVisao=(x,v)=>{const e=esEspDe(x);return !e?.visoes||e.visoes.includes(v)};

/* ----- Status personalizados (1.30.0, como o "Editar status" do ClickUp) -----
   A lista usa os próprios status ou herda da pasta / do espaço. Sem nenhum, valem os status do painel.
   Ativos: o primeiro equivale a "Não iniciada", os demais a "Em andamento". Fechados equivalem a "Concluída".
   A ação guarda o id do status em `etapa`; se ele não existir mais, vale o equivalente do status do painel. */
const ES_COR_ST={gray:'#87909e',blue:'#4b6bfb',purple:'#7c4ddb',teal:'#0e9f9a',green:'#1e8e50',amber:'#c98a00',orange:'#e8590c',red:'#cf3c3c',pink:'#d6336c'};
const ES_CORES_ST=Object.keys(ES_COR_ST);
const ES_ST_PAINEL={ativos:[{id:'nao-iniciada',nome:'Não iniciada',cor:'gray'},{id:'em-andamento',nome:'Em andamento',cor:'blue'}],fechados:[{id:'concluida',nome:'Concluída',cor:'green'}]};
const ES_MODELOS_ST={
  painel:['Padrão do painel',ES_ST_PAINEL],
  simples:['Simples',{ativos:[['A fazer','gray'],['Fazendo','blue']],fechados:[['Feito','green']]}],
  revisao:['Com revisão',{ativos:[['A fazer','gray'],['Em andamento','blue'],['Em revisão','purple']],fechados:[['Concluído','green']]}],
  aprovacao:['Aprovação',{ativos:[['Pendente','gray'],['Em análise','amber']],fechados:[['Aprovado','green'],['Reprovado','red']]}],
  chamados:['Chamados',{ativos:[['Aberto','gray'],['Em atendimento','blue'],['Aguardando retorno','amber']],fechados:[['Resolvido','green']]}],
  marketing:['Conteúdo / campanhas',{ativos:[['Ideia','gray'],['Produção','blue'],['Aprovação','purple'],['Agendado','teal']],fechados:[['Publicado','green']]}]
};
const esIdSt=()=>'s'+Math.random().toString(36).slice(2,9);
function esModeloSt(k){const m=ES_MODELOS_ST[k]?.[1];if(!m)return null;const um=s=>Array.isArray(s)?{id:esIdSt(),nome:s[0],cor:s[1]}:{...s};return {ativos:m.ativos.map(um),fechados:m.fechados.map(um)}}
// Item de onde vêm os status (a própria lista, a pasta ou o espaço), ou null quando valem os do painel.
function esFonteSt(x){const c=x?esCaminho(x):[];for(let i=c.length-1;i>=0;i--)if(c[i].status)return c[i];return null}
const esCfgSt=x=>esFonteSt(x)?.status||null;
const esTodosSt=cfg=>[...cfg.ativos.map((s,i)=>({...s,fechado:false,ordem:i})),...cfg.fechados.map((s,i)=>({...s,fechado:true,ordem:100+i}))];
// Status personalizado da ação (null: cancelada).
function esEtapa(a,cfg){
  if(a.status==='Cancelada')return null;
  const todos=esTodosSt(cfg),fech=a.status==='Concluída';
  return todos.find(s=>s.id===a.etapa&&s.fechado===fech)||(fech?todos.find(s=>s.fechado):todos[a.status==='Em andamento'&&cfg.ativos.length>1?1:0]);
}
function esTipoIc(cfg,s){if(!s)return 'canc';if(s.fechado)return 'ok';return s.ordem===0?'vazio':'meio'}
const esIcCs=(cfg,s)=>`<i class="es-sti cs ${esTipoIc(cfg,s)}" style="--sc:${ES_COR_ST[s?.cor]||ES_COR_ST.gray}" aria-hidden="true"></i>`;
const esPillCs=(cfg,s)=>s?`<span class="es-st cs" style="--sc:${ES_COR_ST[s.cor]||ES_COR_ST.gray}">${esIcCs(cfg,s)}${esc(s.nome.toUpperCase())}</span>`:esStatusPill('Cancelada');
// Nome e selo do status da ação, para a janela da ação e outras telas.
function esStatusAcao(a){const l=a.listaId&&ES(a.listaId),cfg=l&&esCfgSt(l);if(!cfg)return null;const s=esEtapa(a,cfg);return {cfg,s,nome:s?s.nome:'Cancelada',pill:esPillCs(cfg,s)}}
function esPropStatus(a,s){const c=esStatusAcao(a);return c?`${c.pill} <span class="small muted">${c.s?.fechado?'':s==='Atrasada'?'· atrasada':''}</span>`:badge(s)}

/* Popover genérico (menu Criar, status, colunas). */
function esFecharPop(){document.getElementById('esPop')?.remove()}
function esPop(chave,bt,html,largura){
  const aberto=document.getElementById('esPop');
  esFecharPop();if(aberto&&aberto.dataset.de===chave)return null;
  const pop=document.createElement('div');pop.id='esPop';pop.className='es-pop';pop.dataset.de=chave;pop.setAttribute('role','menu');
  if(largura)pop.style.width=largura+'px';
  pop.innerHTML=html;document.body.appendChild(pop);
  const r=bt?bt.getBoundingClientRect():{left:innerWidth/2,right:innerWidth/2,bottom:innerHeight/3,top:innerHeight/3};
  const w=pop.offsetWidth,h=pop.offsetHeight;
  let left=Math.min(r.left,innerWidth-w-8),top=r.bottom+6;
  if(top+h>innerHeight-8)top=Math.max(8,r.top-h-6);
  pop.style.left=Math.max(8,left)+'px';pop.style.top=top+'px';
  pop.querySelector('button')?.focus({preventScroll:true});
  setTimeout(()=>document.addEventListener('click',function fora(e){if(pop.isConnected&&pop.contains(e.target))return;if(pop.isConnected)pop.remove();document.removeEventListener('click',fora)}));
  return pop;
}
const esOpPop=(acao,ic,txt,extra='',on=false)=>`<button type="button" role="menuitem" class="${on?'on':''}" onclick="${acao}"><span class="es-pop-ic" aria-hidden="true">${ic}</span><span><b>${txt}</b>${extra?`<small>${extra}</small>`:''}</span></button>`;

// Muda o status de uma ação pela lista (clique no ícone ou no selo de status).
function esMenuStatus(aid,ev){
  ev?.stopPropagation();const a=AC(aid);if(!a)return;
  if(!canEditAcao(a))return toast('Você não tem permissão para alterar esta ação');
  const cfg=esCfgSt(ES(a.listaId));
  let html='<div class="es-pop-tit">Status</div>';
  if(cfg){const atual=esEtapa(a,cfg);
    html+=`<div class="es-pop-grupo">Ativos</div>${cfg.ativos.map((s,i)=>esOpPop(`esMudarStatus('${aid}','${s.id}')`,esIcCs(cfg,{...s,fechado:false,ordem:i}),esc(s.nome),'',atual?.id===s.id)).join('')}
      <div class="es-pop-grupo">Fechados</div>${cfg.fechados.map((s,i)=>esOpPop(`esMudarStatus('${aid}','${s.id}')`,esIcCs(cfg,{...s,fechado:true,ordem:100+i}),esc(s.nome),'',atual?.id===s.id)).join('')}<hr>`;
  }else html+=['Não iniciada','Em andamento','Concluída'].map(s=>esOpPop(`esMudarStatus('${aid}','${s}')`,esStIc(s),s,'',a.status===s)).join('')+'<hr>';
  html+=esOpPop(`esMudarStatus('${aid}','Cancelada')`,esStIc('Cancelada'),'Cancelada','',a.status==='Cancelada');
  esPop('st'+aid,ev?.currentTarget,html,220);
}
async function esMudarStatus(aid,sid){
  esFecharPop();const a=AC(aid);if(!a)return;
  const cfg=esCfgSt(ES(a.listaId));
  if(!cfg||sid==='Cancelada'){if(sid==='Cancelada'||!cfg)delete a.etapa;return moverAcao(aid,sid)}
  const s=esTodosSt(cfg).find(y=>y.id===sid);if(!s)return;
  const antes=esEtapa(a,cfg);if(antes?.id===s.id&&a.etapa===s.id)return;
  if(s.fechado&&a.status!=='Concluída'&&bloqueioSub(a))return toast(bloqueioSub(a));
  if(s.fechado){a.status='Concluída';a.pct=100}
  else if(s.ordem===0)a.status=a.pct>0?'Em andamento':'Não iniciada';
  else{a.status='Em andamento';if(a.pct===0)a.pct=10}
  a.etapa=s.id;
  hist(a,`Status alterado de "${antes?antes.nome:'Cancelada'}" para "${s.nome}"`);
  if(!await save())return;render();toast('Status atualizado');
}

/* Janela "Editar status" (lista, pasta ou espaço). */
function esEditarStatus(id){
  const x=ES(id);if(!x)return;
  const proprio=!!x.status,fonte=esFonteSt(ES(x.pai))||null;
  state.esStEd={id,modo:proprio?'proprio':'herdar',cfg:JSON.parse(JSON.stringify(x.status||esCfgSt(x)||ES_ST_PAINEL)),modelo:''};
  esDesenharStatus();
}
function esDesenharStatus(){
  const ed=state.esStEd,x=ES(ed.id);if(!x)return;
  const pode=x.gerir,dis=pode?'':'disabled';
  const pai=x.tipo==='espaco'?null:ES(x.pai),fontePai=pai?esFonteSt(pai):null;
  const herdarRot=x.tipo==='espaco'?'Usar status do painel':pai?.tipo==='pasta'?'Herdar da pasta':'Herdar do espaço';
  const herdado=fontePai?.status||ES_ST_PAINEL;
  const cfg=ed.modo==='herdar'?herdado:ed.cfg;
  const linhaSt=(s,grupo,i)=>{const t={...s,fechado:grupo==='fechados',ordem:grupo==='fechados'?100+i:i};
    if(ed.modo==='herdar'||!pode)return `<div class="es-st-item">${esIcCs(cfg,t)}<span>${esc(s.nome.toUpperCase())}</span></div>`;
    return `<div class="es-st-item" draggable="true" data-g="${grupo}" data-i="${i}"><span class="es-arrasta" aria-hidden="true" title="Arraste para reordenar">⋮⋮</span>
      <button type="button" class="es-st-cor" title="Trocar a cor" aria-label="Trocar a cor de ${esc(s.nome)}" onclick="esCorSt('${grupo}',${i})">${esIcCs(cfg,t)}</button>
      <input value="${esc(s.nome)}" maxlength="40" aria-label="Nome do status" oninput="state.esStEd.cfg.${grupo}[${i}].nome=this.value">
      <span class="es-st-mover"><button type="button" title="Subir" aria-label="Subir" onclick="esMoverSt('${grupo}',${i},-1)" ${i?'':'disabled'}>↑</button><button type="button" title="Descer" aria-label="Descer" onclick="esMoverSt('${grupo}',${i},1)" ${i<cfg[grupo].length-1?'':'disabled'}>↓</button></span>
      <button type="button" class="es-st-x" title="Remover" aria-label="Remover ${esc(s.nome)}" onclick="esRemoverSt('${grupo}',${i})" ${cfg[grupo].length>1?'':'disabled'}>×</button></div>`};
  const bloco=(g,t,ajuda)=>`<div class="es-st-bloco"><div class="es-st-cab"><span>${t} <span class="es-ajuda" title="${ajuda}">ⓘ</span></span>${ed.modo==='proprio'&&pode?`<button type="button" class="es-mais" onclick="esNovoSt('${g}')" title="Adicionar status" aria-label="Adicionar status ${t.toLowerCase()}">+</button>`:''}</div>${cfg[g].map((s,i)=>linhaSt(s,g,i)).join('')}</div>`;
  const nomeFonte=x.tipo==='espaco'?'':fontePai?`<a onclick="esEditarStatus('${fontePai.id}')">gerenciador de status ${fontePai.tipo==='pasta'?'da pasta':'do espaço'} ${esc(fontePai.nome)}</a>`:pai?`<a onclick="esEditarStatus('${pai.tipo==='pasta'?pai.id:x.espacoId}')">gerenciador de status ${pai.tipo==='pasta'?'da pasta':'do espaço'}</a>`:'';
  const aviso=ed.modo==='herdar'?(x.tipo==='espaco'?'O espaço usa os status padrão do painel. Escolha "Usar status personalizados" para criar os seus.':`Abra o ${nomeFonte} para alterar esse modelo.`)
    :'O primeiro status ativo equivale a "Não iniciada"; os demais ativos, a "Em andamento"; os fechados, a "Concluída".';
  abrirModal(`Editar status de ${esc(x.nome)}`,`<div class="es-st-ed">
    <div class="es-st-esq">
      <div class="es-rot">Tipo de status <span class="es-ajuda" title="As ações desta ${ES_TIPO[x.tipo][1]} seguem estes status nas listas, no quadro e na janela da ação.">ⓘ</span></div>
      <label class="es-radio"><input type="radio" name="esStModo" ${ed.modo==='herdar'?'checked':''} ${dis} onchange="esModoSt('herdar')"> ${herdarRot}</label>
      <label class="es-radio"><input type="radio" name="esStModo" ${ed.modo==='proprio'?'checked':''} ${dis} onchange="esModoSt('proprio')"> Usar status personalizados</label>
      <div class="es-rot" style="margin-top:18px">Modelo de status</div>
      <select ${dis||(ed.modo==='herdar'?'disabled':'')} onchange="esModeloEscolhido(this.value)"><option value="">Selecione um modelo…</option>${Object.entries(ES_MODELOS_ST).map(([k,[t]])=>`<option value="${k}" ${ed.modelo===k?'selected':''}>${t}</option>`).join('')}</select>
      ${x.tipo!=='lista'?`<p class="small muted" style="margin-top:14px">As listas ${x.tipo==='pasta'?'desta pasta':'deste espaço'} que estiverem em "Herdar" usam estes status.</p>`:''}
    </div>
    <div class="es-st-dir"><p class="small muted">${aviso}</p>
      ${bloco('ativos','Ativos','Status de quem ainda está trabalhando na ação.')}
      ${bloco('fechados','Fechados','Status de ações terminadas: a ação fica concluída (100%).')}
    </div></div>`,
    `<span class="small muted es-st-nota">${pode?'Ações num status removido passam para o equivalente.':'Só quem criou, o dono do espaço ou um administrador altera os status.'}</span><button class="btn" onclick="fecharModal()">${pode?'Cancelar':'Fechar'}</button>${pode?'<button class="btn es-escuro" onclick="esAplicarStatus()">Aplicar alterações</button>':''}`);
  document.getElementById('modal').classList.add('es-modal','es-modal-st');
  esArrastarSt();
}
function esModoSt(m){const ed=state.esStEd;if(m==='proprio'&&ed.modo==='herdar'){const x=ES(ed.id);ed.cfg=JSON.parse(JSON.stringify(esCfgSt(x.tipo==='espaco'?null:ES(x.pai))||ES_ST_PAINEL))}ed.modo=m;esDesenharStatus()}
function esModeloEscolhido(k){const m=esModeloSt(k);if(!m)return;const ed=state.esStEd;ed.cfg=m;ed.modelo=k;ed.modo='proprio';esDesenharStatus()}
function esCorSt(g,i){const s=state.esStEd.cfg[g][i];s.cor=ES_CORES_ST[(ES_CORES_ST.indexOf(s.cor)+1)%ES_CORES_ST.length];esDesenharStatus()}
function esMoverSt(g,i,d){const l=state.esStEd.cfg[g],j=i+d;if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];esDesenharStatus()}
function esRemoverSt(g,i){const l=state.esStEd.cfg[g];if(l.length>1){l.splice(i,1);esDesenharStatus()}}
function esNovoSt(g){const l=state.esStEd.cfg[g];if(l.length>=(g==='ativos'?12:6))return toast('Limite de status atingido');l.push({id:esIdSt(),nome:g==='ativos'?'Novo status':'Fechado',cor:g==='ativos'?'blue':'green'});esDesenharStatus();
  setTimeout(()=>{const ins=document.querySelectorAll(`.es-st-item[data-g="${g}"] input`);const el=ins[ins.length-1];el?.focus();el?.select()})}
function esArrastarSt(){
  document.querySelectorAll('.es-st-item[draggable]').forEach(el=>{
    el.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',el.dataset.g+':'+el.dataset.i);el.classList.add('arrastando')});
    el.addEventListener('dragend',()=>el.classList.remove('arrastando'));
    el.addEventListener('dragover',e=>e.preventDefault());
    el.addEventListener('drop',e=>{e.preventDefault();const [g,i]=e.dataTransfer.getData('text/plain').split(':');if(g!==el.dataset.g)return;
      const l=state.esStEd.cfg[g],[it]=l.splice(+i,1);l.splice(+el.dataset.i,0,it);esDesenharStatus()});
  });
}
async function esAplicarStatus(){
  const ed=state.esStEd,x=ES(ed.id);if(!x)return;
  let status=null;
  if(ed.modo==='proprio'){
    const limpa=l=>l.map(s=>({id:s.id,nome:(s.nome||'').trim(),cor:s.cor}));
    status={ativos:limpa(ed.cfg.ativos),fechados:limpa(ed.cfg.fechados)};
    const nomes=[...status.ativos,...status.fechados].map(s=>s.nome);
    if(nomes.some(n=>!n))return toast('Dê um nome para cada status');
    const rep=nomes.find((n,i)=>nomes.findIndex(m=>m.toLowerCase()===n.toLowerCase())!==i);if(rep)return toast(`O status "${rep}" aparece duas vezes`);
  }
  const item={id:x.id,tipo:x.tipo,nome:x.nome,descricao:x.descricao||'',status};
  if(x.tipo==='espaco')Object.assign(item,{cor:x.cor,privado:x.privado,membros:x.membros,permissao:x.permissao||'editar'});
  const r=await esEnviar('salvar',{item});if(!r)return;
  state.esStEd=null;fecharModal();toast('Status atualizados.');
}

/* Lista: colunas configuráveis (menu do cabeçalho, como no ClickUp) e grupos (por status, responsável, prazo
   ou prioridade). A arrumação fica guardada neste navegador, para cada pessoa e lista. */
const ES_COLS={
  quem:{t:'Responsável',w:170,grupo:true,calc:{contar:'Contar',pessoas:'Pessoas diferentes'}},
  quando:{t:'Data de vencimento',w:150,grupo:true,calc:{contar:'Contar',cedo:'Mais cedo',tarde:'Mais tarde',atrasadas:'Atrasadas'}},
  prioridade:{t:'Prioridade',w:120,grupo:true,calc:{contar:'Contar',altas:'Críticas e altas'}},
  status:{t:'Status',w:150,grupo:true,calc:{contar:'Contar',fechadas:'Concluídas'}},
  pct:{t:'Progresso',w:130,grupo:false,calc:{media:'Média',min:'Mínimo',max:'Máximo'}}
};
const ES_COLS_PADRAO=['quem','quando','prioridade','status','pct'];
const esChaveVis=()=>'esVis:'+(ME()?.id||'');
function esVisTodas(){if(!state.esVis){try{state.esVis=JSON.parse(localStorage.getItem(esChaveVis())||'{}')||{}}catch{state.esVis={}}}return state.esVis}
function esVis(lid){const v=esVisTodas()[lid]||{};
  const ordem=(v.ordem||[]).filter(c=>ES_COLS[c]);ES_COLS_PADRAO.forEach(c=>{if(!ordem.includes(c))ordem.push(c)});
  return {ordem,ocultas:(v.ocultas||[]).filter(c=>ES_COLS[c]),ordenar:v.ordenar||null,grupo:v.grupo==='nenhum'||ES_COLS[v.grupo]?.grupo?v.grupo:'status',calc:v.calc||{}}}
function esGuardarVis(lid,v){esVisTodas()[lid]=v;try{localStorage.setItem(esChaveVis(),JSON.stringify(state.esVis))}catch{}esFecharPop();render()}
const esColsDoEspaco=(x,cols)=>cols.filter(c=>(c!=='prioridade'||esRec(x,'prioridade'))&&(c!=='pct'||esRec(x,'progresso')));
function esColsVisiveis(v,x){return esColsDoEspaco(x,v.ordem.filter(c=>!v.ocultas.includes(c)))}

// Valor de cada coluna para ordenar.
function esValor(a,c,cfg){
  if(c==='nome')return a.oque.toLowerCase();
  if(c==='quem')return (NC(a.quem)||'').toLowerCase();
  if(c==='quando')return a.quando||'9999';
  if(c==='prioridade')return ES_PRIO_ORDEM.indexOf(a.prioridade);
  if(c==='pct')return a.pct;
  if(c==='status'){if(cfg){const s=esEtapa(a,cfg);return s?s.ordem:999}return ES_GRUPOS.indexOf(stA(a))}
  return '';
}
function esOrdenar(as,v,cfg){
  const o=v.ordenar,c=o?.col||'quando',d=o?.dir==='desc'?-1:1;
  return [...as].sort((a,b)=>{const x=esValor(a,c,cfg),y=esValor(b,c,cfg);return (x<y?-1:x>y?1:0)*d||a.quando.localeCompare(b.quando)});
}
// Grupos da lista: [{k, cab (HTML), it, add (preset da linha "Adicionar ação" ou null), fechadoPadrao}].
function esGruposLista(x,as,v,cfg,pode){
  const g=v.grupo;
  if(g==='nenhum')return [{k:'todas',cab:'',it:as,add:pode?{}:null}];
  if(g==='status'){
    if(cfg){const out=esTodosSt(cfg).map(s=>({k:s.id,cab:esPillCs(cfg,s),it:as.filter(a=>esEtapa(a,cfg)?.id===s.id),add:pode&&!s.fechado?{etapa:s.id}:null,fechadoPadrao:s.fechado}));
      out.push({k:'Cancelada',cab:esStatusPill('Cancelada'),it:as.filter(a=>a.status==='Cancelada'),add:null,fechadoPadrao:true});return out}
    return ES_GRUPOS.map(s=>({k:s,cab:esStatusPill(s),it:as.filter(a=>stA(a)===s),add:pode&&(s==='Em andamento'||s==='Não iniciada')?{status:s}:null,fechadoPadrao:s==='Concluída'||s==='Cancelada'}));
  }
  if(g==='quem'){const ids=[...new Set(as.map(a=>a.quem))].sort((a,b)=>(NC(a)||'').localeCompare(NC(b)||''));
    return ids.map(u=>({k:u,cab:`<span class="es-g-pessoa">${av(u)}<b>${esc(NC(u)||'Sem responsável')}</b></span>`,it:as.filter(a=>a.quem===u),add:pode?{quem:u}:null}))}
  if(g==='prioridade')return ES_PRIO_ORDEM.map(p=>({k:p,cab:esFlag(p),it:as.filter(a=>a.prioridade===p),add:pode?{prioridade:p}:null}));
  if(g==='quando'){const sem=D(7),fx=[['vencidas','Vencidas',a=>aberta(a)&&a.quando<HOJE],['hoje','Hoje',a=>a.quando===HOJE],['semana','Próximos 7 dias',a=>a.quando>HOJE&&a.quando<=sem],['depois','Mais tarde',a=>a.quando>sem],['antes','Já passaram (fechadas)',a=>!aberta(a)&&a.quando<HOJE]];
    return fx.map(([k,t,f])=>({k,cab:`<span class="es-g-data${k==='vencidas'?' late':''}">📅 ${t}</span>`,it:as.filter(f),add:null,fechadoPadrao:k==='antes'}))}
  return [{k:'todas',cab:'',it:as,add:null}];
}
function esGrupoFechado(lid,k,padrao){const g=(state.esGrupos||={})[lid+'|'+k];return g===undefined?!!padrao:g}
function esAlternarGrupo(lid,k,padrao){(state.esGrupos||={})[lid+'|'+k]=!esGrupoFechado(lid,k,padrao);render()}
const ES_GRUPOS=['Atrasada','Em andamento','Não iniciada','Concluída','Cancelada'];

function esCelula(a,c,cfg){
  const s=stA(a);
  if(c==='quem')return pessoa(a.quem);
  if(c==='quando')return `<span class="small${s==='Atrasada'?' pill-late':''}" style="white-space:nowrap">${br(a.quando)}</span>`;
  if(c==='prioridade')return esFlag(a.prioridade);
  if(c==='status')return `<button type="button" class="es-st-bt" onclick="esMenuStatus('${a.id}',event)" aria-label="Mudar o status">${cfg?esPillCs(cfg,esEtapa(a,cfg)):esStatusPill(s)}</button>`;
  if(c==='pct')return `<div class="es-prog">${bar(a.pct,s==='Atrasada'?HEX.red:'')}<span class="small">${a.pct}%</span></div>`;
  return '';
}
function esLinhaAcao(a,cols,cfg){
  const s=stA(a),ck=CK(a),subs=ck.filter(i=>i.comentario!==undefined),e=cfg?esEtapa(a,cfg):null;
  const feita=cfg?(!e||e.fechado):s==='Concluída'||s==='Cancelada';
  const nomeSt=cfg?(e?e.nome:'Cancelada'):s;
  const mostraSub=ck.length&&esRec(ES(a.listaId),'indicadores'),aberto=mostraSub&&state.esAbertas?.[a.id];
  const seta=mostraSub?`<button type="button" class="es-sub-seta${aberto?' aberta':''}" aria-expanded="${!!aberto}" aria-label="${aberto?'Esconder':'Mostrar'} checklist e subações" title="Checklist e subações" onclick="event.stopPropagation();(state.esAbertas||={})['${a.id}']=!${!!aberto};render()">▸</button>`:'<span class="es-sub-seta vazio" aria-hidden="true"></span>';
  const filhas=aberto?ck.map(i=>`<tr class="es-sub-linha" onclick="state.modalTab='ck';abrirAcao('${a.id}')">
    <td class="es-c-nome"><div class="es-sub-nome"><input type="checkbox" ${i.feita?'checked':''} ${canEditAcao(a)?'':'disabled'} aria-label="Marcar ${esc(i.texto)}" onclick="event.stopPropagation()" onchange="esMarcarItem('${a.id}','${i.id}',this.checked)"><span class="${i.feita?'feita':''}">${esc(i.texto)}</span>${i.comentario!==undefined?'<span class="es-tag">Subação</span>':''}</div></td>
    ${cols.map(c=>`<td class="es-c-${c}">${c==='quem'&&i.resp?pessoa(i.resp):c==='quando'&&i.prazo?`<span class="small${!i.feita&&i.prazo<HOJE?' pill-late':''}">${br(i.prazo)}</span>`:''}</td>`).join('')}</tr>`).join(''):'';
  return `<tr class="es-linha" onclick="abrirAcao('${a.id}')">
    <td class="es-c-nome"><div class="es-nome-acao">${seta}<button type="button" class="es-st-ic" title="${esc(nomeSt)}: clique para mudar" aria-label="Status ${esc(nomeSt)}. Mudar o status" onclick="esMenuStatus('${a.id}',event)">${cfg?esIcCs(cfg,e):esStIc(s)}</button><span class="es-txt-acao${feita?' feita':''}">${esc(a.oque)}</span>
      ${!esRec(ES(a.listaId),'indicadores')?'':`${subs.length?`<span class="es-ind" title="Subações">↳ ${subs.filter(i=>i.feita).length}/${subs.length}</span>`:''}${ck.length&&ck.length!==subs.length?`<span class="es-ind" title="Checklist">☑ ${ckFeitas(a)}/${ck.length}</span>`:''}${a.comentarios.length?`<span class="es-ind" title="Comentários">💬 ${a.comentarios.length}</span>`:''}${a.evidencias.length?`<span class="es-ind" title="Evidências">📎 ${a.evidencias.length}</span>`:''}`}${a.projetoId&&PJ(a.projetoId)&&esRec(ES(a.listaId),'projeto')?`<span class="es-tag">${esc(PJ(a.projetoId).nome)}</span>`:''}</div></td>
    ${cols.map(c=>`<td class="es-c-${c}">${esCelula(a,c,cfg)}</td>`).join('')}</tr>${filhas}`;
}
// Marca um item do checklist (ou subação) direto na lista, sem abrir a ação.
async function esMarcarItem(aid,k,v){
  const a=AC(aid),i=a&&CK(a).find(x=>x.id===k);if(!i)return;
  if(!canEditAcao(a)){render();return toast('Você não tem permissão para alterar esta ação')}
  i.feita=v;hist(a,`Checklist: "${i.texto}" ${v?'feita':'desmarcada'} (${ckFeitas(a)}/${CK(a).length})`);
  if(!v&&Number.isInteger(i.comentario)&&a.status==='Concluída'){a.status='Em andamento';a.pct=Math.min(ckPct(a),95);hist(a,`Status alterado de "Concluída" para "Em andamento" (subação "${i.texto}" reaberta)`);toast('A ação voltou para "Em andamento"')}
  if(!await save())return;render();
}
function esCalcular(it,c,fn,cfg){
  if(!fn||!it.length)return '';
  if(fn==='contar')return `${it.length} ação(ões)`;
  if(fn==='pessoas')return `${new Set(it.map(a=>a.quem)).size} pessoa(s)`;
  const datas=it.map(a=>a.quando).filter(Boolean).sort();
  if(fn==='cedo')return datas.length?'Mais cedo: '+br(datas[0]):'';
  if(fn==='tarde')return datas.length?'Mais tarde: '+br(datas[datas.length-1]):'';
  if(fn==='atrasadas')return `${it.filter(a=>stA(a)==='Atrasada').length} atrasada(s)`;
  if(fn==='altas')return `${it.filter(a=>a.prioridade==='Crítica'||a.prioridade==='Alta').length} crítica(s)/alta(s)`;
  if(fn==='fechadas')return `${it.filter(a=>a.status==='Concluída').length}/${it.length} concluída(s)`;
  const p=it.map(a=>a.pct);
  if(fn==='media')return 'Média '+Math.round(p.reduce((s,n)=>s+n,0)/p.length)+'%';
  if(fn==='min')return 'Mínimo '+Math.min(...p)+'%';
  if(fn==='max')return 'Máximo '+Math.max(...p)+'%';
  return '';
}
function esLinhaCalc(it,cols,v,cfg){
  if(!cols.some(c=>v.calc[c]))return '';
  return `<tr class="es-calc"><td></td>${cols.map(c=>`<td class="es-c-${c}">${esCalcular(it,c,v.calc[c],cfg)}</td>`).join('')}</tr>`;
}
// Cabeçalho da coluna: abre o menu (classificar, ordenar a coluna inteira, agrupar, mover, calcular, ocultar).
function esTh(lid,c,v){
  const t=c==='nome'?'Nome':ES_COLS[c].t,o=v.ordenar?.col===c?v.ordenar.dir:'';
  return `<th class="es-c-${c}"${c!=='nome'?` style="width:${ES_COLS[c].w}px"`:''}><button type="button" class="es-th${o?' on':''}" onclick="esMenuColuna('${lid}','${c}',event)" aria-haspopup="menu">${t}${o?`<span aria-label="${o==='asc'?'crescente':'decrescente'}">${o==='asc'?' ↑':' ↓'}</span>`:''}${v.grupo===c?' <span class="es-th-g" title="Agrupado por esta coluna">▤</span>':''}<span class="es-th-seta" aria-hidden="true">⌄</span></button></th>`;
}
function esMenuColuna(lid,c,ev){
  ev?.stopPropagation();const v=esVis(lid),o=v.ordenar?.col===c?v.ordenar.dir:'';
  const prox=o==='asc'?'desc':o==='desc'?'':'asc';
  const vis=esColsVisiveis(v,ES(lid)),i=vis.indexOf(c);
  let html=`<div class="es-pop-tit">${c==='nome'?'Nome':ES_COLS[c].t}</div>`+
    esOpPop(`esClassificar('${lid}','${c}','${prox}',false)`,'⇅','Classificar',o?`Agora: ${o==='asc'?'crescente':'decrescente'}. Clique para ${prox?'inverter':'tirar'}.`:'Dentro de cada grupo')+
    esOpPop(`esClassificar('${lid}','${c}','${o==='asc'?'desc':'asc'}',true)`,'⇣','Ordenar coluna inteira','Tira os grupos e ordena tudo')+
    (c!=='nome'&&ES_COLS[c].grupo?esOpPop(`esAgrupar('${lid}','${v.grupo===c?'status':c}')`,'▤',v.grupo===c&&c!=='status'?'Voltar a agrupar por status':'Agrupar por esta coluna','',v.grupo===c):'')+
    (v.grupo!=='nenhum'?esOpPop(`esAgrupar('${lid}','nenhum')`,'☰','Sem grupos'):'');
  if(c!=='nome'){
    html+='<hr>'+(i>0?esOpPop(`esMoverCol('${lid}','${c}','inicio')`,'⇤','Mover para o início'):'')+(i<vis.length-1?esOpPop(`esMoverCol('${lid}','${c}','fim')`,'⇥','Mover para o final'):'')+
      `<div class="es-pop-grupo">Calcular</div><div class="es-pop-calc">${[['','Nenhum'],...Object.entries(ES_COLS[c].calc)].map(([k,t])=>`<button type="button" class="${(v.calc[c]||'')===k?'on':''}" onclick="esCalc('${lid}','${c}','${k}')">${t}</button>`).join('')}</div><hr>`+
      esOpPop(`esOcultarCol('${lid}','${c}',true)`,'⊘','Ocultar coluna');
  }
  esPop('col'+lid+c,ev?.currentTarget,html,270);
}
function esMenuColunas(lid,ev){
  ev?.stopPropagation();const v=esVis(lid);
  const html=`<div class="es-pop-tit">Colunas</div>${esColsDoEspaco(ES(lid),v.ordem).map(c=>`<label class="es-pop-chk"><input type="checkbox" ${v.ocultas.includes(c)?'':'checked'} onchange="esOcultarCol('${lid}','${c}',!this.checked)"> ${ES_COLS[c].t}</label>`).join('')}<hr>${esOpPop(`esRestaurarVis('${lid}')`,'↺','Restaurar o padrão','Colunas, ordem, grupos e cálculos')}`;
  esPop('cols'+lid,ev?.currentTarget,html,240);
}
function esClassificar(lid,c,dir,inteira){const v=esVis(lid);v.ordenar=dir?{col:c,dir}:null;if(inteira)v.grupo='nenhum';esGuardarVis(lid,v)}
function esAgrupar(lid,g){const v=esVis(lid);v.grupo=g;esGuardarVis(lid,v)}
function esMoverCol(lid,c,onde){const v=esVis(lid);v.ordem=v.ordem.filter(x=>x!==c);if(onde==='inicio')v.ordem.unshift(c);else v.ordem.push(c);esGuardarVis(lid,v)}
function esCalc(lid,c,fn){const v=esVis(lid);if(fn)v.calc[c]=fn;else delete v.calc[c];esGuardarVis(lid,v)}
function esOcultarCol(lid,c,ocultar){const v=esVis(lid);v.ocultas=v.ocultas.filter(x=>x!==c);if(ocultar)v.ocultas.push(c);esGuardarVis(lid,v)}
function esRestaurarVis(lid){delete esVisTodas()[lid];try{localStorage.setItem(esChaveVis(),JSON.stringify(state.esVis))}catch{}esFecharPop();render()}

function esAddLinha(x,g,preset,ncols,cfg){
  const q=state.esQa;
  const ic=cfg?esIcCs(cfg,preset.etapa?esTodosSt(cfg).find(s=>s.id===preset.etapa):null):esStIc(preset.status||'Não iniciada');
  if(q?.lista===x.id&&q.g===g.k)return `<tr class="es-add-form"><td colspan="${ncols}"><form onsubmit="event.preventDefault();esAdicionarRapido('${x.id}')" class="es-qa">
    <span class="es-st-ic" aria-hidden="true">${ic}</span>
    <input id="esQaO" placeholder="Nome da ação (tecle Enter)" maxlength="300" value="${esc(q.oque||'')}" oninput="state.esQa.oque=this.value" onkeydown="if(event.key==='Escape'){state.esQa=null;render()}">
    <select id="esQaQ" aria-label="Responsável" onchange="state.esQa.quem=this.value">${optU(q.quem||ME().id)}</select>
    <input id="esQaD" type="date" aria-label="Prazo" value="${q.quando||D(7)}" onchange="state.esQa.quando=this.value">
    <button class="btn sm" type="button" onclick="state.esQa=null;render()">Cancelar</button><button class="btn es-escuro sm" type="submit">Salvar</button></form></td></tr>`;
  return `<tr class="es-add"><td colspan="${ncols}"><button type="button" onclick='esAbrirQa(${JSON.stringify(x.id)},${JSON.stringify(g.k)},${esc(JSON.stringify(preset))})'>+ Adicionar ação</button></td></tr>`;
}
function esAbrirQa(lid,k,preset){const q=state.esQa;state.esQa={lista:lid,g:k,preset,quem:preset.quem||q?.quem,quando:q?.quando};render();document.getElementById('esQaO')?.focus()}

function esQuadroCs(x,as,cfg){
  const cols=[...esTodosSt(cfg),null];
  return `<div class="small muted" style="margin-bottom:8px"><span class="kanban-arrastar">Arraste os cartões para mudar o status. </span>Os status são os ${esFonteSt(x)===x?'desta lista':'herdados de '+esc(esFonteSt(x).nome)}.</div><div class="es-kb">${cols.map(s=>{
    const it=as.filter(a=>s?esEtapa(a,cfg)?.id===s.id:a.status==='Cancelada');if(!s&&!it.length)return '';
    return `<div class="es-kcol" data-st="${s?s.id:'Cancelada'}"><h3>${esPillCs(cfg,s)}<span class="muted">${it.length}</span></h3>
    ${it.map(a=>`<div class="kc" draggable="true" data-id="${a.id}" style="border-left-color:${esRec(x,'prioridade')?HEX[COR[a.prioridade]]:'var(--line)'}" onclick="abrirAcao('${a.id}')"><div class="t">${esc(a.oque)}${ckTag(a)}</div>${esRec(x,'progresso')?bar(a.pct,stA(a)==='Atrasada'?HEX.red:''):''}<div class="m" style="margin-top:8px">${av(a.quem)}<span class="${stA(a)==='Atrasada'?'pill-late':''}">📅 ${br(a.quando)}</span><button type="button" class="es-st-bt" onclick="esMenuStatus('${a.id}',event)" aria-label="Mudar o status">⋯</button></div></div>`).join('')}</div>`}).join('')}</div>`;
}
function esLigarQuadro(){
  document.querySelectorAll('.es-kcol').forEach(c=>{c.addEventListener('dragover',e=>{e.preventDefault();c.classList.add('over')});c.addEventListener('dragleave',()=>c.classList.remove('over'));
    c.addEventListener('drop',e=>{e.preventDefault();c.classList.remove('over');const id=e.dataTransfer.getData('text/plain');if(id)esMudarStatus(id,c.dataset.st)})});
}

function esVerLista(x){
  const todas=esAcoesLista(x.id),q=(state.esBusca||'').trim().toLowerCase();
  const as=todas.filter(a=>!q||a.oque.toLowerCase().includes(q)||U(a.quem).nome.toLowerCase().includes(q));
  const docs=esDocsDe(x),temQuadro=esTemVisao(x,'quadro'),modo=state.esModo==='quadro'&&temQuadro?'quadro':'lista';
  const pode=canEdit()&&esEscreveEm(x);
  const restrito=ME().perfil==='Membro';
  const cfg=esCfgSt(x),fonte=esFonteSt(x);
  const v=esVis(x.id),cols=esColsVisiveis(v,x),n=cols.length+1;
  const abas=esAba('lista','☰','Lista',modo,"state.esModo='lista';render()")+(temQuadro?esAba('quadro','▦','Quadro',modo,"state.esModo='quadro';render()"):'');
  const grupos=esGruposLista(x,esOrdenar(as,v,cfg),v,cfg,pode).map(g=>{
    if(!g.it.length&&!g.add)return '';
    const fechado=g.cab&&esGrupoFechado(x.id,g.k,g.fechadoPadrao);
    return `<tbody class="es-grupo">${g.cab?`<tr class="es-grupo-topo"><td colspan="${n}"><button type="button" class="es-grupo-bt" aria-expanded="${!fechado}" onclick='esAlternarGrupo(${JSON.stringify(x.id)},${esc(JSON.stringify(g.k))},${!!g.fechadoPadrao})'><span class="es-seta-g${fechado?'':' aberta'}" aria-hidden="true">▸</span>${g.cab}<span class="muted small">${g.it.length}</span></button></td></tr>`:''}
      ${fechado?'':g.it.map(a=>esLinhaAcao(a,cols,cfg)).join('')+(g.add?esAddLinha(x,g,g.add,n,cfg):'')+esLinhaCalc(g.it,cols,v,cfg)}</tbody>`}).join('');
  const stInfo=`<button type="button" class="es-chip" onclick="esEditarStatus('${x.id}')" title="Editar os status desta lista">◎ Status: ${cfg?(fonte===x?'personalizados':'de '+esc(fonte.nome)):'padrão do painel'}</button>`;
  return `${esCabecalho(x,abas,pode?`<button class="btn" onclick="esNovaAcao('${x.id}')">+ Nova ação</button>`:'')}
    <div class="es-docs-lista">${stInfo}${docs.map(d=>`<button type="button" class="es-chip" onclick="esAbrir('${d.id}')">📄 ${esc(d.nome)}</button>`).join('')}${pode?`<button type="button" class="es-chip tracejado" onclick="esNovo('doc','${x.id}')">+ Documento</button>`:''}</div>
    <div class="es-filtros"><input type="search" placeholder="🔍 Buscar ação ou responsável…" value="${esc(state.esBusca||'')}" oninput="state.esBusca=this.value;agendarFiltro(this)"><span class="small muted">${as.length} ação(ões) · ${todas.filter(aberta).length} em aberto</span>
      ${modo==='lista'&&(v.grupo!=='status'||v.ordenar)?`<span class="es-chip-estado">${v.grupo==='nenhum'?'Sem grupos':v.grupo!=='status'?'Agrupado por '+ES_COLS[v.grupo].t.toLowerCase():''}${v.ordenar?`${v.grupo!=='status'?' · ':''}Ordenado por ${(v.ordenar.col==='nome'?'nome':ES_COLS[v.ordenar.col].t.toLowerCase())}`:''} <button type="button" onclick="esRestaurarVis('${x.id}')" title="Voltar ao padrão">×</button></span>`:''}</div>
    ${modo==='quadro'?(cfg?esQuadroCs(x,as,cfg):kanban(as)):`<div class="card es-tabela es-grupos"><button type="button" class="es-th-mais" onclick="esMenuColunas('${x.id}',event)" title="Mostrar ou ocultar colunas" aria-label="Mostrar ou ocultar colunas">⊕</button><table data-livre><thead><tr>${esTh(x.id,'nome',v)}${cols.map(c=>esTh(x.id,c,v)).join('')}</tr></thead>${grupos||`<tbody><tr><td colspan="${n}" class="empty">Nenhuma ação nesta lista.</td></tr></tbody>`}</table></div>`}
    ${restrito?'<div class="small muted" style="margin-top:8px">Você vê as ações da lista sob sua responsabilidade, criadas por você ou dos projetos e reuniões de que participa.</div>':''}`;
}
async function esAdicionarRapido(lid){
  const o=document.getElementById('esQaO').value.trim(),quem=document.getElementById('esQaQ').value,quando=document.getElementById('esQaD').value;
  if(!o)return toast('Escreva a ação');if(!quem)return toast('Escolha o responsável');if(!quando)return toast('Informe o prazo');
  const l=ES(lid);if(!l)return;
  const p=state.esQa?.preset||{},cfg=esCfgSt(l);
  let st='Não iniciada',pct=0,extra={};
  if(p.status==='Em andamento'){st='Em andamento';pct=10}
  if(p.etapa&&cfg){const s=esTodosSt(cfg).find(y=>y.id===p.etapa);if(s&&!s.fechado){extra.etapa=s.id;if(s.ordem>0){st='Em andamento';pct=10}}}
  if(p.prioridade)extra.prioridade=p.prioridade;
  db.acoes.push(novaAcao({oque:o,quem,quando,origem:'Avulsa',listaId:lid,status:st,pct,...extra}));
  state.esQa={...state.esQa,oque:'',quem,quando};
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
  const ed=esEscreveEm(x);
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
  esLigarQuadro();esLigarCartoes();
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
  const li=ev.target.closest?.('ul[data-checklist] > li');if(!li||!document.querySelector('#esEditor[contenteditable]'))return;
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
