/* ===================== Espaços (1.28.0) =====================
   Modelo do ClickUp: Espaço > Pasta > Lista > Ações, com Documentos em qualquer nível.
   O servidor envia em db.espacos só os espaços que a pessoa vê (e tudo o que há dentro), sem o conteúdo dos
   documentos, que vem de /api/espacos/documento ao abrir. As ações de uma lista são ações do painel com `listaId`. */
const ES_CORES=['#00703c','#2f9e44','#0ca678','#1971c2','#4263eb','#7048e8','#ae3ec9','#d6336c','#e03131','#f76707','#f59f00','#8d6e63','#495057'];
const ES_TIPO={espaco:['Espaço','espaço'],pasta:['Pasta','pasta'],lista:['Lista','lista'],doc:['Documento','documento']};
// 1.33.0: o servidor manda também o que está na lixeira (marcado com `excluido`). ESI() deixa de fora a lixeira e
// tudo o que está dentro de um item da lixeira; ESI_TUDO() traz tudo (para a tela Lixeira).
const ESI_TUDO=()=>db.espacos||[];
let esCacheAtivos={de:null,lista:[]};
function ESI(){
  const tudo=ESI_TUDO();if(esCacheAtivos.de===tudo)return esCacheAtivos.lista;
  const porId=new Map(tudo.map(x=>[x.id,x])),fora=new Map();
  const naLixeira=x=>{if(fora.has(x.id))return fora.get(x.id);let r=false;for(let c=x,n=0;c&&n<12;c=c.tipo==='espaco'?null:porId.get(c.pai)||porId.get(c.espacoId),n++)if(c.excluido){r=true;break}fora.set(x.id,r);return r};
  esCacheAtivos={de:tudo,lista:tudo.filter(x=>!naLixeira(x))};return esCacheAtivos.lista;
}
const ES=id=>id?ESI().find(x=>x.id===id):undefined;
// Arquivado: o próprio item ou algo acima dele. Some do menu e das visões gerais, a menos que "Mostrar arquivados".
const esArquivado=x=>{for(let c=x,n=0;c&&n<12;c=c.tipo==='espaco'?null:ES(c.pai),n++)if(c.arquivado)return c;return null};
const esMostraArq=()=>Boolean(state.esMostrarArq);
const esFilhos=(pai,tipo)=>ESI().filter(x=>x.pai===pai&&x.tipo!=='espaco'&&(!tipo||x.tipo===tipo)&&(!x.arquivado||esMostraArq()));
/* Preferências de cada pessoa neste navegador (como no ClickUp, só você vê): ordem e espaços ocultos no menu,
   e os Favoritos da barra lateral. */
const esPref=(k,padrao)=>{try{const v=JSON.parse(localStorage.getItem(`es${k}:${ME()?.id||''}`)||'null');return v??padrao}catch{return padrao}};
const esGuardarPref=(k,v)=>{try{localStorage.setItem(`es${k}:${ME()?.id||''}`,JSON.stringify(v))}catch{}};
const esOcultos=()=>new Set(esPref('Ocultos',[]));
const esFavs=()=>esPref('Favs',[]).filter(id=>ES(id));
function esOrdemEspacos(lista){
  const ordem=esPref('OrdemEsp',[]);const pos=id=>{const i=ordem.indexOf(id);return i<0?1e6:i};
  return lista.sort((a,b)=>pos(a.id)-pos(b.id)||a.nome.localeCompare(b.nome,'pt-BR'));
}
// Espaços visíveis no menu: sem os arquivados (a menos que mostre) e sem os ocultos (a menos que "todos").
const esEspacos=(todos)=>esOrdemEspacos(ESI().filter(x=>x.tipo==='espaco'&&(!x.arquivado||esMostraArq())&&(todos||state.esMostrarOcultos||!esOcultos().has(x.id))));
const esPodeCriarEspaco=()=>isMgr();
const esLetra=nome=>(nome.trim().match(/[\p{L}\p{N}]/u)||['?'])[0].toUpperCase();
const esAvatar=(e,cls='')=>`<span class="es-av ${cls}" style="background:${esc(e.cor||ES_CORES[0])}" aria-hidden="true">${esc(esLetra(e.nome))}</span>`;
// 1.32.0: pasta com cor (ícone de pasta pintado) ou o 📁 de sempre.
const esPastaIc=(x,cls='es-ic')=>x?.cor?`<span class="${cls} es-pasta-cor" style="--c:${esc(x.cor)}" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M3 6.5A2.5 2.5 0 0 1 5.5 4h3.6c.6 0 1.2.24 1.6.66L12.2 6.2h6.3A2.5 2.5 0 0 1 21 8.7v8.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/></svg></span>`:`<span class="${cls}" aria-hidden="true">📁</span>`;
const esCadeado=x=>x.privado?`<span class="es-cad" title="${x.tipo==='espaco'?'Espaço':x.tipo==='pasta'?'Pasta':'Lista'} privad${x.tipo==='espaco'?'o':'a'}" aria-label="privado">🔒</span>`:'';
const esIcone=x=>x.tipo==='espaco'?esAvatar(x):x.tipo==='pasta'?esPastaIc(x):x.tipo==='lista'?'<span class="es-ic es-ponto" aria-hidden="true"></span>':'<span class="es-ic" aria-hidden="true">📄</span>';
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
  if(x&&(x.tipo==='espaco'||x.tipo==='pasta'))state.esModo='geral';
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
  const espacos=todos?esEspacos(true).filter(e=>e.criar):[ES(espacoId)].filter(Boolean);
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
// Menu + > Modelos: abre o Criar pasta já com a lista de modelos aberta.
function esNovoComModelo(pai){esNovo('pasta',pai);setTimeout(()=>document.querySelector('.es-usar-modelos')?.click(),60)}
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
    const pasta=x.tipo==='pasta';
    campos+=`<label class="f full"><span class="es-rot">Nome${x.tipo==='lista'?' <b class="es-obr">*</b>':''}</span>${pasta?`<span class="es-nome-cor"><input name="nome" maxlength="120" required value="${esc(x.nome)}" ${dis} placeholder="${ph}"><button type="button" class="es-nome-cor-bt" id="esPrevia" onclick="esPaleta()" ${dis} title="Cor da pasta" aria-label="Escolher a cor da pasta">${x.cor?esPastaIc(x,''):'<span aria-hidden="true">💧</span>'}</button></span>`:`<input name="nome" maxlength="120" required value="${esc(x.nome)}" ${dis} placeholder="${ph}">`}</label>`;
    if(pasta)campos+=`<div class="es-cores full" id="esCores" hidden role="radiogroup" aria-label="Cor da pasta"><label class="es-cor sem"><input type="radio" name="cor" value="" ${!x.cor?'checked':''} ${dis} onchange="esPreviaCorPasta()"><span aria-label="Sem cor">📁</span></label>${ES_CORES.map(c=>`<label class="es-cor" style="--c:${c}"><input type="radio" name="cor" value="${c}" ${x.cor===c?'checked':''} ${dis} onchange="esPreviaCorPasta()"><span aria-label="${c}"></span></label>`).join('')}</div>`;
    if(x.tipo!=='doc')campos+=`<label class="f full"><span class="es-rot">Descrição</span><input name="descricao" maxlength="1000" value="${esc(x.descricao||'')}" ${dis} placeholder="${pasta?'Conte um pouco sobre sua pasta (opcional)':'Para que serve esta lista (opcional)'}"></label>`;
    const locais=esLocais(x.tipo,x.espacoId,x.id,novo);
    campos+=`<label class="f full"><span class="es-rot">${pasta?'Selecione uma localização':x.tipo==='lista'?'Espaço (localização)':'Localização'}</span><select name="pai" ${dis} onchange="esRotuloStForm()">${locais.map(([v,t,o,n])=>`<option value="${v}" ${v===x.pai?'selected':''}>${'   '.repeat(n)}${ES_ICONE_LOCAL[o.tipo]} ${esc(t)}</option>`).join('')}</select></label>`;
    if(x.tipo!=='doc'){
      // Configurações > Status, como no ClickUp. Ao criar, escolhe herdar ou um modelo; ao editar, abre o Editar status.
      campos+=`<div class="f full"><span class="es-rot">Configurações</span><input type="hidden" name="stModelo" value="">
        <button type="button" class="es-cfg-linha" ${novo?`onclick="esEscolherStForm(event)" aria-haspopup="menu"`:`onclick="fecharModal();esEditarStatus('${x.id}')"`} ${novo||x.gerir?'':'disabled'}><span class="es-cfg-ic" aria-hidden="true">◎</span><span class="grow"><b>Status</b><small id="esStRot">${novo?esTextoHerdaSt(ES(x.pai)):(x.status?`Personalizados: ${esc(x.status.ativos.concat(x.status.feitos||[],x.status.fechados).map(s=>s.nome).join(', ')).slice(0,90)}`:esTextoHerdaSt(ES(x.pai)))}</small></span><span class="es-info" title="Os status das ações desta ${pasta?'pasta':'lista'}. Sem personalizar, valem os status de onde ela está.">?</span><span aria-hidden="true">›</span></button></div>`;
      const esp=ES(x.espacoId),candidatos=db.users.filter(u=>(u.ativo!==false||(x.membros||[]).includes(u.id))&&(!esp?.privado||u.perfil==='Administrador'||u.id===esp.autor||(esp.membros||[]).includes(u.id)));
      campos+=esToggle('privado',x.privado,'Tornar privado','Somente você, os membros convidados, o dono do espaço e os administradores têm acesso',dis,'esPrivado()');
      campos+=`<div class="f full es-membros" ${x.privado?'':'hidden'} onchange="esAtualizarAvs()"><div class="es-compart"><span class="es-rot">Compartilhar apenas com</span><span class="es-avs" id="esAvs">${esAvs(x.autor||ME().id,x.membros||[])}</span></div>${listaPessoas('membros',candidatos,x.membros||[],'Pessoas com acesso')}</div>`;
      if(pasta&&novo)campos+=`<input type="hidden" name="modeloPasta" value=""><div class="full small muted" id="esModeloPastaInfo" hidden></div>`;
    }
  }
  if(x.tipo==='espaco'&&!novo&&x.gerir)campos+=`<button type="button" class="es-fx-linha full" onclick="esFluxoEditar('${x.id}')"><span class="es-fx-ic" aria-hidden="true">⊞</span><span class="grow"><b>Fluxo de trabalho</b><small>Visualizações, status das ações e recursos do espaço</small></span><span aria-hidden="true">›</span></button>`;
  const info=novo?'':`<div class="small muted full">Criado por ${esc(NC(x.autor))} em ${esData(x.criado)}${x.atualizado>x.criado+60000?` · alterado em ${esData(x.atualizado)}`:''}${ed?'':' · Você não tem permissão para alterar este item.'}</div>`;
  const tit=novo?{espaco:'Criar espaço',pasta:'Criar pasta',lista:'Criar lista',doc:'Criar documento'}[x.tipo]:`${ed?'Editar':'Detalhes d'+(x.tipo==='pasta'||x.tipo==='lista'?'a':'o')} ${ES_TIPO[x.tipo][1]}`;
  abrirModal(tit,`<p class="es-sub">${sub}</p><form id="fes" class="grid es-form" onsubmit="event.preventDefault();esGravar()"><input type="hidden" name="id" value="${x.id||''}"><input type="hidden" name="tipo" value="${x.tipo}">${campos}${info}</form>`,
    `${!novo&&x.gerir?`<button class="btn danger" style="margin-right:auto" onclick="esExcluir('${x.id}')">🗑 Lixeira</button>`:''}${novo&&x.tipo==='pasta'?`<button type="button" class="btn es-usar-modelos" style="margin-right:auto" onclick="esMenuModelosPasta(event)" aria-haspopup="menu">Usar modelos</button>`:''}<button class="btn" onclick="fecharModal()">${ed?'Cancelar':'Fechar'}</button>${ed?`<button class="btn es-escuro" onclick="esGravar()">${novo?(x.tipo==='espaco'?'Continuar':'Criar'):'Salvar'}</button>`:''}`);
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
function esPreviaCorPasta(){const f=document.getElementById('fes'),c=new FormData(f).get('cor');document.getElementById('esPrevia').innerHTML=c?esPastaIc({cor:c},''):'<span aria-hidden="true">💧</span>'}
// "Usar status de Espaço" / "da Pasta" / "do painel", conforme de onde viriam os status.
function esTextoHerdaSt(pai){const fonte=esFonteSt(pai);return fonte?`Usar status ${fonte.tipo==='espaco'?'do espaço':fonte.tipo==='pasta'?'da pasta':'da lista'} (${esc(fonte.nome)})`:'Usar status do painel'}
function esRotuloStForm(){const f=document.getElementById('fes');if(!f||f.id.value||!f.stModelo)return;const k=f.stModelo.value,el=document.getElementById('esStRot');
  if(el)el.innerHTML=k?`Modelo: ${esc(esModelosMeus()[k]?.nome||ES_MODELOS_ST[k]?.[0]||k)}`:esTextoHerdaSt(ES(f.pai.value))}
function esEscolherStForm(ev){
  ev.stopPropagation();const f=document.getElementById('fes'),bt=ev.currentTarget,atual=f.stModelo.value;
  const aberto=document.getElementById('esPop');esFecharPop();if(aberto?.dataset.de==='stform')return;
  const item=(k,t,cad)=>`<button type="button" role="menuitemradio" aria-checked="${atual===k}" onclick="esDefinirStForm('${k}')"><span class="es-pop-ic" aria-hidden="true">${atual===k?'✓':''}</span><span><b>${esc(t)}</b>${cad?`<small>${cad}</small>`:''}</span></button>`;
  const meus=Object.entries(esModelosMeus());
  esPopEm(bt,'stform',`<div class="es-pop-tit">Status d${f.tipo.value==='pasta'?'a pasta':'a lista'}</div>${item('',esTextoHerdaSt(ES(f.pai.value)).replace(/<[^>]+>/g,''),'Herda e acompanha as mudanças de lá')}<hr><div class="es-pop-grupo">Usar um modelo</div>${Object.entries(ES_MODELOS_ST).map(([k,[t,c]])=>item(k,t,esc(c.ativos.concat(c.feitos||[],c.fechados).map(s=>Array.isArray(s)?s[0]:s.nome).join(' › ')))).join('')}${meus.length?`<div class="es-pop-grupo">Meus modelos</div>${meus.map(([k,m])=>item(k,m.nome,'')).join('')}`:''}<div class="small muted" style="padding:6px 10px 4px">Depois de criar, ◎ Status ajusta nomes e cores.</div>`,'es-pop-largo');
}
function esDefinirStForm(k){const f=document.getElementById('fes');esFecharPop();if(!f)return;f.stModelo.value=k;esRotuloStForm()}
// Modelos de pasta ("Usar modelos" no Criar pasta): já criam listas, documentos e os status.
const ES_MODELOS_PASTA={
  projeto:{nome:'Projeto',ic:'🚀',desc:'Planejamento, execução e encerramento, com os status de Projetos',st:'projetos',listas:['Planejamento','Execução','Encerramento'],docs:['Termo de abertura']},
  cliente:{nome:'Cliente',ic:'🤝',desc:'Propostas, entregas e pós-venda de um cliente',st:'aprovacao',listas:['Propostas','Entregas','Pós-venda'],docs:['Ficha do cliente']},
  equipe:{nome:'Equipe',ic:'👥',desc:'Rotinas e demandas da equipe, com combinados',st:'simples',listas:['Rotinas','Demandas'],docs:['Combinados da equipe']},
  sprints:{nome:'Sprints',ic:'🏃',desc:'Backlog e sprint atual, com os status de Scrum',st:'scrum',listas:['Backlog','Sprint 1'],docs:['Retrospectiva']},
  atendimento:{nome:'Atendimento',ic:'🎧',desc:'Chamados e melhorias, com os status de Chamados',st:'chamados',listas:['Chamados','Melhorias']}
};
function esMenuModelosPasta(ev){
  ev.stopPropagation();const bt=ev.currentTarget,f=document.getElementById('fes'),atual=f?.modeloPasta?.value||'';
  const aberto=document.getElementById('esPop');esFecharPop();if(aberto?.dataset.de==='mpasta')return;
  esPopEm(bt,'mpasta',`<div class="es-pop-tit">Modelos de pasta</div>${Object.entries(ES_MODELOS_PASTA).map(([k,m])=>`<button type="button" role="menuitemradio" aria-checked="${atual===k}" onclick="esUsarModeloPasta('${k}')"><span class="es-pop-ic" aria-hidden="true">${m.ic}</span><span><b>${esc(m.nome)}${atual===k?' ✓':''}</b><small>${esc(m.desc)}. Cria: ${m.listas.map(l=>'☰ '+esc(l)).join(', ')}${(m.docs||[]).map(d=>', 📄 '+esc(d)).join('')}</small></span></button>`).join('')}${atual?`<hr><button type="button" role="menuitem" onclick="esUsarModeloPasta('')"><span class="es-pop-ic" aria-hidden="true">✕</span><span><b>Sem modelo</b></span></button>`:''}`,'es-pop-largo',true);
}
function esUsarModeloPasta(k){
  const f=document.getElementById('fes');esFecharPop();if(!f)return;const m=ES_MODELOS_PASTA[k];
  f.modeloPasta.value=k;if(m&&!f.nome.value.trim())f.nome.value=m.nome;
  f.stModelo.value=m?m.st:'';esRotuloStForm();
  const info=document.getElementById('esModeloPastaInfo');info.hidden=!m;
  if(m)info.innerHTML=`Modelo <b>${esc(m.nome)}</b>: a pasta já vem com ${m.listas.map(l=>'☰ '+esc(l)).join(', ')}${(m.docs||[]).map(d=>', 📄 '+esc(d)).join('')}.`;
  const b=document.querySelector('.es-usar-modelos');if(b)b.textContent=m?`Modelo: ${m.nome}`:'Usar modelos';
}
// Abre um menu suspenso (#esPop) junto do botão. acima=true abre para cima (botões no rodapé).
function esPopEm(bt,de,html,cls='',acima=false){
  const pop=document.createElement('div');pop.id='esPop';pop.className='es-pop '+cls;pop.dataset.de=de;pop.setAttribute('role','menu');pop.innerHTML=html;
  document.body.appendChild(pop);
  const r=bt.getBoundingClientRect(),w=pop.offsetWidth,h=pop.offsetHeight;
  let left=Math.min(r.left,innerWidth-w-8),top=acima?r.top-h-6:r.bottom+6;
  if(top+h>innerHeight-8)top=Math.max(8,r.top-h-6);if(top<8)top=8;
  pop.style.left=Math.max(8,left)+'px';pop.style.top=top+'px';
  pop.querySelector('button')?.focus();
  setTimeout(()=>document.addEventListener('click',function fora(e){if(!pop.contains(e.target)){esFecharPop();document.removeEventListener('click',fora)}}));
}
async function esGravar(){
  const f=document.getElementById('fes');if(!f.reportValidity())return;
  const fd=new FormData(f),tipo=fd.get('tipo'),id=fd.get('id');
  const item={...(id?{id}:{}),tipo,nome:fd.get('nome').trim(),descricao:fd.get('descricao')||''};
  if(tipo==='espaco'){item.cor=fd.get('cor')||ES_CORES[0];item.privado=f.privado.checked;item.membros=item.privado?fd.getAll('membros'):[];item.permissao=fd.get('permissao')||'editar'}
  else{const pai=ES(fd.get('pai'));if(!pai)return toast('Escolha a localização');item.pai=pai.id;item.espacoId=pai.espacoId;
    if(tipo!=='doc'){item.privado=!!f.privado?.checked;item.membros=item.privado?fd.getAll('membros'):[]}
    if(tipo==='pasta')item.cor=fd.get('cor')||'';
    if(!id&&fd.get('stModelo')){const st=esModeloSt(fd.get('stModelo'));if(st)item.status=st}}
  if(tipo==='espaco'&&!id)return esFluxoNovo(item);
  const modelo=!id&&tipo==='pasta'?ES_MODELOS_PASTA[fd.get('modeloPasta')]:null;
  const r=await esEnviar('salvar',{item});
  if(!r)return;
  fecharModal();
  if(modelo){
    // Modelo de pasta: cria as listas e os documentos que vêm com ele, dentro da pasta nova.
    for(const nome of modelo.listas)await esEnviar('salvar',{item:{tipo:'lista',nome,descricao:'',pai:r.id,espacoId:item.espacoId}});
    for(const nome of modelo.docs||[])await esEnviar('salvar',{item:{tipo:'doc',nome,pai:r.id,espacoId:item.espacoId}});
    esAbertos().add(r.id);
  }
  if(!id){toast(`${ES_TIPO[tipo][0]} criad${tipo==='pasta'||tipo==='lista'?'a':'o'}.`);esAbrir(r.id)}
  else toast('Alterações salvas.');
}
async function esExcluir(id){
  const x=ES(id);if(!x)return;
  const dentro=x.tipo==='doc'?0:ESI().filter(y=>y.id!==x.id&&esCaminho(y).some(c=>c.id===x.id)).length;
  const msg=`Mover ${x.tipo==='pasta'||x.tipo==='lista'?'a':'o'} ${ES_TIPO[x.tipo][1]} "${x.nome}" para a lixeira?`+
    (dentro?`\n\nO que está dentro vai junto (${dentro} item(ns)).`:'')+'\n\nDá para restaurar em até 30 dias, pela Lixeira no fim do menu de Espaços.';
  if(!confirm(msg))return;
  const sel=ES(state.esSel),caiu=sel&&esCaminho(sel).some(c=>c.id===x.id);
  const pai=x.tipo==='espaco'?null:x.pai;
  const r=await esEnviar('excluir',{id});
  if(!r)return;
  fecharModal();
  if(caiu){state.esDoc=null;state.esSel=pai&&ES(pai)?pai:null;render()}
  toast(`${ES_TIPO[x.tipo][0]} movid${x.tipo==='pasta'||x.tipo==='lista'?'a':'o'} para a lixeira.`);
}
// "+" de um espaço, pasta ou lista: menu suspenso "Criar", como no ClickUp.
function esMenuCriar(id,ev){
  ev?.stopPropagation();const x=ES(id);if(!x)return;
  const bt=ev?.currentTarget,aberto=document.getElementById('esPop');
  esFecharPop();if(aberto&&aberto.dataset.de===id)return;
  const op=(t,i,d)=>`<button type="button" role="menuitem" onclick="esNovo('${t}','${x.id}')"><span class="es-pop-ic" aria-hidden="true">${i}</span><span><b>${ES_TIPO[t][0]}</b>${d?`<small>${d}</small>`:''}</span></button>`;
  const pop=document.createElement('div');pop.id='esPop';pop.className='es-pop';pop.dataset.de=id;pop.setAttribute('role','menu');
  pop.classList.add('es-pop-criar');
  pop.innerHTML=`<div class="es-pop-tit">Criar em ${esc(x.nome)}</div>${x.tipo!=='lista'?op('lista','☰','Acompanhe ações, projetos, pessoas e muito mais'):''}${x.tipo==='espaco'?op('pasta','📁','Agrupe listas, documentos e muito mais'):''}${x.tipo!=='lista'?'<hr>':''}${op('doc','📄','Procedimentos, atas, guias e combinados')}${x.tipo==='espaco'?`<hr><button type="button" role="menuitem" onclick="esNovoComModelo('${x.id}')"><span class="es-pop-ic" aria-hidden="true">✨</span><span><b>Modelos</b><small>Pasta pronta, com listas, documentos e status</small></span></button>`:''}`;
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
    <button type="button" class="es-nome" onclick="esAbrir('${x.id}')" ${sel?'aria-current="true"':''} title="${esc(x.nome)}">${x.tipo==='lista'?`<span class="es-ic es-ponto" style="--c:${esc(ES(x.espacoId)?.cor||'')}" aria-hidden="true"></span>`:esIcone(x)}<span class="es-txt">${esc(x.nome)}</span>${esCadeado(x)}${cnt?`<span class="es-cnt" title="Ações em aberto">${cnt}</span>`:''}</button>
    <span class="es-bts"><button type="button" title="Mais opções" aria-label="Mais opções de ${esc(x.nome)}" onclick="esMenuItem('${x.id}',event)">⋯</button>${criar?`<button type="button" title="Criar aqui" aria-label="Criar em ${esc(x.nome)}" onclick="esMenuCriar('${x.id}',event)">+</button>`:''}</span>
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
  const ic=x.tipo==='espaco'?esAvatar(x):x.tipo==='pasta'?(x.cor?esPastaIc(x,'es-lat-ic'):`<span class="es-lat-ic" aria-hidden="true">${aberto&&filhos.length?'📂':'📁'}</span>`):x.tipo==='lista'?`<span class="es-ponto" style="--c:${esc(ES(x.espacoId)?.cor||'')}" aria-hidden="true"></span>`:'<span class="es-lat-ic" aria-hidden="true">📄</span>';
  return `<div class="es-lat-no t-${x.tipo}${sel?' on':''}${x.arquivado?' arq':''}"${x.tipo==='espaco'?` draggable="true" data-esp="${x.id}"`:''}>
    ${filhos.length?`<button type="button" class="es-lat-seta${aberto?' aberta':''}" aria-label="${aberto?'Recolher':'Expandir'} ${esc(x.nome)}" aria-expanded="${aberto}" onclick="esAlternar('${x.id}',event)">▸</button>`:'<span class="es-lat-seta vazia"></span>'}
    <button type="button" class="es-lat-nome" onclick="esAbrir('${x.id}')" ${sel?'aria-current="page"':''} title="${esc(x.nome)}">${ic}<span class="es-txt">${esc(x.nome)}</span>${esCadeado(x)}${x.arquivado?'<span class="es-cad" title="Arquivado" aria-label="arquivado">📦</span>':''}${cnt?`<span class="es-lat-cnt" title="Ações em aberto">${cnt}</span>`:''}</button>
    <span class="es-lat-bts"><button type="button" title="Mais opções" aria-label="Mais opções de ${esc(x.nome)}" onclick="event.stopPropagation();esMenuItem('${x.id}',event)">⋯</button>${criar?`<button type="button" title="Criar aqui" aria-label="Criar em ${esc(x.nome)}" onclick="esMenuCriar('${x.id}',event)">+</button>`:''}</span>
  </div>${filhos.length&&aberto?`<div class="es-lat-filhos">${filhos.map(esNoLateral).join('')}</div>`:''}`;
}
function esFavLateral(id){
  const x=ES(id),sel=state.view==='espacos'&&state.esSel===id;
  const ic=x.tipo==='espaco'?esAvatar(x):x.tipo==='pasta'?esPastaIc(x,'es-lat-ic'):x.tipo==='lista'?`<span class="es-ponto" style="--c:${esc(ES(x.espacoId)?.cor||'')}" aria-hidden="true"></span>`:'<span class="es-lat-ic" aria-hidden="true">📄</span>';
  return `<div class="es-lat-no t-fav${sel?' on':''}"><span class="es-lat-seta vazia"></span><button type="button" class="es-lat-nome" onclick="esAbrir('${id}')" title="${esc(esNomeLista(id)||x.nome)}">${ic}<span class="es-txt">${esc(x.nome)}</span></button><span class="es-lat-bts"><button type="button" title="Tirar dos favoritos" aria-label="Tirar ${esc(x.nome)} dos favoritos" onclick="event.stopPropagation();esFavoritar('${id}',false)">★</button></span></div>`;
}
function esMenuLateral(){
  const lista=esEspacos(),todos=state.view==='espacos'&&!state.esSel,favs=esFavs();
  const ocultos=ESI().filter(x=>x.tipo==='espaco'&&esOcultos().has(x.id)).length;
  return `${favs.length?`<div class="sep es-lat-sep"><span class="es-lat-titulo">Favoritos</span></div><div class="es-lat" role="group" aria-label="Favoritos">${favs.map(esFavLateral).join('')}</div>`:''}
    <div class="sep es-lat-sep"><button type="button" class="es-lat-titulo${todos?' on':''}" onclick="esAbrir(null)" title="Ver todos os espaços" ${todos?'aria-current="page"':''}>Espaços</button><span class="es-lat-sep-bts"><button type="button" class="es-lat-mais" title="Opções dos espaços" aria-label="Opções dos espaços" onclick="esMenuSecao(event)">⋯</button>${esPodeCriarEspaco()?`<button type="button" class="es-lat-mais" title="Novo espaço" aria-label="Novo espaço" onclick="esNovo('espaco')">+</button>`:''}</span></div>
    <div class="es-lat" role="group" aria-label="Espaços"><div class="es-lat-no t-todos${todos?' on':''}"><span class="es-lat-seta vazia"></span><button type="button" class="es-lat-nome" onclick="esAbrir(null)" ${todos?'aria-current="page"':''}><span class="es-av todos-lat" aria-hidden="true">✱</span><span class="es-txt">Todos os espaços</span></button></div>
    ${lista.map(esNoLateral).join('')}
    ${esPodeCriarEspaco()?`<button type="button" class="es-lat-novo" onclick="esNovo('espaco')"><span aria-hidden="true">+</span> Novo espaço</button>`:''}
    ${ocultos&&!state.esMostrarOcultos?`<button type="button" class="es-lat-novo" onclick="state.esMostrarOcultos=true;render()"><span aria-hidden="true">👁</span> ${ocultos} espaço(s) oculto(s)</button>`:''}
    <button type="button" class="es-lat-novo${state.view==='espacos'&&state.esSel==='lixeira'?' on':''}" onclick="esAbrirLixeira()"><span aria-hidden="true">🗑</span> Lixeira${esNaLixeira().length?` <span class="es-lat-cnt">${esNaLixeira().length}</span>`:''}</button></div>`;
}
// Arrastar os espaços no menu muda a ordem (só para você, neste navegador).
function esLigarLateral(){
  let de=null;
  document.querySelectorAll('.es-lat-no[data-esp]').forEach(el=>{
    el.addEventListener('dragstart',e=>{de=el.dataset.esp;el.classList.add('arrastando');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',de)}catch{}});
    el.addEventListener('dragend',()=>{el.classList.remove('arrastando');document.querySelectorAll('.es-lat-no.alvo').forEach(x=>x.classList.remove('alvo'))});
    el.addEventListener('dragover',e=>{if(!de||de===el.dataset.esp)return;e.preventDefault();el.classList.add('alvo')});
    el.addEventListener('dragleave',()=>el.classList.remove('alvo'));
    el.addEventListener('drop',e=>{e.preventDefault();el.classList.remove('alvo');const para=el.dataset.esp;if(!de||de===para)return;
      const ordem=esOrdemEspacos(ESI().filter(x=>x.tipo==='espaco')).map(x=>x.id);ordem.splice(ordem.indexOf(de),1);ordem.splice(ordem.indexOf(para),0,de);
      esGuardarPref('OrdemEsp',ordem);de=null;render();toast('Ordem dos espaços salva (só para você).')});
  });
}
function esMenuSecao(ev){
  ev.stopPropagation();
  esPop('secao',ev.currentTarget,`<div class="es-pop-tit">Espaços</div>${esPodeCriarEspaco()?esOpPop("esFecharPop();esNovo('espaco')",'+','Criar espaço'):''}${esOpPop("esFecharPop();esAbrir(null)",'▦','Gerenciar espaços','Busca, ordem, ocultar e mostrar')}<hr>
    ${esOpPop("esFecharPop();state.esMostrarOcultos=!state.esMostrarOcultos;render()",'👁',state.esMostrarOcultos?'Esconder os ocultos':'Mostrar todos os espaços','Inclui os que você ocultou do menu',state.esMostrarOcultos)}
    ${esOpPop("esFecharPop();state.esMostrarArq=!state.esMostrarArq;render()",'📦',state.esMostrarArq?'Esconder arquivados':'Mostrar arquivados','Espaços, pastas, listas e documentos arquivados',state.esMostrarArq)}
    ${esOpPop("esFecharPop();esGuardarPref('OrdemEsp',[]);render()",'↺','Ordem alfabética','Desfaz a ordem que você arrastou')}<hr>
    ${esOpPop("esFecharPop();esAbrirLixeira()",'🗑','Lixeira','Recupere o que foi excluído há até 30 dias')}`,270);
}

/* ----- Menu ⋯ de um espaço, pasta, lista ou documento (como no ClickUp) ----- */
function esMenuItem(id,ev){
  ev?.stopPropagation();const x=ES(id);if(!x)return;
  const fav=esFavs().includes(id),oculto=esOcultos().has(id),arq=Boolean(x.arquivado);
  const dup=x.tipo!=='doc'&&(x.tipo==='espaco'?esPodeCriarEspaco():esEscreveEm(x));
  esPop('item'+id,ev?.currentTarget,`<div class="es-pop-tit">${esc(x.nome)}</div>
    ${esOpPop(`esFecharPop();esFavoritar('${id}',${!fav})`,fav?'★':'☆',fav?'Tirar dos favoritos':'Adicionar aos favoritos')}
    ${esOpPop(`esFecharPop();esEditar('${id}')`,x.gerir?'✎':'ℹ',x.gerir?'Renomear e configurações':'Detalhes')}
    ${x.tipo==='lista'?esOpPop(`esFecharPop();esCompartilhar('${id}')`,'↗','Compartilhar','Copiar o link'):''}
    ${x.tipo==='espaco'?esOpPop(`esFecharPop();esOcultar('${id}',${!oculto})`,oculto?'👁':'🙈',oculto?'Mostrar no menu':'Ocultar do menu','Só para você'):''}
    ${dup?esOpPop(`esFecharPop();esDuplicar('${id}')`,'⧉','Duplicar',x.tipo==='lista'?'Com ou sem as ações':'Com tudo o que há dentro'):''}
    ${x.gerir?`<hr>${esOpPop(`esFecharPop();esArquivar('${id}',${!arq})`,'📦',arq?'Desarquivar':'Arquivar',arq?'Volta para o menu':'Some do menu, sem apagar nada')}${esOpPop(`esFecharPop();esExcluir('${id}')`,'🗑','Mover para a lixeira','Dá para restaurar em até 30 dias')}`:''}`,260);
}
function esFavoritar(id,on){const l=esPref('Favs',[]).filter(f=>f!==id);if(on)l.unshift(id);esGuardarPref('Favs',l.slice(0,30));render();toast(on?'Adicionado aos favoritos.':'Removido dos favoritos.')}
function esOcultar(id,on){const s=esOcultos();on?s.add(id):s.delete(id);esGuardarPref('Ocultos',[...s]);render();toast(on?'Espaço oculto do menu (só para você). Para ver de novo: ⋯ ao lado de Espaços › Mostrar todos.':'O espaço voltou para o menu.')}
async function esArquivar(id,on){
  const x=ES(id);if(!x)return;
  if(on&&!confirm(`Arquivar ${x.tipo==='pasta'||x.tipo==='lista'?'a':'o'} ${ES_TIPO[x.tipo][1]} "${x.nome}"?\n\nSome do menu e das visões gerais, mas nada é apagado. As ações continuam em Planos de Ação. Para ver: ⋯ ao lado de Espaços › Mostrar arquivados.`))return;
  const r=await esEnviar('arquivar',{id,arquivar:on});if(!r)return;
  if(on&&state.esSel&&!esMostraArq()){const sel=ES(state.esSel);if(sel&&esArquivado(sel)){state.esSel=x.tipo==='espaco'?null:x.pai;state.esDoc=null}}
  render();toast(on?'Arquivado. Mostrar arquivados: ⋯ ao lado de Espaços.':'Desarquivado.');
}

/* ----- Duplicar ----- */
function esDuplicar(id){
  const x=ES(id);if(!x)return;
  const listas=esListasDe(x),acoes=listas.reduce((n,l)=>n+esAcoesLista(l.id).length,0),docs=x.tipo==='doc'?0:ESI().filter(y=>y.tipo==='doc'&&esCaminho(y).some(c=>c.id===x.id)).length;
  const podeAcoes=isMgr()&&acoes>0;
  abrirModal(`Duplicar ${ES_TIPO[x.tipo][1]}`,`<form id="fdup" class="grid es-form" onsubmit="event.preventDefault();esConfirmarDuplicar('${id}')">
    <label class="f full"><span class="es-rot">Nome da cópia</span><input name="nome" maxlength="120" required value="${esc(('Cópia de '+x.nome).slice(0,120))}"></label>
    <div class="full small muted">Vai junto: ${x.tipo==='lista'?'a lista':`${esFilhosTudo(x,'pasta')} pasta(s), ${listas.length} lista(s)`}${docs?`, ${docs} documento(s)`:''}, os status, as visualizações e a privacidade. A cópia fica no mesmo lugar.</div>
    ${podeAcoes?esToggle('acoes',true,`Copiar as ações (${acoes})`,'Com responsável, prazo, status, etiquetas e subações. Comentários, anexos e histórico não vão.',''):''}
    ${docs?esToggle('docs',true,'Copiar o texto dos documentos','Desligado, os documentos vão vazios, só com o nome.',''):''}
  </form>`,`<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn es-escuro" onclick="esConfirmarDuplicar('${id}')">Duplicar</button>`);
  document.getElementById('modal').classList.add('es-modal');
  const n=document.querySelector('#fdup [name=nome]');n?.focus();n?.select();
}
const esFilhosTudo=(x,tipo)=>ESI().filter(y=>y.tipo===tipo&&y.id!==x.id&&esCaminho(y).some(c=>c.id===x.id)).length;
async function esConfirmarDuplicar(id){
  const f=document.getElementById('fdup');if(!f.reportValidity())return;
  const x=ES(id),copiarAcoes=Boolean(f.acoes?.checked);
  const r=await esEnviar('duplicar',{id,opcoes:{nome:f.nome.value.trim(),docs:f.docs?f.docs.checked:true}});
  if(!r)return;
  fecharModal();
  let n=0;
  if(copiarAcoes&&r.mapa){
    // Copia as ações das listas para as listas novas (sem comentários, anexos e histórico).
    const novas=db.acoes.filter(a=>r.mapa[a.listaId]).map(a=>{n++;
      const c=novaAcao({oque:a.oque,porque:a.porque,onde:a.onde,quando:a.quando,quem:a.quem,como:a.como,quanto:a.quanto,prioridade:a.prioridade,
        status:a.status,pct:a.pct,origem:'Avulsa',listaId:r.mapa[a.listaId]});
      if(a.etapa)c.etapa=a.etapa;if(a.etiquetas?.length)c.etiquetas=[...a.etiquetas];
      if(CK(a).length)c.checklist=CK(a).map(i=>({...i,id:uid('ck')}));
      hist(c,`Copiada de "${a.oque}" ao duplicar ${ES_TIPO[x.tipo][1]}`);return c});
    db.acoes.push(...novas);
    if(novas.length&&!await save()){toast('A estrutura foi duplicada, mas as ações não foram copiadas.');}
  }
  esAbrir(r.id);toast(`${ES_TIPO[x.tipo][0]} duplicad${x.tipo==='espaco'?'o':'a'}${n?` com ${n} ação(ões)`:''}.`);
}

/* ----- Lixeira (30 dias) ----- */
const ES_PRAZO_LIXEIRA=30*86400000;
const esNaLixeira=()=>ESI_TUDO().filter(x=>x.excluido&&!(x.tipo!=='espaco'&&ESI_TUDO().some(y=>y.excluido&&y.id!==x.id&&esCaminhoTudo(x).some(c=>c.id===y.id)))).sort((a,b)=>b.excluido.em-a.excluido.em);
function esCaminhoTudo(x){const out=[];let cur=x,n=0;while(cur&&n<12){out.unshift(cur);cur=cur.tipo==='espaco'?null:ESI_TUDO().find(y=>y.id===cur.pai)||ESI_TUDO().find(y=>y.id===cur.espacoId);n++}return out}
function esAbrirLixeira(){if(!esPodeSair())return;state.esSel='lixeira';state.esDoc=null;if(state.view!=='espacos')go('espacos');else{alternarMenu(false,false);render();window.scrollTo(0,0)}}
function esLixeira(){
  const itens=esNaLixeira(),agora=Date.now();
  const linha=x=>{const c=esCaminhoTudo(x).slice(0,-1),dias=Math.max(0,Math.ceil((x.excluido.em+ES_PRAZO_LIXEIRA-agora)/86400000));
    const dentro=x.tipo==='doc'?0:ESI_TUDO().filter(y=>y.id!==x.id&&esCaminhoTudo(y).some(z=>z.id===x.id)).length;
    return `<tr><td><span aria-hidden="true">${x.tipo==='espaco'?esAvatar(x):ES_ICONE_LOCAL[x.tipo]}</span> <b>${esc(x.nome)}</b>${dentro?` <span class="small muted">+ ${dentro} item(ns) dentro</span>`:''}</td>
      <td class="small">${c.length?esc(c.map(y=>y.nome).join(' › ')):'—'}</td><td class="small">${esc(NC(x.excluido.por))}<div class="muted">${esData(x.excluido.em)}</div></td>
      <td class="small ${dias<=3?'pill-late':'muted'}">${dias} dia(s)</td>
      <td style="white-space:nowrap;text-align:right">${x.restaurar?`<button class="btn sm" onclick="esRestaurar('${x.id}')">↺ Restaurar</button>`:''} ${x.gerir?`<button class="btn sm danger" onclick="esExcluirSempre('${x.id}')">Excluir para sempre</button>`:''}</td></tr>`};
  return `<div class="head"><div class="grow"><h1>🗑 Lixeira</h1><div class="muted">Espaços, pastas, listas e documentos excluídos. Ficam aqui por 30 dias e depois saem de vez.</div></div><button class="btn" onclick="esAbrir(null)">← Todos os espaços</button></div>
    ${itens.length?`<div class="card tbl"><table data-cards><thead><tr><th>Item</th><th>Onde estava</th><th>Excluído por</th><th>Sai em</th><th></th></tr></thead><tbody>${itens.map(linha).join('')}</tbody></table></div>`:'<div class="card empty">A lixeira está vazia.</div>'}
    <div class="small muted" style="margin-top:10px">Restaurar traz o item de volta com tudo o que havia dentro. As ações das listas nunca vão para a lixeira: continuam em Planos de Ação e voltam a aparecer na lista ao restaurar. Restauram: quem excluiu, quem criou o item, o dono do espaço e os administradores.</div>`;
}
async function esRestaurar(id){const r=await esEnviar('restaurar',{id});if(!r)return;render();toast('Restaurado.')}
async function esExcluirSempre(id){
  const x=ESI_TUDO().find(y=>y.id===id);if(!x)return;
  if(!confirm(`Excluir para sempre "${x.nome}"?\n\nNão dá para desfazer.${x.tipo==='doc'?' O texto do documento será apagado.':' Tudo o que está dentro também sai. As ações das listas continuam em Planos de Ação.'}`))return;
  const r=await esEnviar('excluir-definitivo',{id});if(!r)return;render();toast('Excluído para sempre.');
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
  const oculto=esOcultos().has(e.id),fav=esFavs().includes(e.id);
  return `<div class="card es-cartao${oculto?' oculto':''}${e.arquivado?' arq':''}" role="link" tabindex="0" onclick="esAbrir('${e.id}')" onkeydown="if(event.key==='Enter')esAbrir('${e.id}')">
    <div class="es-cartao-topo">${esAvatar(e,'medio')}<div class="grow"><b>${esc(e.nome)}</b>${e.privado?' <span class="small muted">🔒 Privado</span>':''}${e.arquivado?' <span class="small muted">📦 Arquivado</span>':''}<div class="small muted">${pastas} pasta(s) · ${ls.length} lista(s) · ${docs} documento(s)</div></div>
      <span class="es-cartao-bts"><button type="button" class="${fav?'on':''}" onclick="event.stopPropagation();esFavoritar('${e.id}',${!fav})" title="${fav?'Tirar dos favoritos':'Adicionar aos favoritos'}" aria-label="${fav?'Tirar dos favoritos':'Adicionar aos favoritos'}">${fav?'★':'☆'}</button><button type="button" onclick="event.stopPropagation();esOcultar('${e.id}',${!oculto})" title="${oculto?'Mostrar no menu':'Ocultar do menu (só para você)'}">${oculto?'Mostrar':'Ocultar'}</button><button type="button" onclick="event.stopPropagation();esMenuItem('${e.id}',event)" title="Mais opções" aria-label="Mais opções">⋯</button></span></div>
    ${e.descricao?`<div class="small es-desc">${esc(e.descricao)}</div>`:''}
    <div class="es-cartao-pe">${r.total?`<div class="es-prog">${bar(r.pct)}<span class="small">${r.total-r.abertas}/${r.total}</span></div><span class="small muted">${r.abertas} em aberto${r.atrasadas?` · <span class="pill-late">${r.atrasadas} atrasada(s)</span>`:''}</span>`:'<span class="small muted">Nenhuma ação nas listas</span>'}</div>
  </div>`;
}
const esResumo=d=>{const r=(d.resumo||'').trim();return r.toLowerCase().startsWith(d.nome.toLowerCase())?r.slice(d.nome.length).trim():r};
function esBotao(tipo,pai,texto,cls='btn sm'){return esEscreveEm(ES(pai))?`<button class="${cls}" onclick="esNovo('${tipo}','${pai}')">${texto}</button>`:''}

// Página "Todos os espaços" (como a página inicial de Espaços do ClickUp): busca, ordem, ocultar e mostrar.
function esInicio(){
  const q=(state.esBuscaEsp||'').trim().toLowerCase(),ord=state.esOrdEsp||'sua';
  let lista=esEspacos(true).filter(e=>!q||e.nome.toLowerCase().includes(q)||(e.descricao||'').toLowerCase().includes(q));
  if(ord==='alfa')lista.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
  else if(ord==='criacao')lista.sort((a,b)=>b.criado-a.criado);
  else if(ord==='atualizacao')lista.sort((a,b)=>Math.max(b.atualizado,...ESI().filter(y=>y.espacoId===b.id).map(y=>y.atualizado))-Math.max(a.atualizado,...ESI().filter(y=>y.espacoId===a.id).map(y=>y.atualizado)));
  const oc=esOcultos(),vis=lista.filter(e=>!oc.has(e.id)),ocultos=lista.filter(e=>oc.has(e.id));
  const arqs=esMostraArq()?0:ESI().filter(x=>x.tipo==='espaco'&&x.arquivado).length;
  const lix=esNaLixeira().length;
  return `<div class="head"><div class="grow"><h1>🧩 Todos os espaços</h1><div class="muted">Organize o trabalho de cada área em pastas, listas de ações e documentos</div></div><button class="btn" onclick="esAbrirLixeira()">🗑 Lixeira${lix?` (${lix})`:''}</button>${esPodeCriarEspaco()?`<button class="btn es-escuro" onclick="esNovo('espaco')">+ Novo espaço</button>`:''}</div>
    <div class="es-inicio-barra"><input type="search" placeholder="🔍 Buscar espaço…" value="${esc(state.esBuscaEsp||'')}" oninput="state.esBuscaEsp=this.value;agendarFiltro(this)" aria-label="Buscar espaço">
      <label class="small">Ordenar <select onchange="state.esOrdEsp=this.value;render()" aria-label="Ordenar espaços">${[['sua','Sua ordem (menu)'],['alfa','Alfabética'],['criacao','Data de criação'],['atualizacao','Atualização recente']].map(([k,t])=>`<option value="${k}" ${ord===k?'selected':''}>${t}</option>`).join('')}</select></label>
      <label class="small es-inicio-arq"><input type="checkbox" ${esMostraArq()?'checked':''} onchange="state.esMostrarArq=this.checked;render()"> Mostrar arquivados${arqs?` (${arqs})`:''}</label></div>
    ${vis.length?`<div class="es-grade">${vis.map(esCartaoEspaco).join('')}</div>`:`<div class="card empty">${q?'Nenhum espaço com essa busca.':esPodeCriarEspaco()?'Nenhum espaço criado ainda.<br><button class="btn pri" style="margin-top:12px" onclick="esNovo(\'espaco\')">+ Criar o primeiro espaço</button>':'Nenhum espaço disponível para você. Os espaços são criados por gestores e administradores.'}</div>`}
    ${ocultos.length?`<h3 class="es-inicio-sec">Ocultos do menu <span class="small muted">(só para você)</span></h3><div class="es-grade">${ocultos.map(esCartaoEspaco).join('')}</div>`:''}
    <div class="small muted" style="margin-top:14px">Como funciona: <b>Espaço</b> (uma área ou equipe) › <b>Pasta</b> (agrupa) › <b>Lista</b> (ações com responsável, prazo e status) e <b>Documentos</b> em qualquer nível. Arraste os espaços no menu lateral para mudar a ordem. As ações das listas também aparecem em Planos de Ação e Minhas ações.</div>`;
}
// Cabeçalho: trilha "Espaço / Pasta / Lista", título, abas (Visão geral, Lista, Quadro) e botões.
function esCabecalho(x,abas,botoes){
  const e=ES(x.espacoId);
  const criar=esEscreveEm(x)&&x.tipo!=='doc';
  return `<div class="es-topo">${esTrilha(x)}
    <div class="es-titulo-linha"><h1>${x.tipo==='espaco'?esAvatar(x,'medio'):x.tipo==='pasta'?esPastaIc(x,'es-ic grande'):x.tipo==='lista'?`<span class="es-ic es-ponto grande" style="--c:${esc(e?.cor||'')}" aria-hidden="true"></span>`:'<span aria-hidden="true">📄</span>'} ${esc(x.nome)}${x.privado?' <span class="badge b-gray">🔒 Privado</span>':''}</h1>
      <div class="es-titulo-bts"><button class="btn es-estrela${esFavs().includes(x.id)?' on':''}" onclick="esFavoritar('${x.id}',${!esFavs().includes(x.id)})" title="${esFavs().includes(x.id)?'Tirar dos favoritos':'Adicionar aos favoritos'}" aria-label="${esFavs().includes(x.id)?'Tirar dos favoritos':'Adicionar aos favoritos'}">${esFavs().includes(x.id)?'★':'☆'}</button>${botoes||''}${x.tipo==='espaco'||x.tipo==='pasta'?`<button class="btn" onclick="esEditarStatus('${x.id}')" title="Status das ações ${x.tipo==='pasta'?'desta pasta':'deste espaço'}">◎ Status</button>`:''}${criar?`<button class="btn es-escuro" onclick="esMenuCriar('${x.id}',event)">+ Criar</button>`:''}<button class="btn" onclick="esEditar('${x.id}')" title="${x.gerir?'Editar':'Detalhes'}" aria-label="${x.gerir?'Editar':'Detalhes'}">${x.gerir?'⚙️':'ℹ️'}</button><button class="btn" onclick="esMenuItem('${x.id}',event)" title="Mais opções" aria-label="Mais opções">⋯</button></div></div>
    ${x.descricao?`<div class="muted es-desc">${esc(x.descricao)}</div>`:''}
    ${esArquivado(x)?(()=>{const a=esArquivado(x);return `<div class="es-arq-faixa">📦 ${a===x?'Arquivad'+(x.tipo==='espaco'||x.tipo==='doc'?'o':'a'):`Dentro de "${esc(a.nome)}", que está arquivad${a.tipo==='espaco'?'o':'a'}`} em ${esData(a.arquivado.em)} · por ${esc(NC(a.arquivado.por))}${a.gerir?` <button type="button" class="btn sm" onclick="esArquivar('${a.id}',false)">Desarquivar</button>`:''}</div>`})():''}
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
  return `${esCabecalho(x,esAbasConteiner(x,'geral'))}${membros}
    <div class="es-cartoes">${esOrdemCartoes(x.tipo).map(k=>esCartao(x,k)).join('')}</div>
    <div class="small muted es-dica-cartoes">Dica: arraste os cartões pela alça ⠿ para reorganizar a visão geral.</div>`;
}
// 1.33.0: no espaço e na pasta, além da Visão geral, as visualizações com todas as ações das listas de dentro.
function esAbasConteiner(x,modo){return esAba('geral','▦','Visão geral',modo,`state.esModo='geral';render()`)+esVisoesDe(x).map(k=>esAba(k,ES_VISOES_TODAS[k][0],ES_VISOES_TODAS[k][1],modo,`state.esModo='${k}';render()`)).join('')}
const esVerConteiner=x=>esVisoesDe(x).includes(state.esModo)?esVerLista(x):esVisaoGeral(x);
const esVerEspaco=esVerConteiner,esVerPasta=esVerConteiner;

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

/* ----- Status personalizados (1.30.0; 1.31.0 com Concluídos, paleta e modelos, como o "Editar status" do ClickUp) -----
   A lista usa os próprios status ou herda da pasta / do espaço. Sem nenhum, valem os status do painel.
   Ativos: o primeiro equivale a "Não iniciada", os demais a "Em andamento". Concluídos e Fechados equivalem a
   "Concluída" (os grupos Concluídos ficam abertos na lista; os Fechados, recolhidos).
   A ação guarda o id do status em `etapa`; se ele não existir mais, vale o equivalente do status do painel. */
const ES_COR_ST={escuro:'#5f6470',gray:'#87909e',purple:'#7c3aed',indigo:'#4c5fd5',blue:'#2f80ed',green:'#0f9d58',
  yellow:'#f2b82c',orange:'#f2711c',red:'#e5484d',pink:'#e8437a',magenta:'#b84fc4',brown:'#a1786a',teal:'#0e9f9a',amber:'#c98a00'};
// Cor de um status: nome da paleta ou hexadecimal escolhido em "Adicionar cor".
const esHexSt=c=>ES_COR_ST[c]||(/^#[0-9a-f]{6}$/i.test(c||'')?c:ES_COR_ST.gray);
function esClaroSt(c){if(c==='gray'||c==='yellow')return true;const h=ES_COR_ST[c]?null:esHexSt(c);if(!h)return false;const n=parseInt(h.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255;return (0.299*r+0.587*g+0.114*b)/255>0.68}
const ES_CORES_ST=['escuro','gray','purple','indigo','blue','green','yellow','orange','red','pink','magenta','brown'];
const ES_ST_PAINEL={ativos:[{id:'nao-iniciada',nome:'Não iniciada',cor:'gray'},{id:'em-andamento',nome:'Em andamento',cor:'blue'}],fechados:[{id:'concluida',nome:'Concluída',cor:'green'}]};
const ES_MODELOS_ST={
  painel:['Padrão do painel',ES_ST_PAINEL],
  simples:['Simples',{ativos:[['A fazer','gray'],['Fazendo','blue']],fechados:[['Feito','green']]}],
  kanban:['Kanban',{ativos:[['Backlog','gray'],['A fazer','yellow'],['Em andamento','blue'],['Em revisão','purple']],feitos:[['Pronto','green']],fechados:[['Encerrado','escuro']]}],
  revisao:['Com revisão',{ativos:[['A fazer','gray'],['Em andamento','blue'],['Em revisão','purple']],fechados:[['Concluído','green']]}],
  scrum:['Scrum',{ativos:[['Backlog','gray'],['Sprint','yellow'],['Em andamento','blue'],['Em teste','magenta']],feitos:[['Pronto','green']],fechados:[['Entregue','escuro']]}],
  aprovacao:['Aprovação',{ativos:[['Pendente','gray'],['Em análise','orange']],feitos:[['Aprovado','green']],fechados:[['Reprovado','red']]}],
  chamados:['Chamados',{ativos:[['Aberto','gray'],['Em atendimento','blue'],['Aguardando retorno','yellow']],fechados:[['Resolvido','green']]}],
  marketing:['Conteúdo / campanhas',{ativos:[['Ideia','gray'],['Produção','blue'],['Aprovação','purple'],['Agendado','indigo']],fechados:[['Publicado','green']]}],
  projetos:['Projetos',{ativos:[['Pendente','gray'],['Planejamento','yellow'],['Em andamento','blue'],['Em risco','orange'],['Atualização necessária','yellow'],['Em espera','brown']],feitos:[['Concluído','green']],fechados:[['Cancelado','escuro']]}]
};
const esIdSt=()=>'s'+Math.random().toString(36).slice(2,9);
const esChaveModelos=()=>'esModelosSt:'+(ME()?.id||'');
function esModelosMeus(){try{const m=JSON.parse(localStorage.getItem(esChaveModelos())||'{}');return m&&typeof m==='object'?m:{}}catch{return {}}}
function esModeloSt(k){
  const meu=esModelosMeus()[k],m=meu?.cfg||ES_MODELOS_ST[k]?.[1];if(!m)return null;
  const um=s=>Array.isArray(s)?{id:esIdSt(),nome:s[0],cor:s[1]}:{...s,id:esIdSt()};
  return {ativos:m.ativos.map(um),feitos:(m.feitos||[]).map(um),fechados:m.fechados.map(um)};
}
// Item de onde vêm os status (a própria lista, a pasta ou o espaço), ou null quando valem os do painel.
function esFonteSt(x){const c=x?esCaminho(x):[];for(let i=c.length-1;i>=0;i--)if(c[i].status)return c[i];return null}
const esCfgSt=x=>esFonteSt(x)?.status||null;
const esTodosSt=cfg=>[...cfg.ativos.map((s,i)=>({...s,grupo:'ativos',fechado:false,ordem:i,n:cfg.ativos.length})),
  ...(cfg.feitos||[]).map((s,i)=>({...s,grupo:'feitos',fechado:true,ordem:50+i})),
  ...cfg.fechados.map((s,i)=>({...s,grupo:'fechados',fechado:true,ordem:100+i}))];
// Status personalizado da ação (null: cancelada).
function esEtapa(a,cfg){
  if(a.status==='Cancelada')return null;
  const todos=esTodosSt(cfg),fech=a.status==='Concluída';
  return todos.find(s=>s.id===a.etapa&&s.fechado===fech)||(fech?todos.find(s=>s.grupo==='fechados'):todos[a.status==='Em andamento'&&cfg.ativos.length>1?1:0]);
}
// Ícone como no ClickUp: o primeiro ativo é tracejado, os demais vão enchendo; concluídos e fechados com ✓.
function esIcCs(cfg,s){
  const cor=esHexSt(s?.cor);
  if(!s)return `<i class="es-sti cs canc" style="--sc:${cor}" aria-hidden="true"></i>`;
  if(s.fechado)return `<i class="es-sti cs ok" style="--sc:${cor}" aria-hidden="true"></i>`;
  if(!s.ordem)return `<i class="es-sti cs vazio" style="--sc:${cor}" aria-hidden="true"></i>`;
  const p=Math.round(s.ordem/Math.max(2,s.n||2)*100);
  return `<i class="es-sti cs meio" style="--sc:${cor};--p:${Math.min(85,Math.max(25,p))}%" aria-hidden="true"></i>`;
}
const esPillCs=(cfg,s)=>s?`<span class="es-st cs${esClaroSt(s.cor)?' claro':''}" style="--sc:${esHexSt(s.cor)}">${esIcCs(cfg,s)}${esc(s.nome.toUpperCase())}</span>`:esStatusPill('Cancelada');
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
  (pop.querySelector('input[type=search],input[type=text]')||pop.querySelector('button'))?.focus({preventScroll:true});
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
  if(cfg){const atual=esEtapa(a,cfg),todos=esTodosSt(cfg);
    for(const [g,t] of [['ativos','Ativos'],['feitos','Concluídos'],['fechados','Fechados']]){const l=todos.filter(s=>s.grupo===g);if(!l.length)continue;
      html+=`<div class="es-pop-grupo">${t}</div>${l.map(s=>esOpPop(`esMudarStatus('${aid}','${s.id}')`,esIcCs(cfg,s),esc(s.nome),'',atual?.id===s.id)).join('')}`}
    html+='<hr>';
  }else html+=['Não iniciada','Em andamento','Concluída'].map(s=>esOpPop(`esMudarStatus('${aid}','${s}')`,esStIc(s),s,'',a.status===s)).join('')+'<hr>';
  html+=esOpPop(`esMudarStatus('${aid}','Cancelada')`,esStIc('Cancelada'),'Cancelada','',a.status==='Cancelada');
  esPop('st'+aid,ev?.currentTarget,html,230);
}
// Aplica um status da lista na ação (sem salvar).
function esAplicarEtapa(a,cfg,s){
  if(s.fechado){a.status='Concluída';a.pct=100}
  else if(s.ordem===0)a.status=a.pct>0?'Em andamento':'Não iniciada';
  else{a.status='Em andamento';if(a.pct===0)a.pct=10}
  a.etapa=s.id;
}
async function esMudarStatus(aid,sid){
  esFecharPop();const a=AC(aid);if(!a)return;
  const cfg=esCfgSt(ES(a.listaId));
  if(!cfg||sid==='Cancelada'){if(sid==='Cancelada'||!cfg)delete a.etapa;return moverAcao(aid,sid)}
  // Status do painel (visão do espaço com listas de status diferentes): vai para o equivalente da lista.
  if(!esTodosSt(cfg).some(y=>y.id===sid)&&ES_ST[sid]){const eq=sid==='Não iniciada'?cfg.ativos[0]:sid==='Em andamento'?(cfg.ativos[1]||cfg.ativos[0]):(cfg.feitos||[])[0]||cfg.fechados[0];if(eq)sid=eq.id}
  const s=esTodosSt(cfg).find(y=>y.id===sid);if(!s)return;
  const antes=esEtapa(a,cfg);if(antes?.id===s.id&&a.etapa===s.id)return;
  if(s.fechado&&a.status!=='Concluída'&&bloqueioSub(a))return toast(bloqueioSub(a));
  esAplicarEtapa(a,cfg,s);
  hist(a,`Status alterado de "${antes?antes.nome:'Cancelada'}" para "${s.nome}"`);
  if(!await save())return;render();toast('Status atualizado');
}

/* Janela "Editar status" (lista, pasta ou espaço). */
const ES_GRUPOS_ST=[['ativos','Ativos','Status de quem ainda está trabalhando na ação. O primeiro equivale a "Não iniciada"; os demais, a "Em andamento".',1,12],
  ['feitos','Concluídos','Ações terminadas que continuam à vista na lista (o grupo fica aberto). Equivalem a "Concluída".',0,6],
  ['fechados','Fechados','Ações encerradas: o grupo fica recolhido na lista. Equivalem a "Concluída".',1,6]];
function esEditarStatus(id){
  esFecharPop();const x=ES(id);if(!x)return;
  const base=JSON.parse(JSON.stringify(x.status||esCfgSt(x)||ES_ST_PAINEL));base.feitos=base.feitos||[];
  state.esStEd={id,modo:x.status?'proprio':'herdar',cfg:base,modelo:x.status?'personalizado':''};
  esDesenharStatus();
}
function esDesenharStatus(){
  const ed=state.esStEd,x=ES(ed.id);if(!x)return;
  const pode=x.gerir,dis=pode?'':'disabled';
  const pai=x.tipo==='espaco'?null:ES(x.pai),fontePai=pai?esFonteSt(pai):null;
  const herdarRot=x.tipo==='espaco'?'Usar status do painel':pai?.tipo==='pasta'?'Herdar da pasta':'Herdar do espaço';
  const herdado=fontePai?.status||ES_ST_PAINEL;
  const cfg=ed.modo==='herdar'?{feitos:[],...herdado}:ed.cfg;
  const todos=esTodosSt(cfg);
  const edita=ed.modo==='proprio'&&pode;
  const linhaSt=(g,i)=>{const s=cfg[g][i],t=todos.find(y=>y.id===s.id&&y.grupo===g)||s;
    if(!edita)return `<div class="es-st-item">${esIcCs(cfg,t)}<span>${esc(s.nome.toUpperCase())}</span></div>`;
    return `<div class="es-st-item" draggable="true" data-g="${g}" data-i="${i}"><span class="es-arrasta" aria-hidden="true" title="Arraste para reordenar">⠿</span>
      <button type="button" class="es-st-cor" title="Cor" aria-label="Cor de ${esc(s.nome)}" onclick="esPaletaSt('${g}',${i},event)">${esIcCs(cfg,t)}</button>
      <input value="${esc(s.nome)}" maxlength="40" aria-label="Nome do status" oninput="state.esStEd.cfg.${g}[${i}].nome=this.value;state.esStEd.modelo='personalizado'">
      <button type="button" class="es-st-x" title="Mais opções" aria-label="Mais opções de ${esc(s.nome)}" onclick="esMenuItemSt('${g}',${i},event)">⋯</button></div>`};
  const bloco=([g,t,ajuda,min])=>{const l=cfg[g]||[];if(!edita&&!l.length)return '';
    return `<div class="es-st-bloco"><div class="es-st-cab"><span>${t} <span class="es-ajuda" title="${ajuda}">ⓘ</span></span>${edita?`<button type="button" class="es-mais" onclick="esNovoSt('${g}')" title="Adicionar status" aria-label="Adicionar status ${t.toLowerCase()}">+</button>`:''}</div>${l.map((s,i)=>linhaSt(g,i)).join('')}
    ${edita?`<button type="button" class="es-st-add" onclick="esNovoSt('${g}')">+ Adicionar status</button>`:''}</div>`};
  const linkFonte=x.tipo==='espaco'?'':`<a onclick="esEditarStatus('${fontePai?fontePai.id:pai?.tipo==='pasta'?pai.id:x.espacoId}')">gerenciador de status ${(fontePai||pai)?.tipo==='pasta'?'da pasta':'do espaço'}</a>`;
  const aviso=ed.modo==='herdar'?(x.tipo==='espaco'?'O espaço usa os status padrão do painel. Escolha "Usar status personalizados" para criar os seus.':`Abra o ${linkFonte} para alterar esse modelo.`):'';
  const nomeModelo=ed.modelo==='personalizado'?'Personalizado':ed.modelo?(esModelosMeus()[ed.modelo]?.nome||ES_MODELOS_ST[ed.modelo]?.[0]||'Personalizado'):'Selecione um modelo…';
  abrirModal(`Editar status de ${esc(x.nome)}`,`<div class="es-st-ed">
    <div class="es-st-esq">
      <div class="es-rot">Tipo de status <span class="es-ajuda" title="As ações desta ${ES_TIPO[x.tipo][1]} seguem estes status nas listas, no quadro e na janela da ação.">ⓘ</span></div>
      <label class="es-radio"><input type="radio" name="esStModo" ${ed.modo==='herdar'?'checked':''} ${dis} onchange="esModoSt('herdar')"> ${herdarRot}</label>
      <label class="es-radio"><input type="radio" name="esStModo" ${ed.modo==='proprio'?'checked':''} ${dis} onchange="esModoSt('proprio')"> Usar status personalizados</label>
      <div class="es-rot" style="margin-top:18px">Modelo de status</div>
      <button type="button" class="es-sel-bt" ${pode?'':'disabled'} onclick="esMenuModelos(event)" aria-haspopup="listbox"><span>${esc(nomeModelo)}</span><span aria-hidden="true">⌄</span></button>
      ${x.tipo!=='lista'?`<p class="small muted" style="margin-top:14px">As listas ${x.tipo==='pasta'?'desta pasta':'deste espaço'} que estiverem em "Herdar" usam estes status.</p>`:''}
    </div>
    <div class="es-st-dir">${aviso?`<p class="small muted">${aviso}</p>`:''}${ES_GRUPOS_ST.map(bloco).join('')}</div></div>`,
    `<span class="small muted es-st-nota">${pode?'Ações num status removido passam para o equivalente.':'Só quem criou, o dono do espaço ou um administrador altera os status.'}</span>${edita?'<button class="btn" onclick="esSalvarModeloSt()">Salvar como modelo</button>':''}<button class="btn" onclick="fecharModal()">${pode?'Cancelar':'Fechar'}</button>${pode?'<button class="btn es-escuro" onclick="esAplicarStatus()">Aplicar alterações</button>':''}`);
  document.getElementById('modal').classList.add('es-modal','es-modal-st');
  esArrastarSt();
}
function esModoSt(m){const ed=state.esStEd;if(m==='proprio'&&ed.modo==='herdar'){const x=ES(ed.id);ed.cfg=JSON.parse(JSON.stringify(esCfgSt(x.tipo==='espaco'?null:ES(x.pai))||ES_ST_PAINEL));ed.cfg.feitos=ed.cfg.feitos||[]}ed.modo=m;esDesenharStatus()}
function esModeloEscolhido(k){esFecharPop();const m=esModeloSt(k);if(!m)return;const ed=state.esStEd;ed.cfg=m;ed.modelo=k;ed.modo='proprio';esDesenharStatus()}
function esMenuModelos(ev){
  ev?.stopPropagation();const ed=state.esStEd;const meus=esModelosMeus();
  const item=(k,t,meu)=>`<div class="es-pop-mod" data-busca="${esc(t.toLowerCase())}"><button type="button" role="option" class="${ed.modelo===k?'on':''}" onclick="esModeloEscolhido('${k}')"><span class="es-pop-ic" aria-hidden="true">${ed.modelo===k?'✓':''}</span><span><b>${esc(t)}</b></span></button>${meu?`<button type="button" class="es-pop-x" title="Excluir modelo" aria-label="Excluir o modelo ${esc(t)}" onclick="esExcluirModeloSt('${k}',event)">×</button>`:''}</div>`;
  const html=`<input type="search" class="es-pop-busca" placeholder="Pesquisar…" oninput="const q=this.value.toLowerCase();this.parentElement.querySelectorAll('.es-pop-mod').forEach(e=>e.hidden=!e.dataset.busca.includes(q))">
    ${Object.keys(meus).length?`<div class="es-pop-grupo">Meus modelos</div>${Object.entries(meus).map(([k,m])=>item(k,m.nome,true)).join('')}`:''}
    <div class="es-pop-grupo">Modelos do painel</div>${Object.entries(ES_MODELOS_ST).map(([k,[t]])=>item(k,t,false)).join('')}
    <hr>${esOpPop("esSalvarModeloSt()",'+','Novo modelo','Salva os status da direita como um modelo seu')}`;
  esPop('modelos',ev?.currentTarget,html,260);
}
function esSalvarModeloSt(){
  esFecharPop();const ed=state.esStEd;if(!ed||ed.modo!=='proprio')return toast('Escolha "Usar status personalizados" primeiro');
  const nome=(prompt('Nome do modelo de status:','')||'').trim().slice(0,40);if(!nome)return;
  const meus=esModelosMeus(),k='meu-'+Math.random().toString(36).slice(2,8);
  const tira=l=>(l||[]).map(s=>[s.nome.trim(),s.cor]);
  meus[k]={nome,cfg:{ativos:tira(ed.cfg.ativos),feitos:tira(ed.cfg.feitos),fechados:tira(ed.cfg.fechados)}};
  try{localStorage.setItem(esChaveModelos(),JSON.stringify(meus))}catch{}
  ed.modelo=k;esDesenharStatus();toast(`Modelo "${nome}" salvo. Ele aparece em Modelo de status.`);
}
function esExcluirModeloSt(k,ev){ev?.stopPropagation();const meus=esModelosMeus();if(!meus[k]||!confirm(`Excluir o modelo "${meus[k].nome}"?`))return;delete meus[k];try{localStorage.setItem(esChaveModelos(),JSON.stringify(meus))}catch{}esFecharPop();if(state.esStEd?.modelo===k)state.esStEd.modelo='personalizado';esDesenharStatus()}
function esPaletaSt(g,i,ev){
  ev?.stopPropagation();const s=state.esStEd.cfg[g][i];
  esPop('cor'+g+i,ev?.currentTarget,`<div class="es-pop-tit">Cor</div><div class="es-paleta-st">${ES_CORES_ST.map(c=>`<button type="button" class="${s.cor===c?'on':''}" style="--sc:${ES_COR_ST[c]}" aria-label="Cor ${c}" onclick="esCorSt('${g}',${i},'${c}')"></button>`).join('')}</div>${esAddCorHtml(`esCorSt('${g}',${i},this.previousElementSibling.querySelector('input').value)`,s.cor)}`,220);
}
function esCorSt(g,i,c){esFecharPop();const s=state.esStEd.cfg[g][i];s.cor=c;state.esStEd.modelo='personalizado';esDesenharStatus()}
function esMenuItemSt(g,i,ev){
  ev?.stopPropagation();const l=state.esStEd.cfg[g],min=ES_GRUPOS_ST.find(x=>x[0]===g)[3];
  const mover=ES_GRUPOS_ST.filter(x=>x[0]!==g).map(([k,t])=>esOpPop(`esMoverGrupoSt('${g}',${i},'${k}')`,'⇄',`Mover para ${t}`)).join('');
  esPop('it'+g+i,ev?.currentTarget,`${esOpPop(`esFecharPop();document.querySelectorAll('.es-st-item[data-g=&quot;${g}&quot;] input')[${i}]?.select()`,'✎','Renomear')}${esOpPop(`esPaletaSt('${g}',${i},null)`,'◐','Mudar cor')}
    ${i>0?esOpPop(`esMoverSt('${g}',${i},-1)`,'↑','Subir'):''}${i<l.length-1?esOpPop(`esMoverSt('${g}',${i},1)`,'↓','Descer'):''}${mover}<hr>
    ${l.length>min?esOpPop(`esRemoverSt('${g}',${i})`,'🗑','Excluir status'):`<div class="small muted" style="padding:6px 10px">Esta seção precisa de pelo menos ${min} status.</div>`}`,220);
}
function esMoverSt(g,i,d){esFecharPop();const l=state.esStEd.cfg[g],j=i+d;if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];state.esStEd.modelo='personalizado';esDesenharStatus()}
function esMoverGrupoSt(g,i,para){esFecharPop();const c=state.esStEd.cfg,max=ES_GRUPOS_ST.find(x=>x[0]===para)[4],min=ES_GRUPOS_ST.find(x=>x[0]===g)[3];
  if((c[para]||[]).length>=max)return toast('Limite de status atingido');if(c[g].length<=min)return toast('Essa seção precisa de pelo menos '+min+' status');
  const [s]=c[g].splice(i,1);(c[para]||=[]).push(s);state.esStEd.modelo='personalizado';esDesenharStatus()}
function esRemoverSt(g,i){esFecharPop();const l=state.esStEd.cfg[g],min=ES_GRUPOS_ST.find(x=>x[0]===g)[3];if(l.length>min){l.splice(i,1);state.esStEd.modelo='personalizado';esDesenharStatus()}}
function esNovoSt(g){const c=state.esStEd.cfg,l=(c[g]||=[]),max=ES_GRUPOS_ST.find(x=>x[0]===g)[4];if(l.length>=max)return toast('Limite de status atingido');
  l.push({id:esIdSt(),nome:g==='ativos'?'Novo status':g==='feitos'?'Concluído':'Fechado',cor:g==='ativos'?'blue':g==='feitos'?'green':'escuro'});state.esStEd.modelo='personalizado';esDesenharStatus();
  setTimeout(()=>{const ins=document.querySelectorAll(`.es-st-item[data-g="${g}"] input`);const el=ins[ins.length-1];el?.focus();el?.select()})}
function esArrastarSt(){
  document.querySelectorAll('.es-st-item[draggable]').forEach(el=>{
    el.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',el.dataset.g+':'+el.dataset.i);el.classList.add('arrastando')});
    el.addEventListener('dragend',()=>el.classList.remove('arrastando'));
    el.addEventListener('dragover',e=>e.preventDefault());
    el.addEventListener('drop',e=>{e.preventDefault();const [g,i]=e.dataTransfer.getData('text/plain').split(':');if(g!==el.dataset.g)return;
      const l=state.esStEd.cfg[g],[it]=l.splice(+i,1);l.splice(+el.dataset.i,0,it);state.esStEd.modelo='personalizado';esDesenharStatus()});
  });
}
async function esAplicarStatus(){
  const ed=state.esStEd,x=ES(ed.id);if(!x)return;
  let status=null;
  if(ed.modo==='proprio'){
    const limpa=l=>(l||[]).map(s=>({id:s.id,nome:(s.nome||'').trim(),cor:s.cor}));
    status={ativos:limpa(ed.cfg.ativos),feitos:limpa(ed.cfg.feitos),fechados:limpa(ed.cfg.fechados)};
    const nomes=[...status.ativos,...status.feitos,...status.fechados].map(s=>s.nome);
    if(nomes.some(n=>!n))return toast('Dê um nome para cada status');
    const rep=nomes.find((n,i)=>nomes.findIndex(m=>m.toLowerCase()===n.toLowerCase())!==i);if(rep)return toast(`O status "${rep}" aparece duas vezes`);
  }
  const item={id:x.id,tipo:x.tipo,nome:x.nome,descricao:x.descricao||'',status};
  if(x.tipo==='espaco')Object.assign(item,{cor:x.cor,privado:x.privado,membros:x.membros,permissao:x.permissao||'editar'});
  const r=await esEnviar('salvar',{item});if(!r)return;
  state.esStEd=null;fecharModal();toast('Status atualizados.');
}

/* Lista (1.30.0; 1.31.0 como a lista do ClickUp): colunas e campos configuráveis, grupos (status, responsável,
   prazo, prioridade), subações recolhidas / expandidas / separadas, filtro por responsável e "Salvar visualização".
   A arrumação vale para todos quando alguém com permissão salva a visualização (campo `vista` da lista).
   Antes disso, as mudanças ficam só neste navegador. */
const ES_COLS={
  quem:{t:'Responsável',w:170,grupo:true,calc:{contar:'Contar',pessoas:'Pessoas diferentes'}},
  quando:{t:'Data de vencimento',w:150,grupo:true,calc:{contar:'Contar',cedo:'Mais cedo',tarde:'Mais tarde',atrasadas:'Atrasadas'}},
  prioridade:{t:'Prioridade',w:120,grupo:true,calc:{contar:'Contar',altas:'Críticas e altas'}},
  status:{t:'Status',w:150,grupo:true,calc:{contar:'Contar',fechadas:'Concluídas'}},
  pct:{t:'Progresso',w:130,grupo:false,calc:{media:'Média',min:'Mínimo',max:'Máximo'}},
  // 1.33.0: lista onde a ação está (aparece sozinha na visão do espaço e da pasta).
  lista:{t:'Lista',w:170,extra:true,grupo:true,calc:{contar:'Contar'}},
  // Propriedades (painel Campos): começam ocultas.
  etiquetas:{t:'Etiquetas',w:170,extra:true,grupo:false,calc:{contar:'Contar'}},
  criadaEm:{t:'Data criada',w:120,extra:true,grupo:false,calc:{cedo:'Mais cedo',tarde:'Mais tarde'}},
  criadoPor:{t:'Criado por',w:150,extra:true,grupo:false,calc:{pessoas:'Pessoas diferentes'}},
  comentarios:{t:'Comentários',w:110,extra:true,grupo:false,calc:{soma:'Soma'}},
  checklist:{t:'Checklist',w:110,extra:true,grupo:false,calc:{soma:'Soma'}},
  evidencias:{t:'Evidências',w:110,extra:true,grupo:false,calc:{soma:'Soma'}},
  origem:{t:'Origem',w:150,extra:true,grupo:false,calc:{contar:'Contar'}},
  onde:{t:'Onde',w:150,extra:true,grupo:false,calc:{}},
  quanto:{t:'Quanto custa',w:130,extra:true,grupo:false,calc:{}},
  porque:{t:'Por quê',w:200,extra:true,grupo:false,calc:{}},
  idAcao:{t:'ID da ação',w:100,extra:true,grupo:false,calc:{}}
};
const ES_ICONE_COL={lista:'☰',quem:'👤',quando:'📅',prioridade:'⚑',status:'◎',pct:'▰',etiquetas:'🏷',criadaEm:'📅',criadoPor:'👤',comentarios:'💬',checklist:'☑',evidencias:'📎',origem:'↗',onde:'📍',quanto:'💲',porque:'❔',idAcao:'#'};
const ES_COLS_PADRAO=Object.keys(ES_COLS);
const esChaveVis=()=>'esVis:'+(ME()?.id||'');
function esVisTodas(){if(!state.esVis){try{state.esVis=JSON.parse(localStorage.getItem(esChaveVis())||'{}')||{}}catch{state.esVis={}}}return state.esVis}
function esVisNorm(v){
  v=v||{};const ordem=(v.ordem||[]).filter(c=>ES_COLS[c]);ES_COLS_PADRAO.forEach(c=>{if(!ordem.includes(c))ordem.push(c)});
  return {ordem,ocultas:(v.ocultas||[]).filter(c=>ES_COLS[c]),mostrar:(v.mostrar||[]).filter(c=>ES_COLS[c]?.extra),ordenar:v.ordenar&&(v.ordenar.col==='nome'||ES_COLS[v.ordenar.col])?v.ordenar:null,
    grupo:v.grupo==='nenhum'||ES_COLS[v.grupo]?.grupo?v.grupo:'status',calc:v.calc||{},sub:['expandidas','separar'].includes(v.sub)?v.sub:'recolhidas',
    ocultosSt:v.ocultosSt||[],quem:v.quem||[],fechadas:v.fechadas!==false};
}
// Visualização atual: a salva na lista, com as mudanças deste navegador por cima.
function esVis(lid){const local=esVisTodas()[lid];return esVisNorm(local||ES(lid)?.vista)}
const esVisSalva=lid=>esVisNorm(ES(lid)?.vista);
const esVisMudou=lid=>Boolean(esVisTodas()[lid])&&JSON.stringify(esVis(lid))!==JSON.stringify(esVisSalva(lid));
function esGuardarVis(lid,v,manterPop){esVisTodas()[lid]=v;try{localStorage.setItem(esChaveVis(),JSON.stringify(state.esVis))}catch{}if(!manterPop)esFecharPop();render()}
function esDescartarVis(lid){delete esVisTodas()[lid];try{localStorage.setItem(esChaveVis(),JSON.stringify(state.esVis))}catch{}esFecharPop();render()}
async function esSalvarVis(lid){
  const x=ES(lid);if(!x)return;if(!x.gerir)return toast('Só quem criou a lista, o dono do espaço ou um administrador salva a visualização para todos.');
  const v=esVis(lid);
  const r=await esEnviar('salvar',{item:{id:x.id,tipo:'lista',nome:x.nome,descricao:x.descricao||'',vista:v}});
  if(r){delete esVisTodas()[lid];try{localStorage.setItem(esChaveVis(),JSON.stringify(state.esVis))}catch{}render();toast('Visualização salva para todos.')}
}
const esColsDoEspaco=(x,cols)=>cols.filter(c=>(c!=='prioridade'||esRec(x,'prioridade'))&&(c!=='pct'||esRec(x,'progresso'))&&(c!=='etiquetas'||esRec(x,'indicadores')||true));
const esColVisivel=(v,c)=>ES_COLS[c].extra?v.mostrar.includes(c):!v.ocultas.includes(c);
function esColsVisiveis(v,x){return esColsDoEspaco(x,v.ordem.filter(c=>esColVisivel(v,c)))}

// Valor de cada coluna para ordenar.
function esValor(a,c,cfg){
  if(c==='nome')return a.oque.toLowerCase();
  if(c==='quem')return (NC(a.quem)||'').toLowerCase();
  if(c==='quando')return a.quando||'9999';
  if(c==='prioridade')return ES_PRIO_ORDEM.indexOf(a.prioridade);
  if(c==='pct')return a.pct;
  if(c==='status'){if(cfg){const s=esEtapa(a,cfg);return s?s.ordem:999}return ES_GRUPOS.indexOf(stA(a))}
  if(c==='criadaEm')return a.criadaEm||'';
  if(c==='criadoPor')return (NC(a.criadoPor)||'').toLowerCase();
  if(c==='comentarios')return a.comentarios.length;
  if(c==='checklist')return CK(a).length?ckFeitas(a)/CK(a).length:-1;
  if(c==='evidencias')return a.evidencias.length;
  if(c==='etiquetas')return (a.etiquetas||[]).join(',').toLowerCase();
  if(c==='idAcao')return a.id;
  if(c==='lista')return (ES(a.listaId)?.nome||'').toLowerCase();
  return String(a[c]||'').toLowerCase();
}
function esOrdenar(as,v,cfg){
  const o=v.ordenar,c=o?.col||'quando',d=o?.dir==='desc'?-1:1;
  return [...as].sort((a,b)=>{const x=esValor(a,c,cfg),y=esValor(b,c,cfg);return (x<y?-1:x>y?1:0)*d||a.quando.localeCompare(b.quando)});
}
// Grupos da lista: [{k, cab (HTML), it, add (preset da linha "Adicionar ação" ou null), fechadoPadrao, st}].
function esGruposLista(x,as,v,cfg,pode){
  const g=v.grupo;
  if(g==='nenhum')return [{k:'todas',cab:'',it:as,add:pode?{}:null}];
  if(g==='status'){
    let out;
    if(cfg){out=esTodosSt(cfg).map(s=>({k:s.id,st:true,cab:esPillCs(cfg,s),it:as.filter(a=>esEtapa(a,cfg)?.id===s.id),add:pode&&!s.fechado?{etapa:s.id}:null,fechadoPadrao:s.grupo==='fechados',fechadoTipo:s.fechado}));
      out.push({k:'Cancelada',st:true,cab:esStatusPill('Cancelada'),it:as.filter(a=>a.status==='Cancelada'),add:null,fechadoPadrao:true,fechadoTipo:true})}
    else out=ES_GRUPOS.map(s=>({k:s,st:true,cab:esStatusPill(s),it:as.filter(a=>stA(a)===s),add:pode&&(s==='Em andamento'||s==='Não iniciada')?{status:s}:null,fechadoPadrao:s==='Concluída'||s==='Cancelada',fechadoTipo:s==='Concluída'||s==='Cancelada'}));
    return out.filter(o=>!v.ocultosSt.includes(o.k)&&(v.fechadas||!o.fechadoTipo));
  }
  if(g==='quem'){const ids=[...new Set(as.map(a=>a.quem))].sort((a,b)=>(NC(a)||'').localeCompare(NC(b)||''));
    return ids.map(u=>({k:u,cab:`<span class="es-g-pessoa">${av(u)}<b>${esc(NC(u)||'Sem responsável')}</b></span>`,it:as.filter(a=>a.quem===u),add:pode?{quem:u}:null}))}
  if(g==='lista'){const ids=[...new Set(as.map(a=>a.listaId))].sort((a,b)=>(ES(a)?.nome||'').localeCompare(ES(b)?.nome||'','pt-BR'));
    return ids.map(l=>({k:l,cab:`<span class="es-g-pessoa"><span class="es-ponto" style="--c:${esc(ES(ES(l)?.espacoId)?.cor||'')}" aria-hidden="true"></span><b>${esc(ES(l)?.nome||'Lista')}</b></span>`,it:as.filter(a=>a.listaId===l),add:null}))}
  if(g==='prioridade')return ES_PRIO_ORDEM.map(p=>({k:p,cab:esFlag(p),it:as.filter(a=>a.prioridade===p),add:pode?{prioridade:p}:null}));
  if(g==='quando'){const sem=D(7),fx=[['vencidas','Vencidas',a=>aberta(a)&&a.quando<HOJE],['hoje','Hoje',a=>a.quando===HOJE],['semana','Próximos 7 dias',a=>a.quando>HOJE&&a.quando<=sem],['depois','Mais tarde',a=>a.quando>sem],['antes','Já passaram (fechadas)',a=>!aberta(a)&&a.quando<HOJE]];
    return fx.map(([k,t,f])=>({k,cab:`<span class="es-g-data${k==='vencidas'?' late':''}">📅 ${t}</span>`,it:as.filter(f),add:null,fechadoPadrao:k==='antes'}))}
  return [{k:'todas',cab:'',it:as,add:null}];
}
function esGrupoFechado(lid,k,padrao){const g=(state.esGrupos||={})[lid+'|'+k];return g===undefined?!!padrao:g}
function esAlternarGrupo(lid,k,padrao){(state.esGrupos||={})[lid+'|'+k]=!esGrupoFechado(lid,k,padrao);render()}
const ES_GRUPOS=['Atrasada','Em andamento','Não iniciada','Concluída','Cancelada'];
// Menu ⋯ do grupo: recolher, recolher todos, editar status, ocultar status.
function esMenuGrupo(lid,k,padrao,ev){
  ev?.stopPropagation();const x=ES(lid),v=esVis(lid),fechado=esGrupoFechado(lid,k,padrao);
  const fonte=esFonteSt(x)||x;
  esPop('g'+lid+k,ev?.currentTarget,`${esOpPop(`esFecharPop();esAlternarGrupo('${lid}',${esc(JSON.stringify(k))},${padrao})`,fechado?'⌄':'⌃',fechado?'Expandir grupo':'Recolher grupo')}
    ${esOpPop(`esTodosGrupos('${lid}',true)`,'⇈','Recolher todos os grupos')}${esOpPop(`esTodosGrupos('${lid}',false)`,'⇊','Expandir todos os grupos')}<hr>
    ${v.grupo==='status'?esOpPop(`esEditarStatus('${fonte.id}')`,'⚙','Editar status',fonte!==x?'Os status vêm de '+esc(fonte.nome):''):''}
    ${v.grupo==='status'?esOpPop(`esOcultarSt('${lid}',${esc(JSON.stringify(k))},true)`,'⊘','Ocultar status','Some da lista até você mostrar de novo'):''}`,240);
}
function esTodosGrupos(lid,fechar){esFecharPop();const x=ES(lid),v=esVis(lid);esGruposLista(x,esAcoesLista(lid),v,esCfgSt(x),true).forEach(g=>{(state.esGrupos||={})[lid+'|'+g.k]=fechar});render()}
function esOcultarSt(lid,k,ocultar){const v=esVis(lid);v.ocultosSt=v.ocultosSt.filter(y=>y!==k);if(ocultar)v.ocultosSt.push(k);esGuardarVis(lid,v)}

const esCorTag=t=>{let h=0;for(const ch of t)h=(h*31+ch.charCodeAt(0))%360;return `hsl(${h} 62% 45%)`};
const esTags=a=>(a.etiquetas||[]).map(t=>`<span class="es-etq" style="--tc:${esCorTag(t)}">${esc(t)}</span>`).join('');
function esCelula(a,c,cfg){
  const s=stA(a);
  if(c==='quem')return pessoa(a.quem);
  if(c==='quando')return `<span class="small${s==='Atrasada'?' pill-late':''}" style="white-space:nowrap">${br(a.quando)}</span>`;
  if(c==='prioridade')return esFlag(a.prioridade);
  if(c==='status')return `<button type="button" class="es-st-bt" onclick="esMenuStatus('${a.id}',event)" aria-label="Mudar o status">${cfg?esPillCs(cfg,esEtapa(a,cfg)):esStatusPill(s)}</button>`;
  if(c==='pct')return `<div class="es-prog">${bar(a.pct,s==='Atrasada'?HEX.red:'')}<span class="small">${a.pct}%</span></div>`;
  if(c==='etiquetas')return `<div class="es-etqs">${esTags(a)||'<span class="muted small">—</span>'}</div>`;
  if(c==='criadaEm')return `<span class="small">${a.criadaEm?br(a.criadaEm):'—'}</span>`;
  if(c==='criadoPor')return a.criadoPor?pessoa(a.criadoPor):'<span class="muted small">—</span>';
  if(c==='comentarios')return `<span class="small">💬 ${a.comentarios.length}</span>`;
  if(c==='checklist')return CK(a).length?`<span class="small">☑ ${ckFeitas(a)}/${CK(a).length}</span>`:'<span class="muted small">—</span>';
  if(c==='evidencias')return `<span class="small">📎 ${a.evidencias.length}</span>`;
  if(c==='origem')return `<span class="small">${esc(a.origem==='Projeto'?PJ(a.projetoId)?.nome||'Projeto':a.origem==='Reunião'?RE(a.reuniaoId)?.titulo||'Reunião':'Avulsa')}</span>`;
  if(c==='idAcao')return `<span class="small muted">${esc(a.id)}</span>`;
  if(c==='lista'){const l=ES(a.listaId);return l?`<button type="button" class="es-link-lista" onclick="event.stopPropagation();esAbrir('${l.id}')" title="${esc(esNomeLista(l.id))}"><span class="es-ponto" style="--c:${esc(ES(l.espacoId)?.cor||'')}" aria-hidden="true"></span>${esc(l.nome)}</button>`:'<span class="muted small">—</span>'}
  if(['onde','quanto','porque'].includes(c))return `<span class="small es-trunc" title="${esc(a[c]||'')}">${esc(a[c]||'—')}</span>`;
  return '';
}
// Linha de subação (item do checklist), dentro da ação ou separada.
function esLinhaSub(a,i,cols,separada){
  return `<tr class="es-sub-linha${separada?' separada':''}" onclick="state.modalTab='ck';abrirAcao('${a.id}')">
    <td class="es-c-nome"><div class="es-sub-nome"><input type="checkbox" ${i.feita?'checked':''} ${canEditAcao(a)?'':'disabled'} aria-label="Marcar ${esc(i.texto)}" onclick="event.stopPropagation()" onchange="esMarcarItem('${a.id}','${i.id}',this.checked)"><span class="${i.feita?'feita':''}">${esc(i.texto)}</span>${i.comentario!==undefined?'<span class="es-tag">Subação</span>':''}${separada?`<span class="es-pai" title="Ação">↳ ${esc(a.oque)}</span>`:''}</div></td>
    ${cols.map(c=>`<td class="es-c-${c}">${c==='quem'&&i.resp?pessoa(i.resp):c==='quando'&&i.prazo?`<span class="small${!i.feita&&i.prazo<HOJE?' pill-late':''}">${br(i.prazo)}</span>`:''}</td>`).join('')}</tr>`;
}
function esLinhaAcao(a,cols,cfg,v){
  const s=stA(a),ck=CK(a),subs=ck.filter(i=>i.comentario!==undefined),e=cfg?esEtapa(a,cfg):null;
  const feita=cfg?(!e||e.fechado):s==='Concluída'||s==='Cancelada';
  const nomeSt=cfg?(e?e.nome:'Cancelada'):s;
  const ind=esRec(ES(a.listaId),'indicadores');
  const mostraSub=ck.length&&ind&&v.sub!=='separar';
  const aberto=mostraSub&&(state.esAbertas?.[a.id]??v.sub==='expandidas');
  const pode=canEditAcao(a);
  const seta=mostraSub?`<button type="button" class="es-sub-seta${aberto?' aberta':''}" aria-expanded="${!!aberto}" title="${aberto?'Recolher':'Expandir'} subações" aria-label="${aberto?'Recolher':'Expandir'} checklist e subações" onclick="event.stopPropagation();(state.esAbertas||={})['${a.id}']=${!aberto};render()">▸</button>`:'<span class="es-sub-seta vazio" aria-hidden="true"></span>';
  const ren=state.esRen===a.id;
  const nome=ren?`<input class="es-ren" id="esRen" value="${esc(a.oque)}" maxlength="300" onclick="event.stopPropagation()" onkeydown="if(event.key==='Enter'){event.preventDefault();esRenomearAcao('${a.id}',this.value)}if(event.key==='Escape'){state.esRen=null;render()}" onblur="esRenomearAcao('${a.id}',this.value)">`
    :`<span class="es-txt-acao${feita?' feita':''}">${esc(a.oque)}</span>`;
  const filhas=aberto?ck.map(i=>esLinhaSub(a,i,cols,false)).join(''):'';
  const addSub=state.esSubQa===a.id?esFormSub(a,cols.length+1):'';
  return `<tr class="es-linha" onclick="abrirAcao('${a.id}')">
    <td class="es-c-nome"><div class="es-nome-acao">${seta}<button type="button" class="es-st-ic" title="${esc(nomeSt)}: clique para mudar" aria-label="Status ${esc(nomeSt)}. Mudar o status" onclick="esMenuStatus('${a.id}',event)">${cfg?esIcCs(cfg,e):esStIc(s)}</button>${nome}
      ${ck.length&&ind?`<span class="es-ind" title="${subs.length?'Subações e checklist':'Checklist'}">⑂ ${ckFeitas(a)}/${ck.length}</span>`:''}${ind&&a.comentarios.length?`<span class="es-ind" title="Comentários">💬 ${a.comentarios.length}</span>`:''}${ind&&a.evidencias.length?`<span class="es-ind" title="Evidências">📎 ${a.evidencias.length}</span>`:''}${esTags(a)}${a.projetoId&&PJ(a.projetoId)&&esRec(ES(a.listaId),'projeto')?`<span class="es-tag">${esc(PJ(a.projetoId).nome)}</span>`:''}
      ${pode&&!ren?`<span class="es-linha-bts" onclick="event.stopPropagation()"><button type="button" title="Adicionar subação" aria-label="Adicionar subação" onclick="esAbrirSubQa('${a.id}')">+</button><button type="button" title="Editar etiquetas" aria-label="Editar etiquetas" onclick="esMenuEtiquetas('${a.id}',event)">🏷</button><button type="button" title="Renomear" aria-label="Renomear" onclick="state.esRen='${a.id}';render();setTimeout(()=>{const e=document.getElementById('esRen');e?.focus();e?.select()})">✎</button></span>`:''}</div></td>
    ${cols.map(c=>`<td class="es-c-${c}">${esCelula(a,c,cfg)}</td>`).join('')}</tr>${filhas}${addSub}`;
}
// Marca um item do checklist (ou subação) direto na lista, sem abrir a ação.
async function esMarcarItem(aid,k,v){
  const a=AC(aid),i=a&&CK(a).find(x=>x.id===k);if(!i)return;
  if(!canEditAcao(a)){render();return toast('Você não tem permissão para alterar esta ação')}
  i.feita=v;hist(a,`Checklist: "${i.texto}" ${v?'feita':'desmarcada'} (${ckFeitas(a)}/${CK(a).length})`);
  if(!v&&Number.isInteger(i.comentario)&&a.status==='Concluída'){a.status='Em andamento';a.pct=Math.min(ckPct(a),95);hist(a,`Status alterado de "Concluída" para "Em andamento" (subação "${i.texto}" reaberta)`);toast('A ação voltou para "Em andamento"')}
  if(!await save())return;render();
}
async function esRenomearAcao(aid,v){
  if(state.esRen!==aid)return;state.esRen=null;const a=AC(aid),t=(v||'').trim().replace(/\s+/g,' ').slice(0,300);
  if(!a||!t||t===a.oque)return render();
  hist(a,`Ação renomeada de "${a.oque}" para "${t}"`);a.oque=t;if(!await save())return;render();toast('Ação renomeada');
}
// Nova subação direto na linha (como o + "Adicionar subtarefa" do ClickUp).
function esAbrirSubQa(aid){state.esSubQa=aid;(state.esAbertas||={})[aid]=true;render();setTimeout(()=>document.getElementById('esSubT')?.focus())}
function esFormSub(a,n){
  return `<tr class="es-add-form es-sub-form"><td colspan="${n}"><form class="es-qa" onsubmit="event.preventDefault();esSalvarSub('${a.id}')" onclick="event.stopPropagation()">
    <span class="es-sub-ic" aria-hidden="true">↳</span><input id="esSubT" placeholder="Nome da subação (tecle Enter)" maxlength="300" onkeydown="if(event.key==='Escape'){state.esSubQa=null;render()}">
    <select id="esSubR" aria-label="Responsável da subação"><option value="">Responsável…</option>${optU('')}</select>
    <input id="esSubD" type="date" aria-label="Prazo da subação">
    <button class="btn sm" type="button" onclick="state.esSubQa=null;render()">Cancelar</button><button class="btn es-escuro sm" type="submit">Salvar ↵</button></form></td></tr>`;
}
async function esSalvarSub(aid){
  const a=AC(aid),t=document.getElementById('esSubT')?.value.trim().replace(/\s+/g,' '),r=document.getElementById('esSubR')?.value,d=document.getElementById('esSubD')?.value;
  if(!a)return;if(!t)return toast('Escreva a subação');if(CK(a).length>=100)return toast('Use até 100 itens no checklist.');
  const item={id:uid('k'),texto:t.slice(0,300),feita:false};if(r)item.resp=r;if(d)item.prazo=d;
  (a.checklist=CK(a)).push(item);hist(a,`Checklist: tarefa "${item.texto}" adicionada`);
  if(!await save())return;render();setTimeout(()=>document.getElementById('esSubT')?.focus());toast('Subação adicionada');
}
// Etiquetas da ação.
function esMenuEtiquetas(aid,ev){
  ev?.stopPropagation();const a=AC(aid);if(!a)return;
  const todas=[...new Set([...db.acoes.flatMap(y=>y.etiquetas||[]),...(a.etiquetas||[])])].sort((x,y)=>x.localeCompare(y,'pt-BR'));
  const tem=new Set(a.etiquetas||[]);
  esPop('etq'+aid,ev?.currentTarget,`<div class="es-pop-tit">Etiquetas</div><form onsubmit="event.preventDefault();esNovaEtiqueta('${aid}',this.t.value)" class="es-pop-form"><input name="t" type="text" maxlength="30" placeholder="Buscar ou criar etiqueta…" oninput="const q=this.value.toLowerCase();document.querySelectorAll('#esPop .es-pop-chk').forEach(e=>e.hidden=!e.dataset.t.includes(q))"></form>
    <div class="es-pop-rolar">${todas.map(t=>`<label class="es-pop-chk" data-t="${esc(t.toLowerCase())}"><input type="checkbox" ${tem.has(t)?'checked':''} onchange="esAlternarEtiqueta('${aid}',${esc(JSON.stringify(t))},this.checked)"> <span class="es-etq" style="--tc:${esCorTag(t)}">${esc(t)}</span></label>`).join('')||'<div class="small muted" style="padding:6px 10px">Nenhuma etiqueta ainda. Digite e tecle Enter.</div>'}</div>`,250);
}
async function esAlternarEtiqueta(aid,t,on){
  const a=AC(aid);if(!a)return;const l=new Set(a.etiquetas||[]);if(on){if(l.size>=10)return toast('Use até 10 etiquetas');l.add(t)}else l.delete(t);
  if(l.size)a.etiquetas=[...l];else delete a.etiquetas;hist(a,`Etiqueta "${t}" ${on?'adicionada':'removida'}`);
  if(!await save())return;render();if(state.acAberta===aid&&document.getElementById('modal')?.classList.contains('ac-modal'))abrirAcao(aid);
}
async function esNovaEtiqueta(aid,v){const t=(v||'').trim().replace(/\s+/g,' ').slice(0,30);if(!t)return;esFecharPop();await esAlternarEtiqueta(aid,t,true)}

function esCalcular(it,c,fn,cfg){
  if(!fn||!it.length)return '';
  if(fn==='contar')return `${it.length} ação(ões)`;
  if(fn==='pessoas')return `${new Set(it.map(a=>c==='criadoPor'?a.criadoPor:a.quem)).size} pessoa(s)`;
  const campo=c==='criadaEm'?'criadaEm':'quando';
  const datas=it.map(a=>a[campo]).filter(Boolean).sort();
  if(fn==='cedo')return datas.length?'Mais cedo: '+br(datas[0]):'';
  if(fn==='tarde')return datas.length?'Mais tarde: '+br(datas[datas.length-1]):'';
  if(fn==='atrasadas')return `${it.filter(a=>stA(a)==='Atrasada').length} atrasada(s)`;
  if(fn==='altas')return `${it.filter(a=>a.prioridade==='Crítica'||a.prioridade==='Alta').length} crítica(s)/alta(s)`;
  if(fn==='fechadas')return `${it.filter(a=>a.status==='Concluída').length}/${it.length} concluída(s)`;
  if(fn==='soma')return 'Soma '+it.reduce((n,a)=>n+(c==='comentarios'?a.comentarios.length:c==='evidencias'?a.evidencias.length:CK(a).length),0);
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
  const arr=c!=='nome'?` draggable="true" ondragstart="esColArrastar(event,'${c}')" ondragover="esColSobre(event)" ondragleave="this.classList.remove('es-col-alvo')" ondrop="esColSoltar(event,'${lid}','${c}')" ondragend="document.querySelectorAll('.es-col-alvo').forEach(e=>e.classList.remove('es-col-alvo'))"`:'';
  return `<th class="es-c-${c}"${c!=='nome'?` style="width:${ES_COLS[c].w}px"`:''}${arr}><button type="button" class="es-th${o?' on':''}" onclick="esMenuColuna('${lid}','${c}',event)" aria-haspopup="menu">${t}${o?`<span aria-label="${o==='asc'?'crescente':'decrescente'}">${o==='asc'?' ↑':' ↓'}</span>`:''}${v.grupo===c?' <span class="es-th-g" title="Agrupado por esta coluna">▤</span>':''}<span class="es-th-seta" aria-hidden="true">⌄</span></button></th>`;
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
    const calc=Object.entries(ES_COLS[c].calc);
    html+='<hr>'+(i>0?esOpPop(`esMoverCol('${lid}','${c}','inicio')`,'⇤','Mover para o início'):'')+(i<vis.length-1?esOpPop(`esMoverCol('${lid}','${c}','fim')`,'⇥','Mover para o final'):'')+
      (calc.length?`<div class="es-pop-grupo">Calcular</div><div class="es-pop-calc">${[['','Nenhum'],...calc].map(([k,t])=>`<button type="button" class="${(v.calc[c]||'')===k?'on':''}" onclick="esCalc('${lid}','${c}','${k}')">${t}</button>`).join('')}</div>`:'')+'<hr>'+
      esOpPop(`esOcultarCol('${lid}','${c}',true)`,'⊘','Ocultar coluna');
  }
  esPop('col'+lid+c,ev?.currentTarget,html,270);
}
function esClassificar(lid,c,dir,inteira){const v=esVis(lid);v.ordenar=dir?{col:c,dir}:null;if(inteira)v.grupo='nenhum';esGuardarVis(lid,v)}
function esAgrupar(lid,g){const v=esVis(lid);v.grupo=g;esGuardarVis(lid,v)}
// 1.36.0: arrastar o cabeçalho para mudar a ordem das colunas (fica na visualização da pessoa, como o menu Mover).
function esColArrastar(ev,c){ev.dataTransfer.setData('text/es-col',c);ev.dataTransfer.effectAllowed='move'}
function esColSobre(ev){if(![...ev.dataTransfer.types].includes('text/es-col'))return;ev.preventDefault();ev.currentTarget.classList.add('es-col-alvo')}
function esColSoltar(ev,lid,alvo){ev.preventDefault();ev.currentTarget.classList.remove('es-col-alvo');const c=ev.dataTransfer.getData('text/es-col');if(!c||c===alvo)return;
  const v=esVis(lid),vis=esColsVisiveis(v,ES(lid)).filter(x=>x!==c),i=vis.indexOf(alvo);if(i<0)return;
  const r=ev.currentTarget.getBoundingClientRect(),depois=ev.clientX>r.left+r.width/2;vis.splice(i+(depois?1:0),0,c);
  v.ordem=[...vis,...v.ordem.filter(x=>!vis.includes(x))];esGuardarVis(lid,v);toast('Coluna movida. Use "Salvar visualização" para manter para todos.')}
function esMoverCol(lid,c,onde){const v=esVis(lid);v.ordem=v.ordem.filter(x=>x!==c);if(onde==='inicio')v.ordem.unshift(c);else v.ordem.push(c);esGuardarVis(lid,v)}
function esCalc(lid,c,fn){const v=esVis(lid);if(fn)v.calc[c]=fn;else delete v.calc[c];esGuardarVis(lid,v)}
function esOcultarCol(lid,c,ocultar,manterPop){const v=esVis(lid);
  if(ES_COLS[c].extra){v.mostrar=v.mostrar.filter(x=>x!==c);if(!ocultar)v.mostrar.push(c)}
  else{v.ocultas=v.ocultas.filter(x=>x!==c);if(ocultar)v.ocultas.push(c)}
  if(!ocultar&&ES_COLS[c].extra){v.ordem=v.ordem.filter(x=>x!==c);v.ordem.push(c)}
  esGuardarVis(lid,v,manterPop)}
function esRestaurarVis(lid){esDescartarVis(lid)}

/* Painel Campos (como o do ClickUp): campos mostrados e propriedades. */
function esPainelCampos(x,v){
  const q=(state.esCamposBusca||'').toLowerCase();
  const casa=c=>!q||ES_COLS[c].t.toLowerCase().includes(q);
  const cols=esColsDoEspaco(x,ES_COLS_PADRAO);
  const mostrados=cols.filter(c=>esColVisivel(v,c)&&casa(c)),outros=cols.filter(c=>!esColVisivel(v,c)&&casa(c));
  const linha=(c,on,trava)=>`<label class="es-campo"><span><span class="es-campo-ic" aria-hidden="true">${ES_ICONE_COL[c]||'•'}</span>${ES_COLS[c].t}</span><input type="checkbox" class="es-toggle" role="switch" ${on?'checked':''} ${trava?'disabled':''} onchange="esOcultarCol('${x.id}','${c}',!this.checked,true)"></label>`;
  return `<aside class="es-campos" aria-label="Campos"><div class="es-campos-topo"><b>Campos</b><button type="button" class="x" onclick="state.esCampos=null;render()" aria-label="Fechar">×</button></div>
    <input type="search" class="es-campos-busca" placeholder="Pesquisar campos" value="${esc(state.esCamposBusca||'')}" oninput="state.esCamposBusca=this.value;agendarFiltro(this)">
    <div class="es-campos-sec">Mostrados <span>${mostrados.length+1}</span></div>
    <label class="es-campo"><span><span class="es-campo-ic" aria-hidden="true">Aa</span>Nome da ação</span><input type="checkbox" class="es-toggle" role="switch" checked disabled></label>
    ${mostrados.map(c=>linha(c,true)).join('')}
    <div class="es-campos-sec">Propriedades <span>${outros.length}</span></div>
    ${outros.map(c=>linha(c,false)).join('')||'<div class="small muted" style="padding:6px 2px">Todos os campos estão à mostra.</div>'}
    <p class="small muted" style="margin-top:12px">Responsável, prazo e status fazem parte de toda ação. As colunas personalizadas dos projetos ficam na aba Ações do projeto.</p></aside>`;
}

/* Filtro por responsável. */
function esMenuQuem(lid,ev){
  ev?.stopPropagation();const v=esVis(lid),sel=new Set(v.quem);
  const ids=[...new Set(esAcoesLista(lid).map(a=>a.quem))].sort((a,b)=>(NC(a)||'').localeCompare(NC(b)||''));
  esPop('quem'+lid,ev?.currentTarget,`<div class="es-pop-tit">Filtrar ações por responsável</div>
    <label class="es-pop-chk"><input type="checkbox" ${sel.has('eu')?'checked':''} onchange="esFiltroQuem('${lid}','eu',this.checked)"> ${av(ME().id)} <b>Eu</b> <span class="muted small">(as minhas)</span></label><hr>
    ${ids.map(u=>`<label class="es-pop-chk"><input type="checkbox" ${sel.has(u)?'checked':''} onchange="esFiltroQuem('${lid}','${u}',this.checked)"> ${av(u)} ${esc(NC(u))}</label>`).join('')}
    ${sel.size?`<hr>${esOpPop(`esFiltroQuem('${lid}',null)`,'×','Limpar filtro')}`:''}`,260);
}
function esFiltroQuem(lid,u,on){const v=esVis(lid);if(u===null)v.quem=[];else{v.quem=v.quem.filter(y=>y!==u);if(on)v.quem.push(u)}esGuardarVis(lid,v,u!==null)}
const esPassaQuem=(a,v)=>!v.quem.length||v.quem.includes(a.quem)||(v.quem.includes('eu')&&a.quem===ME().id);

/* Modo das subações: recolhidas (padrão), expandidas ou separadas. */
function esMenuSub(lid,ev){
  ev?.stopPropagation();const v=esVis(lid);
  const op=(k,t,d)=>`<button type="button" role="menuitemradio" aria-checked="${v.sub===k}" class="${v.sub===k?'on':''}" onclick="esModoSub('${lid}','${k}')"><span class="es-pop-ic" aria-hidden="true">${v.sub===k?'✓':''}</span><span><b>${t}</b>${d?`<small>${d}</small>`:''}</span></button>`;
  esPop('sub'+lid,ev?.currentTarget,`<div class="es-pop-tit">Mostrar subações</div>${op('recolhidas','Recolhidas','Padrão: a setinha abre')}${op('expandidas','Expandidas','Todas abertas')}${op('separar','Separar','Cada subação numa linha própria; use para filtrar subações')}`,250);
}
function esModoSub(lid,k){const v=esVis(lid);v.sub=k;state.esAbertas={};esGuardarVis(lid,v)}
function esMenuAgrupar(lid,ev){
  ev?.stopPropagation();const v=esVis(lid);
  const op=(k,t)=>`<button type="button" role="menuitemradio" aria-checked="${v.grupo===k}" class="${v.grupo===k?'on':''}" onclick="esAgrupar('${lid}','${k}')"><span class="es-pop-ic" aria-hidden="true">${v.grupo===k?'✓':''}</span><span><b>${t}</b></span></button>`;
  esPop('agr'+lid,ev?.currentTarget,`<div class="es-pop-tit">Agrupar por</div>${op('status','Status')}${op('quem','Responsável')}${op('prioridade','Prioridade')}${op('quando','Data de vencimento')}${op('nenhum','Nenhum')}
    ${v.ocultosSt.length?`<hr>${esOpPop(`(()=>{const v=esVis('${lid}');v.ocultosSt=[];esGuardarVis('${lid}',v)})()`,'👁',`Mostrar ${v.ocultosSt.length} status oculto(s)`)}`:''}`,230);
}

/* "+ Ação ▾": tipos de item, como o "+ Tarefa" do ClickUp. */
function esMenuNovo(lid,ev){
  ev?.stopPropagation();const x=ES(lid);
  esPop('novo'+lid,ev?.currentTarget,`<input type="search" class="es-pop-busca" placeholder="Buscar tipo…" oninput="const q=this.value.toLowerCase();document.querySelectorAll('#esPop [data-tipo]').forEach(e=>e.hidden=!e.dataset.tipo.includes(q))">
    <div class="es-pop-grupo">Criar</div>
    <div data-tipo="ação formulário completo 5w2h">${esOpPop(`esFecharPop();esNovaAcao('${lid}')`,'◉','Ação','Formulário completo (5W2H)')}</div>
    <div data-tipo="ação rápida linha">${esOpPop(`esFecharPop();esAcaoRapida('${lid}')`,'⚡','Ação rápida','Só o nome, o responsável e o prazo')}</div>
    <div data-tipo="subação checklist">${esOpPop(`esEscolherPaiSub('${lid}',event)`,'↳','Subação','Dentro de uma ação desta lista')}</div>
    <div data-tipo="documento texto">${esOpPop(`esFecharPop();esNovo('doc','${lid}')`,'📄','Documento','Texto livre preso nesta lista')}</div><hr>
    <div data-tipo="ação de outra lista mover">${esOpPop(`esFecharPop();esTrazerAcao('${lid}')`,'⇲','Ação de outra lista','Traz uma ação que já existe para esta lista')}</div>`,280);
}
function esAcaoRapida(lid){const x=ES(lid),v=esVis(lid);const g=esGruposLista(x,esAcoesLista(lid),{...v,grupo:v.grupo},esCfgSt(x),true).find(g=>g.add);if(!g){v.grupo='status';return esGuardarVis(lid,v)}
  state.esModo='lista';esAbrirQa(lid,g.k,g.add)}
function esEscolherPaiSub(lid,ev){
  ev?.stopPropagation();const as=esAcoesLista(lid).filter(a=>aberta(a)&&canEditAcao(a));
  esPop('pai'+lid,ev?.currentTarget,`<div class="es-pop-tit">Subação em qual ação?</div><input type="search" class="es-pop-busca" placeholder="Buscar ação…" oninput="const q=this.value.toLowerCase();document.querySelectorAll('#esPop [data-t]').forEach(e=>e.hidden=!e.dataset.t.includes(q))"><div class="es-pop-rolar">${as.map(a=>`<div data-t="${esc(a.oque.toLowerCase())}">${esOpPop(`esFecharPop();state.esModo='lista';esAbrirSubQa('${a.id}')`,'◉',esc(a.oque))}</div>`).join('')||'<div class="small muted" style="padding:8px 10px">Nenhuma ação em aberto que você possa editar.</div>'}</div>`,300);
}
function esTrazerAcao(lid){
  const as=db.acoes.filter(a=>a.listaId!==lid&&aberta(a)&&canEditAcao(a)).sort((a,b)=>a.oque.localeCompare(b.oque,'pt-BR'));
  abrirModal('Trazer ação de outra lista',`<p class="es-sub">A ação continua a mesma (com histórico, checklist e comentários). Ela só passa a aparecer nesta lista.</p>
    <label class="f full"><span class="es-rot">Ação</span><select id="esTrazer">${as.map(a=>`<option value="${a.id}">${esc(a.oque)}${a.listaId&&ES(a.listaId)?` · ☰ ${esc(ES(a.listaId).nome)}`:a.projetoId&&PJ(a.projetoId)?` · 📁 ${esc(PJ(a.projetoId).nome)}`:''}</option>`).join('')}</select></label>`,
    `<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn es-escuro" onclick="esConfirmarTrazer('${lid}')" ${as.length?'':'disabled'}>Trazer para esta lista</button>`);
  document.getElementById('modal').classList.add('es-modal');
}
async function esConfirmarTrazer(lid){const a=AC(document.getElementById('esTrazer')?.value);if(!a)return;const antes=a.listaId&&ES(a.listaId)?.nome;
  a.listaId=lid;delete a.etapa;hist(a,`Ação levada para a lista "${ES(lid).nome}"${antes?` (estava em "${antes}")`:''}`);if(!await save())return;fecharModal();render();toast('Ação trazida para a lista')}

/* Compartilhar esta lista: link direto e quem tem acesso. */
function esCompartilhar(lid){
  const x=ES(lid);if(!x)return;const e=ES(x.espacoId);
  const link=location.origin+location.pathname+'#espaco='+x.id;
  const pessoas=e.privado?[e.autor,...e.membros.filter(u=>u!==e.autor)]:db.users.filter(u=>u.ativo!==false).map(u=>u.id);
  abrirModal(`Compartilhar ${ES_TIPO[x.tipo][1]==='lista'?'esta lista':'este item'}`,`<p class="es-sub">Compartilhando ${esc(x.nome)} com todas as visualizações.</p>
    <div class="es-comp-link"><span>🔗 Link direto</span><input readonly value="${esc(link)}" onclick="this.select()"><button class="btn sm" onclick="esCopiar(${esc(JSON.stringify(link))})">Copiar link</button></div>
    <div class="es-rot" style="margin-top:14px">Compartilhar com</div>
    <div class="es-comp-linha">${esAvatar(e,'mini')}<b>${esc(e.nome)}</b><span class="small muted">${e.privado?'🔒 Espaço privado':'🌐 Espaço público: todos do painel'}</span><input type="checkbox" class="es-toggle" role="switch" checked disabled title="A lista segue o acesso do espaço"></div>
    <details class="es-comp-pessoas"><summary>👥 Pessoas com acesso <span class="muted small">(${pessoas.length}${e.privado?' + administradores':''})</span></summary><div class="es-comp-lista">${pessoas.map(u=>`<span class="es-comp-p">${av(u)} ${esc(NC(u))}${u===e.autor?' <span class="muted small">(dono)</span>':''}</span>`).join('')}</div></details>
    <p class="small muted">Quem abre o link entra no painel com o próprio login e só vê a lista se tiver acesso ao espaço. Perfil Membro vê só as ações com vínculo.</p>`,
    `${e.gerir?`<button class="btn" style="margin-right:auto" onclick="esEditar('${e.id}')">${e.privado?'🔒 Pessoas do espaço':'🔒 Tornar privado'}</button>`:''}<button class="btn es-escuro" onclick="fecharModal()">Pronto</button>`);
  document.getElementById('modal').classList.add('es-modal');
}
async function esCopiar(t){try{await navigator.clipboard.writeText(t);toast('Link copiado')}catch{prompt('Copie o link:',t)}}
// Abre o item do link #espaco=<id> depois de entrar.
function esAbrirDoLink(){
  if(state.esLinkVisto)return;const m=/^#espaco=(es[a-f0-9]{20})$/.exec(location.hash||'');if(!m||!ME())return;
  state.esLinkVisto=true;history.replaceState(null,'',location.pathname+location.search);
  setTimeout(()=>{if(ES(m[1])){go('espacos');esAbrir(m[1])}else toast('Você não tem acesso a esse item ou ele foi excluído.')});
}

/* Visualizações da lista: Lista, Quadro, Calendário, Gantt e Equipe (menu "+ Visualização"). */
const ES_VISOES_TODAS={lista:['☰','Lista','Ações agrupadas, com colunas'],quadro:['▦','Quadro','Uma coluna por status'],calendario:['📅','Calendário','As ações no dia do prazo'],gantt:['▬','Gantt','Barras do início ao prazo'],equipe:['👥','Equipe','Carga de cada responsável']};
const esVisoesDe=x=>{const v=x.visoes||esEspDe(x)?.visoes||['lista','quadro'];return Object.keys(ES_VISOES_TODAS).filter(k=>k==='lista'||v.includes(k))};
function esMenuVisoes(lid,ev){
  ev?.stopPropagation();const x=ES(lid),tem=esVisoesDe(x);
  esPop('vis'+lid,ev?.currentTarget,`<div class="es-pop-tit">Visualizações ${x.gerir?'':'(só quem cria a lista adiciona)'}</div>${Object.entries(ES_VISOES_TODAS).map(([k,[ic,t,d]])=>`<button type="button" role="menuitemcheckbox" aria-checked="${tem.includes(k)}" class="${tem.includes(k)?'on':''}" ${k==='lista'||!x.gerir?'disabled':''} onclick="esAlternarVisao('${lid}','${k}')"><span class="es-pop-ic" aria-hidden="true">${ic}</span><span><b>${t}${tem.includes(k)?' ✓':''}</b><small>${k==='lista'?'Obrigatória':d}</small></span></button>`).join('')}`,260);
}
async function esAlternarVisao(lid,k){
  esFecharPop();const x=ES(lid);if(!x?.gerir)return;const tem=esVisoesDe(x),novo=tem.includes(k)?tem.filter(v=>v!==k):[...tem,k];
  const r=await esEnviar('salvar',{item:{id:x.id,tipo:'lista',nome:x.nome,descricao:x.descricao||'',visoes:novo}});
  if(r){if(novo.includes(k))state.esModo=k;else if(state.esModo===k)state.esModo='lista';render()}
}

// Colunas de status para o Quadro (status da lista ou do painel).
function esColunasSt(cfg){
  if(cfg)return [...esTodosSt(cfg).map(s=>({k:s.id,cab:esPillCs(cfg,s),cor:esHexSt(s.cor),de:a=>esEtapa(a,cfg)?.id===s.id,add:!s.fechado?{etapa:s.id}:null})),
    {k:'Cancelada',cab:esStatusPill('Cancelada'),cor:ES_COR_ST.gray,de:a=>a.status==='Cancelada',add:null,opcional:true}];
  return [['Não iniciada','#87909e',{status:'Não iniciada'}],['Em andamento','#5b4bd5',{status:'Em andamento'}],['Concluída','#1e8e50',null],['Cancelada','#87909e',null]].map(([s,cor,add])=>({k:s,cab:esStatusPill(s),cor,de:a=>a.status===s,add,opcional:s==='Cancelada'}));
}
function esQuadro(x,as,cfg,pode){
  const cols=esColunasSt(cfg);const prio=esRec(x,'prioridade'),prog=esRec(x,'progresso');
  return `<div class="small muted" style="margin-bottom:8px"><span class="kanban-arrastar">Arraste os cartões para mudar o status. </span>${cfg?`Status ${esFonteSt(x)===x?'desta lista':'herdados de '+esc(esFonteSt(x).nome)}.`:'Status do painel. Prazo vencido aparece em vermelho.'}</div><div class="es-kb">${cols.map(c=>{
    const it=as.filter(c.de);if(c.opcional&&!it.length)return '';
    const qa=state.esQa?.lista===x.id&&state.esQa.g===c.k&&state.esQa.quadro;
    return `<div class="es-kcol" data-st="${esc(c.k)}" style="--sc:${c.cor}"><h3>${c.cab}<span class="muted">${it.length}</span>${pode&&c.add?`<button type="button" class="es-kb-mais" title="Adicionar ação" aria-label="Adicionar ação" onclick='esAbrirQa(${JSON.stringify(x.id)},${esc(JSON.stringify(c.k))},${esc(JSON.stringify(c.add))},true)'>+</button>`:''}</h3>
    ${it.map(a=>`<div class="kc" draggable="true" data-id="${a.id}" style="border-left-color:${prio?HEX[COR[a.prioridade]]:'var(--line)'}" onclick="abrirAcao('${a.id}')"><div class="t">${esc(a.oque)}${ckTag(a)}</div>${esTags(a)?`<div class="es-etqs" style="margin-bottom:6px">${esTags(a)}</div>`:''}${prog?bar(a.pct,stA(a)==='Atrasada'?HEX.red:''):''}<div class="m" style="margin-top:8px">${av(a.quem)}<span class="${stA(a)==='Atrasada'?'pill-late':''}">📅 ${br(a.quando)}</span><button type="button" class="es-st-bt" onclick="esMenuStatus('${a.id}',event)" aria-label="Mudar o status">⋯</button></div></div>`).join('')}
    ${pode&&c.add?(qa?`<form class="es-kb-qa" onsubmit="event.preventDefault();esAdicionarRapido('${x.id}')"><input id="esQaO" placeholder="Nome da ação (Enter)" maxlength="300" value="${esc(state.esQa.oque||'')}" oninput="state.esQa.oque=this.value" onkeydown="if(event.key==='Escape'){state.esQa=null;render()}"><input type="hidden" id="esQaQ" value="${esc(state.esQa.quem||ME().id)}"><input type="date" id="esQaD" value="${state.esQa.quando||D(7)}" aria-label="Prazo"><div><button class="btn sm" type="button" onclick="state.esQa=null;render()">Cancelar</button> <button class="btn es-escuro sm">Salvar</button></div></form>`
      :`<button type="button" class="es-kb-add" onclick='esAbrirQa(${JSON.stringify(x.id)},${esc(JSON.stringify(c.k))},${esc(JSON.stringify(c.add))},true)'>+ Adicionar ação</button>`):''}</div>`}).join('')}</div>`;
}
function esLigarQuadro(){
  document.querySelectorAll('.es-kcol').forEach(c=>{c.addEventListener('dragover',e=>{e.preventDefault();c.classList.add('over')});c.addEventListener('dragleave',()=>c.classList.remove('over'));
    c.addEventListener('drop',e=>{e.preventDefault();c.classList.remove('over');const id=e.dataTransfer.getData('text/plain');if(id)esMudarStatus(id,c.dataset.st)})});
}

// Calendário do mês: cada ação no dia do prazo.
const ES_MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const ES_DIAS=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
function esCalendario(x,as,cfg,pode){
  const ref=state.esCal||HOJE.slice(0,7),[ano,mes]=ref.split('-').map(Number);
  const primeiro=new Date(Date.UTC(ano,mes-1,1)),ini=new Date(primeiro);ini.setUTCDate(1-primeiro.getUTCDay());
  const dias=[];for(let d=new Date(ini);dias.length<42;d.setUTCDate(d.getUTCDate()+1))dias.push(d.toISOString().slice(0,10));
  while(dias.length>35&&dias.slice(-7).every(d=>d.slice(0,7)!==ref))dias.splice(-7);
  const porDia={};as.forEach(a=>{(porDia[a.quando]||=[]).push(a)});
  const atrasadas=as.filter(a=>stA(a)==='Atrasada').length;
  const mover=d=>{const t=new Date(Date.UTC(ano,mes-1+d,1));return t.toISOString().slice(0,7)};
  return `<div class="es-cal-barra"><button class="btn sm" onclick="state.esCal=null;render()">Hoje</button><button class="btn sm" onclick="state.esCal='${mover(-1)}';render()" aria-label="Mês anterior">‹</button><button class="btn sm" onclick="state.esCal='${mover(1)}';render()" aria-label="Próximo mês">›</button><b>${ES_MESES[mes-1]} ${ano}</b><span class="grow"></span><span class="small ${atrasadas?'pill-late':'muted'}">${atrasadas} em atraso</span></div>
    <div class="es-cal">${ES_DIAS.map(d=>`<div class="es-cal-dia-nome">${d}</div>`).join('')}${dias.map(d=>{const it=(porDia[d]||[]);
      return `<div class="es-cal-dia${d.slice(0,7)!==ref?' fora':''}${d===HOJE?' hoje':''}"><div class="es-cal-num"><span>${+d.slice(8)}</span>${pode?`<button type="button" class="es-cal-mais" title="Nova ação neste dia" aria-label="Nova ação em ${br(d)}" onclick="abrirAcao(null,{listaId:'${x.id}',quem:ME().id,quando:'${d}'})">+</button>`:''}</div>
        ${it.slice(0,4).map(a=>{const e=cfg?esEtapa(a,cfg):null;return `<button type="button" class="es-cal-it${stA(a)==='Atrasada'?' late':''}" onclick="abrirAcao('${a.id}')" title="${esc(a.oque)} · ${esc(NC(a.quem))}">${cfg?esIcCs(cfg,e):esStIc(stA(a))}<span>${esc(a.oque)}</span></button>`}).join('')}${it.length>4?`<span class="small muted">+${it.length-4} mais</span>`:''}</div>`}).join('')}</div>`;
}
// Gantt: uma barra por ação, da criação (ou do início do mês) até o prazo.
function esGantt(x,as,cfg){
  const z=state.esGanttZoom==='mes'?8:30;
  const dia=s=>Math.round(Date.parse(s+'T00:00:00Z')/864e5);
  const linhas=[...as].sort((a,b)=>(a.criadaEm||a.quando).localeCompare(b.criadaEm||b.quando)||a.quando.localeCompare(b.quando));
  const ini0=Math.min(dia(HOJE)-7,...linhas.map(a=>dia(a.criadaEm&&a.criadaEm<=a.quando?a.criadaEm:a.quando))),fim0=Math.max(dia(HOJE)+21,...linhas.map(a=>dia(a.quando)));
  const ini=ini0-2,fim=fim0+3,n=fim-ini+1,hoje=dia(HOJE)-ini;
  const dt=i=>new Date((ini+i)*864e5).toISOString().slice(0,10);
  const cab=Array.from({length:n},(_,i)=>{const d=dt(i),dw=new Date(d+'T00:00:00Z').getUTCDay();
    return z>=30?`<div class="es-gt-d${dw===0||dw===6?' fds':''}${i===hoje?' hoje':''}" style="width:${z}px"><small>${'DSTQQSS'[dw]}</small>${+d.slice(8)}</div>`:(+d.slice(8)===1||i===0?`<div class="es-gt-m" style="left:${i*z}px">${ES_MESES[+d.slice(5,7)-1].slice(0,3)} ${d.slice(0,4)}</div>`:'')}).join('');
  return `<div class="es-cal-barra"><button class="btn sm" onclick="document.querySelector('.es-gt-rolar')?.scrollTo({left:${Math.max(0,(hoje-5)*z)},behavior:'smooth'})">Hoje</button>
      <div class="seg"><button class="${z>=30?'on':''}" onclick="state.esGanttZoom='semana';render()">Semana</button><button class="${z<30?'on':''}" onclick="state.esGanttZoom='mes';render()">Mês</button></div><span class="grow"></span><span class="small muted">Barra: da criação da ação até o prazo. ${esc(String(linhas.length))} ação(ões).</span></div>
    <div class="es-gt card"><div class="es-gt-nomes"><div class="es-gt-cab">Nome</div>${linhas.map(a=>`<button type="button" class="es-gt-nome" onclick="abrirAcao('${a.id}')" title="${esc(a.oque)}">${cfg?esIcCs(cfg,esEtapa(a,cfg)):esStIc(stA(a))}<span>${esc(a.oque)}</span></button>`).join('')}</div>
    <div class="es-gt-rolar"><div style="width:${n*z}px;position:relative"><div class="es-gt-cab es-gt-dias${z<30?' mes':''}">${cab}</div>
      <div class="es-gt-hoje" style="left:${hoje*z+z/2}px" title="Hoje"></div>
      ${linhas.map(a=>{const s=Math.min(dia(a.criadaEm&&a.criadaEm<=a.quando?a.criadaEm:a.quando),dia(a.quando))-ini,e=dia(a.quando)-ini,st=cfg?esEtapa(a,cfg):null;
        const cor=cfg?(esHexSt(st?.cor)):{'Atrasada':'#cf3c3c','Em andamento':'#5b4bd5','Não iniciada':'#87909e','Concluída':'#1e8e50','Cancelada':'#adb5bd'}[stA(a)];
        return `<div class="es-gt-linha"><button type="button" class="es-gt-barra${stA(a)==='Atrasada'?' late':''}" style="left:${s*z+2}px;width:${Math.max(z-4,(e-s+1)*z-4)}px;--sc:${cor}" onclick="abrirAcao('${a.id}')" title="${esc(a.oque)}: ${br(a.criadaEm||a.quando)} → ${br(a.quando)} · ${a.pct}%"><i style="width:${a.pct}%"></i><span>${esc(a.oque)}</span></button></div>`}).join('')}
    </div></div></div>`;
}
// Equipe: carga de cada responsável.
function esEquipe(x,as,cfg){
  const ids=[...new Set(as.map(a=>a.quem))].sort((a,b)=>as.filter(y=>y.quem===b&&aberta(y)).length-as.filter(y=>y.quem===a&&aberta(y)).length||(NC(a)||'').localeCompare(NC(b)||''));
  if(!ids.length)return '<div class="card empty">Nenhuma ação nesta lista.</div>';
  return `<div class="es-eq">${ids.map(u=>{const m=as.filter(a=>a.quem===u),ab=m.filter(aberta),atr=ab.filter(a=>stA(a)==='Atrasada').length,conc=m.filter(a=>a.status==='Concluída').length;
    const pct=m.length?Math.round(m.reduce((n,a)=>n+(a.status==='Cancelada'?0:a.pct),0)/Math.max(1,m.filter(a=>a.status!=='Cancelada').length)):0;
    return `<section class="card es-eq-p"><div class="es-eq-topo">${av(u)}<div class="grow"><b>${esc(NC(u))}</b><div class="small muted">${esc(U(u).cargo||'')}</div></div><span class="es-eq-n" title="Em aberto">${ab.length}</span></div>
      <div class="es-eq-num"><span><b>${ab.length}</b> em aberto</span><span class="${atr?'pill-late':''}"><b>${atr}</b> atrasada(s)</span><span><b>${conc}</b> concluída(s)</span></div>
      <div class="es-prog">${bar(pct,atr?HEX.red:'')}<span class="small">${pct}%</span></div>
      <div class="es-eq-lista">${ab.sort((a,b)=>a.quando.localeCompare(b.quando)).map(a=>`<button type="button" onclick="abrirAcao('${a.id}')">${cfg?esIcCs(cfg,esEtapa(a,cfg)):esStIc(stA(a))}<span class="grow">${esc(a.oque)}</span><span class="small ${stA(a)==='Atrasada'?'pill-late':'muted'}">${br(a.quando)}</span></button>`).join('')||'<div class="small muted">Nada em aberto.</div>'}</div></section>`}).join('')}</div>`;
}

function esAddLinha(x,g,preset,ncols,cfg){
  const q=state.esQa;
  const ic=cfg?esIcCs(cfg,preset.etapa?esTodosSt(cfg).find(s=>s.id===preset.etapa):null):esStIc(preset.status||'Não iniciada');
  if(q?.lista===x.id&&q.g===g.k&&!q.quadro)return `<tr class="es-add-form"><td colspan="${ncols}"><form onsubmit="event.preventDefault();esAdicionarRapido('${x.id}')" class="es-qa">
    <span class="es-st-ic" aria-hidden="true">${ic}</span>
    <input id="esQaO" placeholder="Nome da ação (tecle Enter)" maxlength="300" value="${esc(q.oque||'')}" oninput="state.esQa.oque=this.value" onkeydown="if(event.key==='Escape'){state.esQa=null;render()}">
    <select id="esQaQ" aria-label="Responsável" onchange="state.esQa.quem=this.value">${optU(q.quem||ME().id)}</select>
    <input id="esQaD" type="date" aria-label="Prazo" value="${q.quando||D(7)}" onchange="state.esQa.quando=this.value">
    <button class="btn sm" type="button" onclick="state.esQa=null;render()">Cancelar</button><button class="btn es-escuro sm" type="submit">Salvar ↵</button></form></td></tr>`;
  return `<tr class="es-add"><td colspan="${ncols}"><button type="button" onclick='esAbrirQa(${JSON.stringify(x.id)},${esc(JSON.stringify(g.k))},${esc(JSON.stringify(preset))})'>+ Adicionar ação</button></td></tr>`;
}
function esAbrirQa(lid,k,preset,quadro){esFecharPop();const q=state.esQa;state.esQa={lista:lid,g:k,preset,quadro:!!quadro,quem:preset.quem||q?.quem,quando:q?.quando};(state.esGrupos||={})[lid+'|'+k]=false;render();document.getElementById('esQaO')?.focus()}

function esVerLista(x){
  const agg=x.tipo!=='lista',listasAgg=agg?esListasDe(x):null;
  const todas=agg?listasAgg.flatMap(l=>esAcoesLista(l.id)):esAcoesLista(x.id),q=(state.esBusca||'').trim().toLowerCase();
  const v=esVis(x.id);
  const as=todas.filter(a=>(!q||a.oque.toLowerCase().includes(q)||U(a.quem).nome.toLowerCase().includes(q)||(a.etiquetas||[]).some(t=>t.toLowerCase().includes(q)))&&esPassaQuem(a,v));
  const docs=agg?[]:esDocsDe(x),visoes=esVisoesDe(x),modo=visoes.includes(state.esModo)?state.esModo:'lista';
  // Na visão do espaço/pasta não se cria ação (ela precisa de uma lista); muda status, abre e edita normalmente.
  const pode=!agg&&canEdit()&&esEscreveEm(x);
  const restrito=ME().perfil==='Membro';
  const fonte=esFonteSt(x),mistos=agg&&!listasAgg.every(l=>esFonteSt(l)===fonte),cfg=mistos?null:esCfgSt(x);
  const cols0=esColsVisiveis(v,x),cols=agg?['lista',...cols0.filter(c=>c!=='lista')]:cols0,n=cols.length+1;
  const abas=agg?esAbasConteiner(x,modo):visoes.map(k=>esAba(k,ES_VISOES_TODAS[k][0],ES_VISOES_TODAS[k][1],modo,`state.esModo='${k}';render()`)).join('')+`<button type="button" class="es-aba-mais" onclick="esMenuVisoes('${x.id}',event)" title="Adicionar visualização">+ Visualização</button>`;
  let corpo='';
  if(modo==='lista'){
    const ordenadas=esOrdenar(as,v,cfg);
    let grupos=esGruposLista(x,ordenadas,v,cfg,pode).map(g=>{
      if(!g.it.length&&!g.add)return '';
      const fechado=g.cab&&esGrupoFechado(x.id,g.k,g.fechadoPadrao);
      const kj=esc(JSON.stringify(g.k));
      let linhas=g.it.map(a=>esLinhaAcao(a,cols,cfg,v)).join('');
      if(v.sub==='separar')linhas=g.it.map(a=>esLinhaAcao(a,cols,cfg,v)+CK(a).filter(i=>!i.feita&&(!v.quem.length||v.quem.includes(i.resp)||(v.quem.includes('eu')&&i.resp===ME().id))).map(i=>esLinhaSub(a,i,cols,true)).join('')).join('');
      return `<tbody class="es-grupo">${g.cab?`<tr class="es-grupo-topo"><td colspan="${n}"><div class="es-grupo-cab"><button type="button" class="es-grupo-bt" aria-expanded="${!fechado}" onclick='esAlternarGrupo(${JSON.stringify(x.id)},${kj},${!!g.fechadoPadrao})'><span class="es-seta-g${fechado?'':' aberta'}" aria-hidden="true">▸</span>${g.cab}<span class="muted small">${g.it.length}</span></button>
        <button type="button" class="es-grupo-mais" title="Opções do grupo" aria-label="Opções do grupo" onclick='esMenuGrupo(${JSON.stringify(x.id)},${kj},${!!g.fechadoPadrao},event)'>⋯</button>${g.add?`<button type="button" class="es-grupo-mais" title="Adicionar ação neste grupo" aria-label="Adicionar ação neste grupo" onclick='esAbrirQa(${JSON.stringify(x.id)},${kj},${esc(JSON.stringify(g.add))})'>+</button>`:''}</div></td></tr>`:''}
        ${fechado?'':linhas+(g.add?esAddLinha(x,g,g.add,n,cfg):'')+esLinhaCalc(g.it,cols,v,cfg)}</tbody>`}).join('');
    // 1.34.0: "+ Novo status" abaixo dos grupos (como o "Adicionar novo grupo" do ClickUp).
    if(!agg&&v.grupo==='status'&&x.gerir&&canEdit())grupos+=esLinhaNovoSt(x,n);
    corpo=`<div class="card es-tabela es-grupos"><button type="button" class="es-th-mais" onclick="state.esCampos=state.esCampos==='${x.id}'?null:'${x.id}';render()" title="Explorar campos e colunas" aria-label="Explorar campos e colunas">⊕</button><table data-livre><thead><tr>${esTh(x.id,'nome',v)}${cols.map(c=>esTh(x.id,c,v)).join('')}</tr></thead>${grupos||`<tbody><tr><td colspan="${n}" class="empty">${todas.length?'Nenhuma ação com esses filtros.':agg?'Nenhuma ação nas listas daqui.':'Nenhuma ação nesta lista.'}</td></tr></tbody>`}</table></div>`;
  }else if(modo==='quadro')corpo=esQuadro(x,as,cfg,pode);
  else if(modo==='calendario')corpo=esCalendario(x,as,cfg,pode);
  else if(modo==='gantt')corpo=esGantt(x,as,cfg);
  else corpo=esEquipe(x,as,cfg);
  const mudou=esVisMudou(x.id);
  const filtroQuem=v.quem.length;
  const barra=`<div class="es-barra-lista">
    <div class="es-barra-esq">${modo==='lista'?`<button type="button" class="es-chip es-chip-g" onclick="esMenuAgrupar('${x.id}',event)" title="Agrupar">≋ ${v.grupo==='nenhum'?'Sem grupos':v.grupo==='status'?'Status':ES_COLS[v.grupo].t}</button><button type="button" class="es-chip" onclick="esMenuSub('${x.id}',event)" title="Mostrar subações">⑂ ${v.sub==='recolhidas'?'Subações':v.sub==='expandidas'?'Subações expandidas':'Subações separadas'}</button>`:''}
      <button type="button" class="es-chip" onclick="esEditarStatus('${(fonte||x).id}')" title="Editar os status">◎ ${cfg?(fonte===x?'Status personalizados':'Status de '+esc(fonte.nome)):'Status do painel'}</button>
      ${docs.map(d=>`<button type="button" class="es-chip" onclick="esAbrir('${d.id}')">📄 ${esc(d.nome)}</button>`).join('')}</div>
    <div class="es-barra-dir">${mudou?`<span class="es-salvar-vis">${agg?'<span class="small" style="padding:0 6px">Arrumação só sua</span>':`<button type="button" onclick="esSalvarVis('${x.id}')" ${x.gerir?'':'disabled title="Só quem criou a lista, o dono do espaço ou um administrador salva para todos"'}>Salvar visualização</button>`}<button type="button" onclick="esDescartarVis('${x.id}')" title="Descartar as mudanças" aria-label="Descartar as mudanças">×</button></span>`:''}
      ${modo==='lista'?`<button type="button" class="es-ic-bt${state.esCampos===x.id?' on':''}" onclick="state.esCampos=state.esCampos==='${x.id}'?null:'${x.id}';render()" title="Campos" aria-label="Campos">▥</button>`:''}
      <button type="button" class="es-ic-bt${v.fechadas?'':' on'}" onclick="(()=>{const v=esVis('${x.id}');v.fechadas=!v.fechadas;esGuardarVis('${x.id}',v)})()" title="${v.fechadas?'Ocultar concluídas e fechadas':'Mostrar concluídas e fechadas'}" aria-label="${v.fechadas?'Ocultar':'Mostrar'} concluídas e fechadas">✓</button>
      <button type="button" class="es-ic-bt${filtroQuem?' on':''}" onclick="esMenuQuem('${x.id}',event)" title="Filtrar ações por responsável" aria-label="Filtrar ações por responsável">👥${filtroQuem?`<sup>${filtroQuem}</sup>`:''}</button>
      <button type="button" class="es-eu${v.quem.includes('eu')?' on':''}" onclick="esFiltroQuem('${x.id}','eu',${!v.quem.includes('eu')})" title="Só as minhas ações" aria-label="Só as minhas ações">${av(ME().id)}</button>
      <input type="search" class="es-busca-mini" placeholder="🔍 Buscar…" value="${esc(state.esBusca||'')}" oninput="state.esBusca=this.value;agendarFiltro(this)" aria-label="Buscar ação, responsável ou etiqueta">
      ${pode?`<span class="es-novo-split"><button type="button" class="btn es-escuro sm" onclick="esNovaAcao('${x.id}')">+ Ação</button><button type="button" class="btn es-escuro sm" onclick="esMenuNovo('${x.id}',event)" aria-label="Outros tipos" title="Outros tipos">⌄</button></span>`:''}</div></div>`;
  const filtros=[v.quem.length?`👥 ${v.quem.map(u=>u==='eu'?'Eu':esc(NC(u))).join(', ')}`:'',!v.fechadas?'Sem concluídas/fechadas':'',v.ocultosSt.length?`${v.ocultosSt.length} status oculto(s)`:'',v.ordenar?`Ordenado por ${v.ordenar.col==='nome'?'nome':ES_COLS[v.ordenar.col].t.toLowerCase()}`:''].filter(Boolean);
  return `${esCabecalho(x,abas,agg?'':`<button class="btn" onclick="esCompartilhar('${x.id}')" title="Compartilhar esta lista">↗ Compartilhar</button>`)}
    ${barra}
    <div class="small muted es-resumo-lista">${agg?`Todas as ações de ${listasAgg.length} lista(s) ${x.tipo==='espaco'?'do espaço':'da pasta'}${mistos?' (as listas têm status diferentes; aqui valem os do painel)':''} · `:''}${as.length} ação(ões) · ${todas.filter(aberta).length} em aberto${filtros.length?` · <span class="es-chip-estado">${filtros.join(' · ')} <button type="button" onclick="esDescartarVis('${x.id}')" title="Voltar à visualização salva">×</button></span>`:''}</div>
    <div class="es-lista-corpo${state.esCampos===x.id&&modo==='lista'?' com-campos':''}">${corpo}${state.esCampos===x.id&&modo==='lista'?esPainelCampos(x,v):''}</div>
    ${restrito?'<div class="small muted" style="margin-top:8px">Você vê as ações da lista sob sua responsabilidade, criadas por você ou dos projetos e reuniões de que participa.</div>':''}`;
}
/* ----- Novo status direto na lista (1.34.0) ----- */
// Bloco "Adicionar cor" dos seletores: cor livre (hexadecimal) com o seletor do navegador.
function esAddCorHtml(acao,atual){const hex=/^#[0-9a-f]{6}$/i.test(atual||'')?atual:'#4c5fd5';
  return `<hr><div class="es-add-cor"><span class="es-pop-ic" aria-hidden="true">+</span><label>Adicionar cor <input type="color" value="${hex}" aria-label="Escolher outra cor"></label><button type="button" class="btn sm" onclick="${acao}">Usar</button></div>`}
function esLinhaNovoSt(x,n){
  const e=state.esNovoSt?.lista===x.id?state.esNovoSt:null;
  if(!e)return `<tbody class="es-grupo es-novo-st"><tr><td colspan="${n}"><button type="button" class="es-novo-st-bt" title="Adicionar novo grupo" onclick="state.esNovoSt={lista:'${x.id}',nome:'',cor:'indigo'};render();setTimeout(()=>document.getElementById('esNovoStNome')?.focus())">+ Novo status</button></td></tr></tbody>`;
  return `<tbody class="es-grupo es-novo-st"><tr><td colspan="${n}"><form class="es-novo-st-form" onsubmit="event.preventDefault();esCriarStLista('${x.id}')">
    <button type="button" class="es-novo-st-cor" style="--sc:${esHexSt(e.cor)}" onclick="esCorNovoSt(event)" title="Cor do status" aria-label="Cor do status"></button>
    <input id="esNovoStNome" maxlength="40" placeholder="Nome do status" value="${esc(e.nome)}" oninput="state.esNovoSt.nome=this.value" onkeydown="if(event.key==='Escape'){state.esNovoSt=null;render()}" aria-label="Nome do status">
    <button type="button" class="btn sm" onclick="state.esNovoSt=null;render()">Cancelar</button><button class="btn sm es-escuro">Salvar</button></form>
    <div class="small muted es-novo-st-dica">${esCfgSt(x)&&esFonteSt(x)===x?'Entra como status ativo, no fim da lista.':'A lista passa a ter status próprios (copiados de '+(esFonteSt(x)?esc(esFonteSt(x).nome):'o painel')+') e ganha este novo.'} Enter salva, Esc cancela.</div></td></tr></tbody>`;
}
function esCorNovoSt(ev){
  ev.stopPropagation();const e=state.esNovoSt;if(!e)return;
  esPop('novost',ev.currentTarget,`<div class="es-pop-tit">Cor</div><div class="es-paleta-st">${ES_CORES_ST.map(c=>`<button type="button" class="${e.cor===c?'on':''}" style="--sc:${ES_COR_ST[c]}" aria-label="Cor ${c}" onclick="esDefCorNovoSt('${c}')"></button>`).join('')}</div>${esAddCorHtml(`esDefCorNovoSt(this.previousElementSibling.querySelector('input').value)`,e.cor)}<hr>${esOpPop(`esFecharPop();state.esNovoSt=null;esEditarStatus('${e.lista}')`,'⚙','Configurações avançadas','Ativos, concluídos, fechados e modelos')}`,230);
}
function esDefCorNovoSt(c){esFecharPop();if(!state.esNovoSt)return;state.esNovoSt.cor=c;render();setTimeout(()=>{const i=document.getElementById('esNovoStNome');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}})}
async function esCriarStLista(lid){
  const x=ES(lid),e=state.esNovoSt;if(!x||!e)return;
  const nome=(document.getElementById('esNovoStNome')?.value||e.nome||'').trim().replace(/\s+/g,' ');
  if(!nome)return toast('Dê um nome para o status');
  const proprio=x.status&&esFonteSt(x)===x;
  const base=JSON.parse(JSON.stringify(proprio?x.status:(esCfgSt(x)||ES_ST_PAINEL)));
  base.feitos=base.feitos||[];
  if(base.ativos.concat(base.feitos,base.fechados).some(s=>s.nome.toLowerCase()===nome.toLowerCase()))return toast(`Já existe o status "${nome}"`);
  if(base.ativos.length>=12)return toast('Use até 12 status ativos. Em Configurações avançadas dá para reorganizar.');
  base.ativos.push({id:esIdSt(),nome,cor:e.cor||'indigo'});
  if(!base.feitos.length)delete base.feitos;
  const r=await esEnviar('salvar',{item:{id:x.id,tipo:x.tipo,nome:x.nome,descricao:x.descricao||'',status:base}});if(!r)return;
  state.esNovoSt=null;render();toast(proprio?`Status "${nome}" criado.`:`Status "${nome}" criado. A lista agora tem status próprios.`);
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
function esNovaAcao(lid){esFecharPop();abrirAcao(null,{listaId:lid,quem:ME().id})}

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
  if(state.esSel==='lixeira')return `<div class="es-wrap com-sel">${esArvore()}<section class="es-conteudo">${esLixeira()}</section></div>`;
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
