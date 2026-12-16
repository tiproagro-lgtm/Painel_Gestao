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
  // Pelo menu, as abas sempre abrem com o filtro padrão (projetos ativos, ações em aberto)
  if(view==='projetos')state.fp=filtroPadraoProjetos();
  if(view==='acoes')state.f=filtroPadraoAcoes();
  go(view);
  const titulo=document.querySelector('#view h1');
  if(titulo){titulo.tabIndex=-1;titulo.focus({preventScroll:true})}
}

function abrirAcessibilidadeModal(){
  const modal=document.getElementById('modal');
  adaptarAbas(modal);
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
    const ativos=[...filtros.querySelectorAll('input,select')].filter(campo=>campo.type!=='checkbox'&&campo.value!=='');
    if(!ativos.length)return;
    btn.textContent='Filtros ('+ativos.length+')';
    btn.classList.add('filtros-ativos');
    const chips=document.createElement('div');
    chips.className='chips-filtro oculto-desktop';
    for(const campo of ativos){
      const texto=campo.tagName==='SELECT'?campo.selectedOptions[0]?.text:'“'+campo.value+'”';
      const chip=controle(texto+' ✕','sm chip-filtro');
      chip.setAttribute('aria-label','Remover filtro '+texto);
      chip.onclick=()=>{
        campo.value='';
        campo.dispatchEvent(new Event('input',{bubbles:true}));
        campo.dispatchEvent(new Event('change',{bubbles:true}));
        if(campo.tagName!=='SELECT'){clearTimeout(timerFiltro);paginas.clear();render()}
      };
      chips.append(chip);
    }
    filtros.before(chips);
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
    if(!cab||!body||table.hasAttribute('data-livre'))return;
    let moldura=table.parentElement;
    if(!moldura.classList.contains('tbl')){
      moldura=document.createElement('div');
      moldura.className='tbl';
      table.before(moldura);
      moldura.append(table);
    }
    moldura.classList.add('tabela-adaptada');
    const chave=escopo+':'+i;
    const cardsFixos=table.hasAttribute('data-cards');
    const cards=(cardsFixos||body.querySelector('tr.click'))&&!table.classList.contains('mgrid');
    moldura.classList.toggle('tabela-em-cards',Boolean(cards)&&!cardsFixos);
    moldura.classList.toggle('cartoes-fixos',Boolean(cards)&&cardsFixos);
    const titulos=[...cab.cells].map(cell=>cell.textContent.trim());
    const secundaria=titulos.map((titulo,j)=>!cardsFixos&&j>0&&colunasSecundarias.has(norm(titulo))&&!(cards&&j===1&&titulo==='Reunião'));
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
  const seletor=document.createElement('div');
  seletor.className='kanban-seletor chips-rolagem';
  seletor.setAttribute('role','group');
  seletor.setAttribute('aria-label','Status do quadro');
  colunas.forEach(coluna=>{
    const status=coluna.dataset.col;
    const chip=controle(status+' · '+coluna.querySelectorAll('.kc').length,'chip-status');
    chip.dataset.status=status;
    chip.onclick=()=>atualizar(status);
    seletor.append(chip);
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
  function atualizar(status){
    statusKanban=status;
    colunas.forEach(coluna=>coluna.classList.toggle('col-selecionada',coluna.dataset.col===statusKanban));
    seletor.querySelectorAll('.chip-status').forEach(chip=>chip.setAttribute('aria-pressed',String(chip.dataset.status===statusKanban)));
  }
  kanban.before(seletor);atualizar(statusKanban);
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
    titulo.textContent=dataAgenda(dia.dataset.dia);
    card.append(titulo,...[...eventos].map(evento=>evento.cloneNode(true)));
    agenda.append(card);
  }
  if(!agenda.children.length)agenda.textContent='Nenhum compromisso neste mês.';
  calendario.after(agenda);
}

function adaptarTela(view){
  adaptarCabecalho(view);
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
  adaptarAbas(view);
  adaptarMetas(view);
  rotularControles(document.querySelector('.top'));
  atualizarTitulo(view);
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

/* Navegação móvel: título, busca, barra inferior, conta */
const TITULOS={projeto:'Projetos',departamento:'Departamentos',reuniao:'Reuniões',usuarios:'Usuários',monitoramento:'Monitoramento',balanco:'Balanço',busca:'Busca',metas:'Metas'};
function atualizarTitulo(view){
  const nome=TITULOS[state.view]||(NAV.find(([k])=>k===state.view)||[])[2]||'';
  const alvo=document.getElementById('top-titulo');
  if(alvo)alvo.textContent=nome;
  if(state.view==='busca')alternarBusca(true,false);
  else if(document.activeElement?.id!=='gsearch')alternarBusca(false,false);
}

function alternarBusca(aberta,focar=true){
  const top=document.querySelector('.top'),btn=document.getElementById('busca-botao');
  if(!top||!btn)return;
  if(aberta===undefined)aberta=!top.classList.contains('busca-aberta');
  top.classList.toggle('busca-aberta',aberta);
  btn.setAttribute('aria-expanded',String(aberta));
  btn.setAttribute('aria-label',aberta?'Fechar busca':'Abrir busca');
  if(aberta&&focar)document.getElementById('gsearch').focus();
}

const ATALHOS=[['dashboard','📊','Início'],['minhas','👤','Minhas ações'],['reunioes','🗓️','Reuniões'],['metas','🎯','Metas']];
function renderBarraInferior(){
  const barra=document.getElementById('barra-inferior');
  if(!barra)return;
  const atual={projeto:'projetos',reuniao:'reunioes'}[state.view]||state.view;
  const atrasadas=db.acoes.filter(a=>a.quem===ME().id&&stA(a)==='Atrasada').length;
  const noMenu=!ATALHOS.some(([k])=>k===atual);
  barra.innerHTML=ATALHOS.map(([k,i,t])=>`<button type="button" class="${atual===k?'on':''}" ${atual===k?'aria-current="page"':''} onclick="navegarMenu('${k}')"><span class="icone" aria-hidden="true">${i}${k==='minhas'&&atrasadas?`<span class="cnt">${atrasadas}</span>`:''}</span><span>${t}</span></button>`).join('')+
    `<button type="button" class="${noMenu?'on':''}" onclick="alternarMenu(true)" aria-label="Mais opções do menu"><span class="icone" aria-hidden="true">☰</span><span>Mais</span></button>`;
}

function fecharMenusSuspensos(excecao){
  document.querySelectorAll('details.menu-conta[open],details.mais-acoes[open]').forEach(menu=>{if(menu!==excecao)menu.open=false});
}
document.addEventListener('click',event=>fecharMenusSuspensos(event.target.closest('details')));
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const aberto=document.querySelector('details.menu-conta[open],details.mais-acoes[open]');
  if(aberto){aberto.open=false;aberto.querySelector('summary').focus()}
});

/* Cabeçalho das telas: ação principal flutuante, ações secundárias em menu, períodos sem quebra */
function adaptarCabecalho(view){
  const head=view.querySelector('.head');
  if(!head)return;
  const seta=botao=>botao?.tagName==='BUTTON'&&['‹','›'].includes(botao.textContent.trim());
  head.querySelectorAll(':scope>button').forEach(botao=>{
    const meio=botao.nextElementSibling,fim=meio?.nextElementSibling;
    if(botao.textContent.trim()!=='‹'||meio?.tagName!=='B'||!seta(fim))return;
    const grupo=document.createElement('span');
    grupo.className='navegador-periodo';
    botao.before(grupo);
    grupo.append(botao,meio,fim);
  });
  const principal=[...head.querySelectorAll(':scope>.btn.pri')].find(botao=>botao.textContent.trim().startsWith('+'));
  if(principal){
    principal.classList.add('acao-flutuante');
    const texto=principal.textContent.trim();
    principal.setAttribute('aria-label',texto.replace(/^\+\s*/,''));
    principal.innerHTML=`<span aria-hidden="true">+</span><span class="fab-texto" aria-hidden="true">${esc(texto.replace(/^\+\s*/,''))}</span>`;
    atualizarFab();
  }
  const secundarias=[...head.querySelectorAll(':scope>button.btn:not(.pri)')].filter(botao=>!seta(botao)&&botao.textContent.trim()!=='Hoje');
  if(secundarias.length<2)return;
  const menu=document.createElement('details');
  menu.className='mais-acoes oculto-desktop';
  menu.innerHTML='<summary class="btn">⋯ Mais ações</summary>';
  const lista=document.createElement('div');
  lista.className='menu-suspenso';
  lista.setAttribute('role','menu');
  for(const botao of secundarias){
    const copia=botao.cloneNode(true);
    copia.setAttribute('role','menuitem');
    copia.addEventListener('click',()=>{menu.open=false});
    lista.append(copia);
    botao.classList.add('oculto-movel');
  }
  menu.append(lista);
  head.append(menu);
}

/* Abas com rolagem: sinaliza o conteúdo escondido e mostra a aba ativa */
function adaptarAbas(root){
  root.querySelectorAll('.tabs').forEach(abas=>{
    const marcar=()=>{
      const resto=abas.scrollWidth-abas.clientWidth;
      abas.classList.toggle('tem-antes',abas.scrollLeft>4);
      abas.classList.toggle('tem-depois',resto-abas.scrollLeft>4);
    };
    abas.addEventListener('scroll',marcar,{passive:true});
    const ativa=abas.querySelector('.on');
    if(ativa&&abas.scrollWidth>abas.clientWidth)abas.scrollLeft=ativa.offsetLeft-(abas.clientWidth-ativa.offsetWidth)/2;
    requestAnimationFrame(marcar);
  });
}

/* Matriz de metas: começa no mês atual no celular */
function adaptarMetas(view){
  if(!viewportMovel.matches)return;
  const atual=view.querySelector('.mgrid thead th[style*="--brand"]');
  const moldura=atual?.closest('.tabela-adaptada');
  if(!moldura)return;
  const primeira=moldura.querySelector('thead th');
  requestAnimationFrame(()=>{moldura.scrollLeft=Math.max(0,atual.offsetLeft-primeira.offsetWidth-8)});
}

const SEMANA=['dom','seg','ter','qua','qui','sex','sáb'],MESES_CURTOS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function dataAgenda(iso){
  const data=parse(iso);
  const texto=SEMANA[data.getDay()]+', '+data.getDate()+' '+MESES_CURTOS[data.getMonth()];
  return iso===HOJE?'Hoje · '+texto:texto;
}

function definirPct(valor){
  const campo=document.querySelector('#fa [name=pct]');
  if(!campo)return;
  campo.value=valor;
  document.getElementById('pctV').textContent=valor+'%';
}

/* Toque em avatar mostra o nome, já que o title não aparece em telas de toque */
document.addEventListener('click',event=>{
  const avatar=event.target.closest('.av[title]');
  if(!avatar||!matchMedia('(pointer:coarse)').matches)return;
  if(avatar.closest('.menu-conta summary,.chip,.lg-box'))return;
  const vizinho=avatar.nextElementSibling;
  if(vizinho&&vizinho.textContent.trim()===avatar.title)return;
  const grupo=avatar.parentElement.querySelectorAll(':scope>.av[title]');
  const nomes=[...(grupo.length>1?grupo:[avatar])].map(item=>item.title);
  event.stopPropagation();
  toast(nomes.join(', '));
},true);

/* Botão flutuante: recolhe para um círculo "+" ao rolar para baixo e volta ao rolar para cima ou no topo */
let ultimaRolagem=0;
function atualizarFab(){
  const fab=document.querySelector('.acao-flutuante');
  if(!fab)return;
  const y=window.scrollY,fim=y+innerHeight>=document.documentElement.scrollHeight-8;
  const compacto=y>80&&(y>ultimaRolagem||fim);
  if(Math.abs(y-ultimaRolagem)>6||y<=80||fim){fab.classList.toggle('fab-compacto',compacto);ultimaRolagem=y}
}
addEventListener('scroll',atualizarFab,{passive:true});

/* 1.37.0: largura do menu lateral (arraste a borda; duplo clique volta ao padrão). Fica guardada neste navegador. */
(function(){
  const MIN=220,MAX=420,raiz=document.documentElement;
  let salvo=+localStorage.getItem('sideW')||0;
  if(salvo)raiz.style.setProperty('--side-w',Math.min(MAX,Math.max(MIN,salvo))+'px');
  const al=document.createElement('div');al.className='side-ajuste';al.title='Arraste para mudar a largura do menu (duplo clique volta ao padrão)';al.setAttribute('aria-hidden','true');
  const medir=()=>{const sd=document.getElementById('side'),vis=!!(sd&&sd.offsetParent!==null&&sd.getBoundingClientRect().width>0&&sd.childElementCount);al.hidden=!vis;if(vis)raiz.style.setProperty('--side-w-px',sd.getBoundingClientRect().right+'px')};
  const iniciar=()=>{document.body.appendChild(al);medir()};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
  addEventListener('resize',medir);setInterval(medir,1500);
  al.addEventListener('pointerdown',e=>{e.preventDefault();al.setPointerCapture(e.pointerId);al.classList.add('on');document.body.classList.add('side-arrastando');
    const mover=ev=>{const w=Math.round(Math.min(MAX,Math.max(MIN,ev.clientX)));raiz.style.setProperty('--side-w',w+'px');raiz.style.setProperty('--side-w-px',w+'px');salvo=w};
    const fim=()=>{al.classList.remove('on');document.body.classList.remove('side-arrastando');al.removeEventListener('pointermove',mover);al.removeEventListener('pointerup',fim);if(salvo)localStorage.setItem('sideW',salvo);medir()};
    al.addEventListener('pointermove',mover);al.addEventListener('pointerup',fim)});
  al.addEventListener('dblclick',()=>{localStorage.removeItem('sideW');salvo=0;raiz.style.removeProperty('--side-w');setTimeout(medir,30)});
})();
