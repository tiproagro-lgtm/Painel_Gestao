/* Adaptação de interface. Os filtros e os dados continuam nas telas originais. */
const viewportMovel=matchMedia('(max-width: 1023px)');
const filtrosAbertos=new Set();
const colunasAbertas=new Set();
const paginas=new Map();
const numeroCurto=new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1});
const moedaCurta=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',notation:'compact',maximumFractionDigits:1});
let statusKanban='Não iniciada';
let retornoModal=null;
let timerFiltro,timerBusca;

function semBuscasPendentes(){
  clearTimeout(timerBusca);
  clearTimeout(timerFiltro);
  paginas.clear();
}

function agendarBuscaGlobal(valor){
  clearTimeout(timerBusca);
  timerBusca=setTimeout(()=>buscaGlobal(valor),180);
}

function agendarFiltro(campo){
  clearTimeout(timerFiltro);
  const origem=state.view;
  timerFiltro=setTimeout(()=>{
    if(state.view!==origem)return;
    paginas.clear();
    if(campo.isConnected&&document.activeElement===campo)rerenderKeep(campo);
    else render();
  },180);
}

function alternarMenu(aberto,restaurarFoco=true){
  const app=document.querySelector('.app'),btn=document.getElementById('menu-botao');
  if(!app||!btn)return;
  aberto=aberto&&viewportMovel.matches;
  const mudou=app.classList.contains('menu-aberto')!==aberto;
  app.classList.toggle('menu-aberto',aberto);
  btn.setAttribute('aria-expanded',String(aberto));
  const side=document.getElementById('side');
  side.inert=viewportMovel.matches&&!aberto;
  document.querySelector('.menu-sombra').hidden=!aberto;
  document.querySelector('.main').inert=aberto;
  document.body.classList.toggle('menu-bloqueado',aberto);
  if(mudou&&(aberto||restaurarFoco)){
    (aberto?side.querySelector('.fechar-menu'):btn)?.focus({preventScroll:true});
  }
}

viewportMovel.addEventListener('change',()=>alternarMenu(false,false));

function navegarMenu(view){
  go(view);
  const titulo=document.querySelector('#view h1');
  if(titulo){titulo.tabIndex=-1;titulo.focus({preventScroll:true})}
}

function abrirAcessibilidadeModal(){
  const modal=document.getElementById('modal');
  if(!retornoModal)retornoModal=document.activeElement;
  document.querySelector('.app').inert=true;
  document.body.classList.add('modal-aberto');
  adaptarTabelas(modal,'modal:'+state.view);
  rotularControles(modal);
  const foco=(!viewportMovel.matches&&modal.querySelector('[autofocus]'))||modal.querySelector('.x');
  foco?.focus({preventScroll:true});
}

function fecharAcessibilidadeModal(){
  document.body.classList.remove('modal-aberto');
  const app=document.querySelector('.app');
  app.inert=busy;
  const anterior=retornoModal;
  retornoModal=null;
  if(anterior?.isConnected&&!busy)anterior.focus({preventScroll:true});
}

function limitarFoco(event){
  if(event.key!=='Tab')return;
  const root=document.querySelector('#ov.on #modal,.menu-aberto #side');
  if(!root)return;
  const focaveis=[...root.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]')]
    .filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length);
  const primeiro=focaveis[0],ultimo=focaveis.at(-1);
  if(!primeiro)return;
  if(event.shiftKey&&document.activeElement===primeiro){event.preventDefault();ultimo.focus()}
  if(!event.shiftKey&&document.activeElement===ultimo){event.preventDefault();primeiro.focus()}
}

const nomesIcones={'×':'Fechar','✏️':'Editar','✕':'Remover','👁':'Mostrar ou ocultar senha','🔑':'Alterar minha senha',
  '🔔':'Notificações','‹':'Anterior','›':'Próximo','✅':'Concluir'};

function rotularControles(root){
  for(const campo of root.querySelectorAll('input:not([type=hidden]),select,textarea')){
    if(campo.labels?.length||campo.hasAttribute('aria-label'))continue;
    const nome=campo.placeholder||campo.getAttribute('title')||campo.options?.[0]?.text||campo.name;
    if(nome)campo.setAttribute('aria-label',nome);
  }
  root.querySelectorAll('button').forEach(botao=>{
    const texto=botao.textContent.trim();
    if(!botao.hasAttribute('aria-label')){
      const nome=botao.title||nomesIcones[texto];
      if(nome)botao.setAttribute('aria-label',nome);
    }
    if(nomesIcones[texto])botao.classList.add('mobile-icon');
  });
  root.querySelectorAll('a[onclick]:not([href]),div.click[onclick],tr.click[onclick],.kc[onclick],.ev[onclick],.list-item[onclick],.g-bar[onclick],.it[onclick]').forEach(el=>{
    el.tabIndex=0;
    if(el.tagName!=='TR')el.setAttribute('role','button');
  });
}

function controle(texto,classe=''){
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='btn '+classe;
  btn.textContent=texto;
  return btn;
}

function adaptarFiltros(view){
  view.querySelectorAll('.filters').forEach((filtros,i)=>{
    const id='filtros-'+state.view+'-'+i;
    filtros.id=id;
    const btn=controle('Filtros','btn-filtros');
    btn.setAttribute('aria-controls',id);
    const atualizar=()=>{
      const aberto=filtrosAbertos.has(id);
      filtros.classList.toggle('filtros-abertos',aberto);
      btn.setAttribute('aria-expanded',String(aberto));
    };
    btn.onclick=()=>{
      if(filtrosAbertos.has(id))filtrosAbertos.delete(id);else filtrosAbertos.add(id);
      atualizar();
    };
    filtros.before(btn);
    atualizar();
  });
}

function paginar(container,ancora,chave,limite=30){
  const registros=[...container.children];
  if(registros.length<=limite){paginas.delete(chave);return}
  const controles=document.createElement('div');
  controles.className='controles-lista';
  const resumo=document.createElement('span');
  resumo.className='small muted';
  resumo.setAttribute('aria-live','polite');
  const anterior=controle('Anterior','sm'),proxima=controle('Próxima','sm');
  controles.append(resumo,anterior,proxima);
  ancora.after(controles);
  const paginasTotal=Math.ceil(registros.length/limite);
  let pagina=Math.min(paginas.get(chave)||0,paginasTotal-1);
  const mostrar=()=>{
    const inicio=pagina*limite;
    container.replaceChildren(...registros.slice(inicio,inicio+limite));
    resumo.textContent=(inicio+1)+'–'+Math.min(inicio+limite,registros.length)+' de '+registros.length;
    anterior.disabled=pagina===0;
    proxima.disabled=pagina===paginasTotal-1;
    paginas.set(chave,pagina);
  };
  anterior.onclick=()=>{pagina--;mostrar();ancora.scrollIntoView({block:'nearest'});(anterior.disabled?proxima:anterior).focus({preventScroll:true})};
  proxima.onclick=()=>{pagina++;mostrar();ancora.scrollIntoView({block:'nearest'});(proxima.disabled?anterior:proxima).focus({preventScroll:true})};
  mostrar();
}

const colunasSecundarias=new Set(['origem','prioridade','tipo','projeto','organizador','participantes','ata','inicio',
  'ultimo acesso','perfil','vencem 7d','sem reprogramacao']);

function adaptarTabelas(root,escopo){
  root.querySelectorAll('table').forEach((table,i)=>{
    const cab=table.tHead?.rows[0],body=table.tBodies[0];
    if(!cab||!body)return;
    let moldura=table.parentElement;
    if(!moldura.classList.contains('tbl')){
      moldura=document.createElement('div');
      moldura.className='tbl';
      table.before(moldura);
      moldura.append(table);
    }
    moldura.classList.add('tabela-adaptada');
    const chave=escopo+':'+i;
    const cards=body.querySelector('tr.click')&&!table.classList.contains('mgrid');
    moldura.classList.toggle('tabela-em-cards',Boolean(cards));
    const titulos=[...cab.cells].map(cell=>cell.textContent.trim());
    const secundaria=titulos.map((titulo,j)=>j>0&&colunasSecundarias.has(norm(titulo))&&!(cards&&j===1&&titulo==='Reunião'));
    if(cards){
      table.setAttribute('role','table');
      table.tHead.setAttribute('role','rowgroup');
      body.setAttribute('role','rowgroup');
    }
    [...table.rows].forEach(row=>{
      if(cards)row.setAttribute('role','row');
      [...row.cells].forEach((cell,j)=>{
        if(cards)cell.setAttribute('role',cell.tagName==='TH'?'columnheader':'cell');
        if(cell.tagName==='TH')cell.scope='col';
        if(cell.tagName==='TD'&&cell.colSpan===1)cell.dataset.rotulo=titulos[j]||'';
        if(secundaria[j]&&cell.colSpan===1)cell.classList.add('coluna-secundaria');
      });
    });
    if(secundaria.some(Boolean)){
      const btn=controle('','colunas-toggle sm');
      const atualizar=()=>{
        const expandido=colunasAbertas.has(chave);
        moldura.classList.toggle('colunas-completas',expandido);
        btn.textContent=expandido?'Ocultar colunas secundárias':'Mostrar todas as colunas';
        btn.setAttribute('aria-expanded',String(expandido));
      };
      btn.onclick=()=>{if(colunasAbertas.has(chave))colunasAbertas.delete(chave);else colunasAbertas.add(chave);atualizar()};
      moldura.before(btn);atualizar();
    }
    paginar(body,moldura,chave);
  });
}

function valorAbreviado(completo,curto){
  return `<span class="valor-responsivo"><span class="valor-completo">${esc(completo)}</span><button type="button" class="valor-curto" aria-label="Mostrar valor completo: ${esc(completo)}" aria-expanded="false" data-curto="${esc(curto)}" data-completo="${esc(completo)}" onclick="alternarValor(event,this)">${esc(curto)}</button></span>`;
}

function alternarValor(event,botao){
  event.stopPropagation();
  const expandido=botao.getAttribute('aria-expanded')==='true';
  botao.setAttribute('aria-expanded',String(!expandido));
  botao.textContent=expandido?botao.dataset.curto:botao.dataset.completo;
}

function adaptarKanban(view){
  const kanban=view.querySelector('.kanban');
  if(!kanban)return;
  const colunas=[...kanban.querySelectorAll('.col')];
  const label=document.createElement('label');
  label.className='f kanban-seletor';
  label.textContent='Status do quadro';
  const seletor=document.createElement('select');
  colunas.forEach(coluna=>{
    const status=coluna.dataset.col;
    seletor.add(new Option(status+' · '+coluna.querySelectorAll('.kc').length,status));
    for(const card of coluna.querySelectorAll('.kc')){
      const acao=AC(card.dataset.id);
      if(!canEditAcao(acao))continue;
      const mover=document.createElement('select');
      mover.className='kc-mover';
      mover.setAttribute('aria-label','Alterar status da ação');
      mover.add(new Option('Alterar status…',''));
      ST_ACAO.filter(item=>item!==status).forEach(item=>mover.add(new Option(item,item)));
      mover.onclick=event=>event.stopPropagation();
      mover.onchange=()=>{if(mover.value)moverAcao(acao.id,mover.value)};
      card.append(mover);
    }
    const lista=document.createElement('div');
    lista.append(...coluna.querySelectorAll('.kc'));
    coluna.append(lista);
    paginar(lista,lista,'kanban:'+status,30);
  });
  seletor.value=statusKanban;
  const atualizar=()=>{
    statusKanban=seletor.value;
    colunas.forEach(coluna=>coluna.classList.toggle('col-selecionada',coluna.dataset.col===statusKanban));
  };
  seletor.onchange=atualizar;
  label.append(seletor);
  kanban.before(label);atualizar();
}

function adaptarAgenda(view){
  const calendario=view.querySelector('.cal-desktop');
  if(!calendario)return;
  const agenda=document.createElement('div');
  agenda.className='cal-agenda';
  for(const dia of calendario.querySelectorAll('[data-dia]')){
    const eventos=dia.querySelectorAll('.ev');
    if(!eventos.length)continue;
    const card=document.createElement('section'),titulo=document.createElement('h2');
    card.className='card';
    titulo.textContent=br(dia.dataset.dia);
    card.append(titulo,...[...eventos].map(evento=>evento.cloneNode(true)));
    agenda.append(card);
  }
  if(!agenda.children.length)agenda.textContent='Nenhum compromisso neste mês.';
  calendario.after(agenda);
}

function adaptarTela(view){
  adaptarFiltros(view);
  adaptarKanban(view);
  adaptarAgenda(view);
  rotularControles(view);
  view.querySelectorAll('.kpi .v').forEach(el=>{
    const original=el.textContent.trim();
    if(/^\d{4,}$/.test(original))el.innerHTML=valorAbreviado(original,numeroCurto.format(Number(original)));
  });
  adaptarTabelas(view,state.view+':'+state.tab+':'+state.reuTab);
  view.querySelectorAll('[data-lista]').forEach((el,i)=>paginar(el,el,state.view+':cards:'+i));
  rotularControles(document.querySelector('.top'));
  if(!document.querySelector('.app').classList.contains('menu-aberto'))alternarMenu(false,false);
}

document.addEventListener('keydown',event=>{
  limitarFoco(event);
  if(event.key==='Escape'&&document.querySelector('.menu-aberto'))alternarMenu(false);
  if((event.key==='Enter'||event.key===' ')&&event.target.matches('[tabindex="0"][onclick]:not(button,input,select,textarea)')){
    event.preventDefault();event.target.click();
  }
});
document.addEventListener('change',event=>{
  if(event.target.closest('.filters'))paginas.clear();
},true);
