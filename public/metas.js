import { resultadoMeta } from './meta-status.js';

const MT=id=>db.metas.find(m=>m.id===id);
const mKey=(y,m)=>y+'-'+String(m+1).padStart(2,'0');
const MES_ATUAL=mKey(TODAY.getFullYear(),TODAY.getMonth());
const numBR=v=>v===''||v==null||isNaN(v)?'—':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:2});
function parseNum(value){
  const raw=String(value??'').trim();
  if(!raw)return '';
  const valid=raw.includes(',')
    ? /^[+-]?(?:\d*|\d{1,3}(?:\.\d{3})+),\d+$/.test(raw)
    : /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw);
  const number=Number(raw.includes(',')?raw.replaceAll('.','').replace(',','.'):raw);
  return valid&&Number.isFinite(number)&&Math.abs(number)<=1e12?number:NaN;
}
const POLAR={maior:'maior é melhor',menor:'menor é melhor',igual:'igual à meta'};
function prazoLanc(k){const[y,m]=k.split('-').map(Number);return fmt(new Date(y,m,10))}
function etapaInfo(mt,k){
  const steps=mt.etapas;
  if(!steps.length)return null;
  const value=mt.valores[k]||{}, progress=value.etapas||{};
  const completed=steps.filter(step=>progress[step.id]?.feita);
  const todas=completed.length===steps.length;
  const concl=todas&&value.real!==''&&value.real!=null;
  const dates=[value.lancadoEm,...completed.map(step=>progress[step.id].data)].filter(Boolean).sort();
  return {n:steps.length,f:completed.length,pend:steps.length-completed.length,todas,concl,data:dates.at(-1)||''};
}
function blocoEtapas(mt,k,pode){const es=mt.etapas||[];if(!es.length)return '';const v=mt.valores[k]||{};const st=v.etapas||{};const inf=etapaInfo(mt,k);
  return `<div class="etp"><div class="etp-h"><b>ETAPAS PARA CONCLUIR O MÊS</b><div class="bar" style="flex:1;max-width:220px"><i id="etBar" style="width:${inf.f/inf.n*100}%;background:var(--green)"></i></div><b id="etCnt">${inf.f}/${inf.n}</b></div>
   ${es.map(e=>{const x=st[e.id]||{};return `<div class="etp-r ${x.feita?'ok':''}" id="etr_${e.id}"><label style="display:flex;gap:10px;align-items:flex-start;flex:1;cursor:pointer"><input type="checkbox" id="et_${e.id}" ${x.feita?'checked':''} ${pode?'':'disabled'} onchange="marcarEtapa('${e.id}',this.checked,${es.length})" style="margin-top:3px;width:16px;height:16px"><span class="etp-n">${esc(e.nome)}</span></label>
     <span class="etp-d">${x.feita?`<span class="badge b-green">Concluída em ${br(x.data)}</span>`:'<span class="badge b-gray">Pendente</span>'}</span>
     <input class="etp-o" id="eo_${e.id}" value="${esc(x.obs||'')}" ${pode?'':'disabled'} placeholder="Observação (opcional): ex. atraso, motivo, dependência…"></div>`}).join('')}
   <div id="etMsg">${msgEtapas(inf)}</div></div>`}
function msgEtapas(inf){
  if(inf.concl)return `<div class="etp-msg ok">✓ Fechamento concluído${inf.data?' em '+br(inf.data):''}. Todas as ${inf.n} etapas foram feitas.</div>`;
  if(inf.todas)return '<div class="etp-msg pend">Todas as etapas foram feitas. Lance o realizado para concluir o mês.</div>';
  return `<div class="etp-msg pend">Faltam ${inf.pend} de ${inf.n} etapa(s) para concluir o mês.</div>`;
}
function marcarEtapa(eid,on,n){const r=document.getElementById('etr_'+eid);r.classList.toggle('ok',on);r.querySelector('.etp-d').innerHTML=on?`<span class="badge b-green">Concluída em ${br(HOJE)}</span>`:'<span class="badge b-gray">Pendente</span>';
  const f=document.querySelectorAll('.etp input[type=checkbox]:checked').length;document.getElementById('etCnt').textContent=f+'/'+n;document.getElementById('etBar').style.width=(f/n*100)+'%';
  const real=document.querySelector('#fcel [name=real]');document.getElementById('etMsg').innerHTML=msgEtapas({n,f,pend:n-f,todas:f===n,concl:f===n&&real&&real.value.trim()!=='',data:HOJE})}
const metaDoMes=(mt,k)=>mt.valores[k]?.meta??'';
function stMeta(mt,k,entry=mt.valores[k]){
  const meta=entry?.meta??'';
  if(meta==='')return 'sem';
  const status=resultadoMeta(meta,entry?.real,mt.polaridade,mt.tolerancia);
  return status||(k<MES_ATUAL?'pend':'fut');
}
const ST_META={ok:['Dentro da meta','green'],alerta:['Na tolerância','amber'],fora:['Fora da meta','red'],pend:['Sem realizado','amber'],fut:['Em aberto','gray'],sem:['Sem meta','gray']};
function podeLancar(mt){return canEdit()&&(isMgr()||mt.responsavel===ME().id)}
const mesesDoAno=year=>MESES.map((_,month)=>mKey(year,month));
function indicadoresVisiveis(ks,f){
  return escMetas().filter(m=>m.ativo&&(!f.area||m.area===f.area)&&
    (!f.quem||m.responsavel===f.quem)&&(!f.minhas||m.responsavel===ME().id)&&
    (!f.sit||ks.some(k=>stMeta(m,k)===f.sit)));
}
function vMetas(){
  const Y=state.metaAno||TODAY.getFullYear();const f=state.fm||{};
  const areas=[...new Set(escMetas().map(m=>m.area).filter(Boolean))].sort();
  const ks=mesesDoAno(Y),ms=indicadoresVisiveis(ks,f);
  const all=ms.flatMap(m=>ks.map(k=>({m,k,s:stMeta(m,k),v:m.valores[k]})));
  const lanc=all.filter(x=>x.v&&x.v.real!==''&&x.v.real!=null);const noPrazo=lanc.filter(x=>x.v.lancadoEm&&x.v.lancadoEm<=prazoLanc(x.k)).length;
  const cnt=s=>all.filter(x=>x.s===s).length;
  const cel=(m,k)=>{const s=stMeta(m,k),v=m.valores[k]||{};const atual=k===MES_ATUAL;
    const bg={ok:'var(--green-s)',alerta:'var(--amber-s)',fora:'var(--red-s)'}[s]||'transparent';const col={ok:'var(--green)',alerta:'var(--amber)',fora:'var(--red)'}[s]||'var(--muted)';
    return `<td style="padding:4px"><button type="button" class="mcell ${atual?'cur':''} ${s==='pend'?'pend':''}" style="background:${bg}" onclick="abrirCelula('${m.id}','${k}')" aria-label="${esc(m.nome)} · ${MESES[Number(k.slice(5))-1]} · ${ST_META[s][0]}" title="${ST_META[s][0]}${v.obs?' · '+esc(v.obs):''}">
      <div style="font-size:16px;font-weight:800;color:${col}">${v.real!==''&&v.real!=null?numBR(v.real):'<span style="font-weight:400;color:var(--muted)">+</span>'}</div>
      <div class="small muted">${numBR(metaDoMes(m,k))}</div>${s==='pend'?'<div class="mtag" style="background:var(--amber-s);color:var(--amber)">sem real.</div>':v.obs&&s!=='ok'?'<div class="mtag">💬 análise</div>':''}${(()=>{const ei=etapaInfo(m,k);if(!ei||k>MES_ATUAL)return '';return ei.concl?'<div class="mtag" style="background:var(--green-s);color:var(--green)">✓ concluído</div>':`<div class="mtag" style="background:var(--amber-s);color:var(--amber)">${ei.pend?ei.pend+' pend.':'lançar real.'}</div>`})()}${db.acoes.some(a=>a.metaId===m.id&&a.metaMes===k)?'<div class="mtag">✅ ação</div>':''}</button></td>`};
  return `<div class="head"><div class="grow"><h1>🎯 Gestão de Metas</h1><div class="muted">Indicadores do departamento: meta x realizado mês a mês</div>${ME().perfil!=='Administrador'?'<div class="small muted metas-acesso-aviso">🔒 Você vê os indicadores do seu departamento / setor e aqueles a que está vinculado.</div>':''}</div>
    ${isMgr()?`<button class="btn pri" onclick="formIndicador()">+ Novo indicador</button>`:''}<button class="btn" onclick="exportarMetas()">⬇️ Excel</button>
    <button class="btn" aria-label="Ano anterior" ${Y<=1000?'disabled':''} onclick="state.metaAno=${Y-1};render()">‹</button><b style="min-width:50px;text-align:center">${Y}</b><button class="btn" aria-label="Próximo ano" ${Y>=9999?'disabled':''} onclick="state.metaAno=${Y+1};render()">›</button></div>
  ${barraVisao()}
  <div class="grid g6" style="margin-bottom:16px">
    ${(()=>{const cs=ms.filter(m=>m.etapas.length).flatMap(m=>ks.filter(k=>k<=MES_ATUAL&&m.valores[k]).map(k=>etapaInfo(m,k)));return `<div class="card kpi green"><div class="l">Fechamentos concluídos</div><div class="v">${cs.filter(x=>x.concl).length}/${cs.length}</div><div class="small muted">meses com todas as etapas feitas</div></div>`})()}
    <div class="card kpi green"><div class="l">Meses na meta</div><div class="v">${cnt('ok')}</div></div>
    <div class="card kpi amber"><div class="l">Na tolerância</div><div class="v">${cnt('alerta')}</div></div>
    <div class="card kpi red"><div class="l">Fora da meta</div><div class="v">${cnt('fora')}</div></div>
    <div class="card kpi amber click" onclick="state.fm=Object.assign(state.fm||{},{sit:'pend'});render()"><div class="l">Meses sem realizado</div><div class="v">${cnt('pend')}</div></div>
    <div class="card kpi"><div class="l">Lançados no prazo</div><div class="v">${lanc.length?Math.round(noPrazo/lanc.length*100):0}%</div><div class="small muted">até o dia 10 do mês seguinte</div></div></div>
  <div class="filters">
    <select onchange="state.fm=Object.assign(state.fm||{},{area:this.value});render()">${opts(areas,f.area,'Todas as áreas')}</select>
    <select onchange="state.fm=Object.assign(state.fm||{},{quem:this.value});render()">${optU(f.quem,'Todos os responsáveis')}</select>
    <select onchange="state.fm=Object.assign(state.fm||{},{sit:this.value});render()"><option value="">Todas as situações</option><option value="fora" ${f.sit==='fora'?'selected':''}>Com mês fora da meta</option><option value="pend" ${f.sit==='pend'?'selected':''}>Com mês sem realizado</option></select>
    <label class="small" style="display:flex;gap:6px;align-items:center;min-width:0"><input type="checkbox" ${f.minhas?'checked':''} onchange="state.fm=Object.assign(state.fm||{},{minhas:this.checked});render()"> Só as minhas metas</label>
    ${f.area||f.quem||f.sit||f.minhas?`<button class="btn sm" onclick="state.fm=null;render()">Limpar filtros</button>`:''}</div>
  <div class="card tbl" style="padding:8px"><table class="mgrid"><thead><tr><th style="min-width:230px">Indicador</th>${ks.map((k,i)=>`<th style="text-align:center;${k===MES_ATUAL?'color:var(--brand)':''}">${MESES[i].slice(0,3)}</th>`).join('')}<th style="text-align:center">Atingimento</th></tr></thead><tbody>
  ${ms.map(m=>{const l=ks.filter(k=>['ok','alerta','fora'].includes(stMeta(m,k)));const ok=l.filter(k=>stMeta(m,k)==='ok').length;const pc=l.length?Math.round(ok/l.length*100):null;
    return `<tr><td style="border-left:4px solid ${HEX[pc===null?'gray':pc>=80?'green':pc>=50?'amber':'red']}"><a style="font-weight:700;color:var(--ink)" onclick="abrirIndicador('${m.id}')">${esc(m.nome)}</a><div class="small muted">${POLAR[m.polaridade]} · ${esc(m.unidade)} · ${esc(m.area||'—')}</div>${(()=>{const ei=etapaInfo(m,MES_ATUAL);return ei&&ei.pend&&Y===TODAY.getFullYear()?`<div class="small" style="color:var(--amber);font-weight:600">${MESES[TODAY.getMonth()].slice(0,3).toUpperCase()}: ${ei.pend} etapa(s) pendente(s)</div>`:''})()}<div class="small" style="margin-top:2px">${pessoa(m.responsavel)}</div><span class="mobile-only small">Atingimento ${pc===null?'—':pc+'%'} · ${ok}/${l.length}</span></td>${ks.map(k=>cel(m,k)).join('')}<td style="text-align:center"><b style="font-size:16px">${pc===null?'—':pc+'%'}</b><div class="small muted">${ok}/${l.length} meses</div></td></tr>`}).join('')||`<tr><td colspan="14" class="empty">Nenhum indicador encontrado.</td></tr>`}</tbody></table></div>
  <div class="legend" style="margin-top:10px"><span><i class="dot" style="background:${HEX.green}"></i>Dentro da meta</span><span><i class="dot" style="background:${HEX.amber}"></i>Na tolerância</span><span><i class="dot" style="background:${HEX.red}"></i>Fora da meta</span><span>Número grande = realizado · número pequeno = meta</span><span>Clique no nome para ver o gráfico; clique numa célula para lançar ou corrigir.</span></div>`;
}
function abrirCelula(id,k){const mt=MT(id);if(!mt)return;const v=mt.valores[k]||{};const[y,mm]=k.split('-').map(Number);const s=stMeta(mt,k);
  const pM=isMgr(),pR=podeLancar(mt);const acs=db.acoes.filter(a=>a.metaId===id&&a.metaMes===k);
  abrirModal(`${esc(mt.nome)} · ${MESES[mm-1]}/${y}`,`<div style="margin:-4px 0 14px">${badge(ST_META[s][0],ST_META[s][1])} <span class="small muted">${POLAR[mt.polaridade]} · unidade: ${esc(mt.unidade)} · tolerância ${numBR(mt.tolerancia||0)}%</span></div>
    <form id="fcel" class="grid g2"><label class="f">Meta do mês (${esc(mt.unidade)})<input name="meta" inputmode="decimal" value="${v.meta??mt.metaPadrao}" ${pM?'':'disabled'}></label>
    <label class="f">Realizado (${esc(mt.unidade)})<input name="real" inputmode="decimal" value="${v.real??''}" ${pR?'':'disabled'} placeholder="Digite o resultado do mês" autofocus></label>
    <label class="f full">Análise do resultado <span class="small muted" style="font-weight:400">(obrigatória quando fica fora da meta: causa e o que será feito)</span><textarea name="obs" ${pR?'':'disabled'} style="min-height:80px">${esc(v.obs||'')}</textarea></label></form>${blocoEtapas(mt,k,pR)}
    ${v.lancadoEm?`<div class="small muted" style="margin-top:8px">Lançado em ${br(v.lancadoEm)} por ${esc(NC(v.por))} · prazo de lançamento: ${br(prazoLanc(k))} ${v.lancadoEm>prazoLanc(k)?'<span class="pill-late">(fora do prazo)</span>':''}</div>`:`<div class="small muted" style="margin-top:8px">Prazo para lançar: ${br(prazoLanc(k))}</div>`}
    ${acs.length?`<h3 style="margin-top:14px">Planos de ação deste mês</h3>${tabelaAcoes(acs,true)}`:''}
    ${!pR?'<div class="small muted" style="margin-top:8px">Somente o responsável pelo indicador ou um gestor pode lançar o realizado.</div>':''}`,
   `${canEdit()?`<button class="btn" style="margin-right:auto" onclick="planoDaMeta('${id}','${k}')">+ Plano de ação</button>`:''}<button class="btn" onclick="fecharModal()">Cancelar</button>${pR||pM?`<button class="btn pri" onclick="salvarCelula('${id}','${k}')">Salvar</button>`:''}`)}
async function salvarCelula(id,k){
  const mt=MT(id);
  if(!mt||!podeLancar(mt))return;
  const o=Object.fromEntries(new FormData(document.getElementById('fcel')));
  const previous=mt.valores[k]||{};
  const meta=o.meta===undefined?(previous.meta??mt.metaPadrao):parseNum(o.meta);
  const real=parseNum(o.real);
  if(Number.isNaN(meta)||Number.isNaN(real))return toast('Use números válidos, como 12,5.');
  const value={...previous,meta,real,obs:o.obs.trim()};
  const status=stMeta(mt,k,value);
  if(status==='fora'&&!value.obs)return toast('Resultado fora da meta. Informe a causa e o que será feito.');
  const change=[];
  if(mt.etapas.length){
    value.etapas={...previous.etapas};
    for(const step of mt.etapas){
      const feita=document.getElementById('et_'+step.id).checked;
      const obs=document.getElementById('eo_'+step.id).value.trim();
      const old=previous.etapas?.[step.id];
      if(!old&&!feita&&!obs)continue;
      value.etapas[step.id]={...old,feita,obs};
      if(Boolean(old?.feita)!==feita)change.push((feita?'✓ ':'✗ ')+step.nome);
      if((old?.obs||'')!==obs)change.push('Observação atualizada em '+step.nome);
    }
  }
  const [year,month]=k.split('-').map(Number),period=MESES[month-1]+'/'+year;
  if(change.length)hist(mt,period+' · '+change.join(' · '));
  hist(mt,period+' · Meta '+numBR(metaDoMes(mt,k))+' → '+numBR(meta)+', realizado '+numBR(previous.real)+' → '+numBR(real));
  mt.valores[k]=value;
  if(!await save())return;
  fecharModal();render();
  const steps=etapaInfo(MT(id),k);
  const result=steps?.concl?'Fechamento concluído':steps?.pend?'Salvo. Faltam '+steps.pend+' etapa(s).':'Lançamento salvo';
  toast(result);
}
function planoDaMeta(id,k){const mt=MT(id);if(!mt)return;const v=mt.valores[k]||{};const[y,mm]=k.split('-').map(Number);
  abrirAcao(null,{origem:mt.projetoId?'Projeto':'Avulsa',quem:mt.responsavel,prioridade:stMeta(mt,k)==='fora'?'Alta':'Média',metaId:id,metaMes:k,projetoId:mt.projetoId||'',
    porque:`Indicador "${mt.nome}" em ${MESES[mm-1]}/${y}: realizado ${numBR(v.real)} ${mt.unidade} x meta ${numBR(metaDoMes(mt,k))} ${mt.unidade}.${v.obs?' Análise: '+v.obs:''}`})}
function graficoMeta(mt,Y){const ks=mesesDoAno(Y),vals=ks.map(k=>({...mt.valores[k],meta:metaDoMes(mt,k)}));
  const nums=vals.flatMap(v=>[v.meta,v.real]).filter(x=>x!==''&&x!=null).map(Number);if(!nums.length)return '<div class="empty">Sem dados.</div>';
  let mn=Math.min(...nums),mx=Math.max(...nums);const pad=(mx-mn)*0.25||Math.abs(mx)*0.1||1;mn=mn<0?mn-pad:Math.max(0,mn-pad);mx=mx+pad;
  const W=720,H=240,L=46,R=10,T=14,B=30,cw=(W-L-R)/12,yy=v=>T+(H-T-B)*(1-(v-mn)/(mx-mn));
  const ticks=[0,1,2,3,4].map(i=>mn+(mx-mn)*i/4);
  const metaPts=vals.map((v,i)=>v.meta!==''&&v.meta!=null?`${L+cw*i+cw/2},${yy(+v.meta)}`:null).filter(Boolean).join(' ');
  return `<div class="grafico-meta"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Meta x realizado">
   ${ticks.map(t=>`<line x1="${L}" x2="${W-R}" y1="${yy(t)}" y2="${yy(t)}" stroke="var(--line)"/><text x="${L-6}" y="${yy(t)+4}" font-size="10" text-anchor="end" fill="var(--muted)">${numBR(+t.toFixed(2))}</text>`).join('')}
   ${vals.map((v,i)=>{if(v.real===''||v.real==null)return '';const s=stMeta(mt,ks[i]);const c=HEX[ST_META[s][1]];const x=L+cw*i+cw*0.2,y0=yy(Math.max(mn,Math.min(mx,0))),y1=yy(+v.real);return `<rect x="${x}" y="${Math.min(y0,y1)}" width="${cw*0.6}" height="${Math.max(1,Math.abs(y0-y1))}" rx="3" fill="${c}" opacity=".85"><title>${MESES[i]}: ${numBR(v.real)} (meta ${numBR(v.meta)})</title></rect><text x="${x+cw*0.3}" y="${y1-4}" font-size="10" text-anchor="middle" fill="var(--ink)">${numBR(v.real)}</text>`}).join('')}
   <polyline points="${metaPts}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 4"/>
   ${ks.map((k,i)=>`<text x="${L+cw*i+cw/2}" y="${H-10}" font-size="11" text-anchor="middle" fill="${k===MES_ATUAL?'var(--brand)':'var(--muted)'}" font-weight="${k===MES_ATUAL?700:400}">${MESES[i].slice(0,3)}</text>`).join('')}</svg>
   <div class="tabela-grafico" aria-label="Valores mensais">${vals.map((v,i)=>{
     const status=stMeta(mt,ks[i]);
     const escala=Math.max(Math.abs(mn),Math.abs(mx),1);
     const tamanho=v.real===''||v.real==null?0:Math.abs(v.real)/escala*100;
     return `<div class="list-item"><b>${MESES[i]}</b><div class="grow"><div class="small">Meta ${numBR(v.meta)} · Realizado ${numBR(v.real)}</div>${tamanho?bar(tamanho,HEX[ST_META[status][1]]):''}</div></div>`;
   }).join('')}</div></div>
   <div class="legend"><span><i class="dot" style="background:${HEX.green}"></i>Realizado na meta</span><span><i class="dot" style="background:${HEX.amber}"></i>Na tolerância</span><span><i class="dot" style="background:${HEX.red}"></i>Fora da meta</span><span class="legenda-meta">- - - Meta</span></div>`}
function abrirIndicador(id){const mt=MT(id);if(!mt)return;const Y=state.metaAno||TODAY.getFullYear();
  const an=Object.entries(mt.valores).filter(([k,v])=>v.obs).sort((a,b)=>b[0].localeCompare(a[0]));const acs=db.acoes.filter(a=>a.metaId===id);
  abrirModal(`🎯 ${esc(mt.nome)}`,`<div class="small muted" style="margin:-4px 0 12px">${esc(mt.descricao||'')}</div>
   <div class="grid g4" style="margin-bottom:12px;gap:10px"><div class="card kpi" style="padding:10px"><div class="l">Responsável</div><div style="margin-top:6px">${pessoa(mt.responsavel)}</div></div><div class="card kpi" style="padding:10px"><div class="l">Polaridade</div><div style="margin-top:6px">${POLAR[mt.polaridade]}</div></div><div class="card kpi" style="padding:10px"><div class="l">Meta padrão</div><div class="v" style="font-size:20px">${numBR(mt.metaPadrao)} <span class="small muted">${esc(mt.unidade)}</span></div></div><div class="card kpi" style="padding:10px"><div class="l">Tolerância</div><div class="v" style="font-size:20px">${numBR(mt.tolerancia||0)}%</div></div></div>
   <h3>Meta x realizado em ${Y}</h3>${graficoMeta(mt,Y)}
   ${(mt.etapas||[]).length?`<h3 style="margin-top:16px">Etapas (${mt.etapas.length}) e observações</h3><div class="small muted" style="margin-bottom:6px">${mt.etapas.map((e,i)=>(i+1)+'. '+esc(e.nome)).join(' · ')}</div>${Object.entries(mt.valores).flatMap(([k,v])=>Object.entries(v.etapas||{}).filter(([eid,x])=>x.obs).map(([eid,x])=>[k,eid,x])).sort((a,b)=>b[0].localeCompare(a[0])).map(([k,eid,x])=>{const[y,mm]=k.split('-').map(Number);return `<div class="list-item small"><b style="min-width:70px">${MESES[mm-1].slice(0,3)}/${y}</b><span class="badge b-gray">${esc((mt.etapas.find(e=>e.id===eid)||{}).nome||'Etapa anterior')}</span><div class="grow">⚠️ ${esc(x.obs)}</div></div>`}).join('')||'<div class="muted small">Nenhuma observação nas etapas.</div>'}`:''}
   <h3 style="margin-top:16px">Análises registradas</h3>${an.length?an.map(([k,v])=>{const[y,mm]=k.split('-').map(Number);return `<div class="list-item small" style="align-items:flex-start"><b style="min-width:70px">${MESES[mm-1].slice(0,3)}/${y}</b>${badge(ST_META[stMeta(mt,k)][0],ST_META[stMeta(mt,k)][1])}<div class="grow">${esc(v.obs)}</div></div>`}).join(''):'<div class="muted small">Nenhuma análise registrada.</div>'}
   <h3 style="margin-top:16px">Planos de ação ligados a esta meta (${acs.length})</h3>${acs.length?tabelaAcoes(acs,true):'<div class="muted small">Nenhum plano de ação.</div>'}
   <h3 style="margin-top:16px">Pessoas vinculadas (${(mt.vinculados||[]).length})</h3><div class="small muted" style="margin-bottom:6px">${textoAcesso(mt.area,mt.responsavel,mt.criadoPor)}</div>${listaVinculados(mt)}
   <h3 style="margin-top:16px">Histórico</h3>${timeline((mt.historico||[]).slice(0,10))}`,
   `${isMgr()?`<button class="btn" style="margin-right:auto" onclick="formIndicador('${id}')">✏️ Editar indicador</button>`:''}${isMgr()&&podeVincular(mt)?`<button class="btn" onclick="formIndicador('${id}','acesso')">👥 Vincular pessoas</button>`:''}${canEdit()?`<button class="btn" onclick="planoDaMeta('${id}','${MES_ATUAL}')">+ Plano de ação</button>`:''}<button class="btn pri" onclick="fecharModal()">Fechar</button>`)}
const UNIDADES=[['%','Percentual (%)'],['dias','Dias'],['h','Horas (h)'],['qtde','Quantidade (qtde)'],['un','Unidades (un)'],['R$','Reais (R$)'],['t','Toneladas (t)'],['t/h','Toneladas por hora (t/h)']];
const TOLERANCIAS=[0,2,5,10,15,20];
const MODELOS_IND=[
  {id:'pct',ic:'📊',nome:'Percentual',unidade:'%',polaridade:'maior',tolerancia:5,exNome:'Índice de satisfação dos clientes',exForm:'clientes satisfeitos ÷ clientes pesquisados × 100'},
  {id:'prazo',ic:'⏱️',nome:'Prazo em dias',unidade:'dias',polaridade:'menor',tolerancia:10,exNome:'Prazo de fechamento contábil',exForm:'dias úteis entre o fim do mês e o fechamento'},
  {id:'receita',ic:'💰',nome:'Receita (R$)',unidade:'R$',polaridade:'maior',tolerancia:5,exNome:'Faturamento mensal',exForm:'soma das notas emitidas no mês'},
  {id:'custo',ic:'📉',nome:'Custo (R$)',unidade:'R$',polaridade:'menor',tolerancia:5,exNome:'Custo de manutenção',exForm:'soma das despesas de manutenção no mês'},
  {id:'qtde',ic:'🔢',nome:'Quantidade',unidade:'qtde',polaridade:'maior',tolerancia:10,exNome:'Atendimentos realizados',exForm:'total de atendimentos concluídos no mês'},
  {id:'horas',ic:'🕒',nome:'Horas paradas',unidade:'h',polaridade:'menor',tolerancia:10,exNome:'Horas de máquina parada',exForm:'soma das paradas não programadas'},
  {id:'prod',ic:'⚙️',nome:'Produtividade (t/h)',unidade:'t/h',polaridade:'maior',tolerancia:5,exNome:'Moagem por hora',exForm:'toneladas processadas ÷ horas efetivas'}
];
const ETAPAS_MODELO=[
  ['Fechamento mensal',['Conciliações bancárias','Apuração de impostos','Revisão e aprovação']],
  ['Coleta de dados',['Coletar os dados do mês','Validar com a área','Publicar o resultado']],
  ['Inspeção / auditoria',['Planejar a inspeção','Executar a inspeção','Registrar não conformidades','Aprovar o relatório']]
];
const POLAR_IC={maior:'↑',menor:'↓',igual:'='};
function dicaTolerancia(f){
  const pol=(f.querySelector('[name=polaridade]:checked')?.value||'maior'),tol=parseNum(f.querySelector('[name=tolerancia]').value)||0;
  const unidade=valorUnidade(f),meta=parseNum(f.querySelector('[name=metaPadrao]').value);
  const lado=pol==='maior'?'abaixo':pol==='menor'?'acima':'acima ou abaixo';
  let ex='';
  if(typeof meta==='number'&&Number.isFinite(meta)&&tol>0){const m=Math.abs(meta)*tol/100;
    ex=pol==='maior'?` Com meta ${numBR(meta)} ${unidade}: verde a partir de ${numBR(meta)}, amarelo até ${numBR(meta-m)}, vermelho abaixo disso.`
     :pol==='menor'?` Com meta ${numBR(meta)} ${unidade}: verde até ${numBR(meta)}, amarelo até ${numBR(meta+m)}, vermelho acima disso.`
     :` Com meta ${numBR(meta)} ${unidade}: amarelo entre ${numBR(meta-m)} e ${numBR(meta+m)}.`}
  return tol>0?`Fica amarelo quando o resultado estiver até ${numBR(tol)}% ${lado} da meta.${ex}`:'Sem faixa amarela: fora da meta já fica vermelho.';
}
function valorUnidade(f){const s=f.querySelector('[name=unidadeSel]').value;return s==='__outra'?f.querySelector('[name=unidadeOutra]').value.trim():s}
function atualizarFormInd(ev){const f=document.getElementById('find');if(!f)return;
  if(ev&&['unidadeSel','unidadeOutra','polaridade','tolSel','tolerancia'].includes(ev.target?.name))f.dataset.modelo='';
  const outraUn=f.querySelector('[name=unidadeSel]').value==='__outra';f.querySelector('.ind-un-outra').hidden=!outraUn;
  const tolSel=f.querySelector('[name=tolSel]:checked')?.value??'outra';const tolOutra=f.querySelector('.ind-tol-outra');tolOutra.hidden=tolSel!=='outra';
  if(tolSel!=='outra')f.querySelector('[name=tolerancia]').value=tolSel;
  f.querySelector('.ind-sufixo').textContent=valorUnidade(f)||'';
  f.querySelector('#indTolDica').textContent=dicaTolerancia(f);
  const ac=f.querySelector('#indAcessoTxt');if(ac&&ev&&['area','responsavel'].includes(ev.target?.name))ac.innerHTML=textoAcesso(f.querySelector('[name=area]').value,f.querySelector('[name=responsavel]').value,MT(f.dataset.id)?.criadoPor||(f.dataset.id?'':ME().id));
  const n=f.querySelectorAll('[name=vinculados]:checked').length,nEl=document.querySelector('.ind-vinc-n');if(nEl&&f.querySelector('[name=vinculados]'))nEl.textContent=n?' ('+n+')':'';
  f.querySelectorAll('.ind-modelo').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.m===f.dataset.modelo)));
}
function definirTolerancia(f,tol){const r=f.querySelector(`[name=tolSel][value="${tol}"]`)||f.querySelector('[name=tolSel][value=outra]');r.checked=true;f.querySelector('[name=tolerancia]').value=tol}
function definirUnidade(f,un){const known=UNIDADES.some(([v])=>v===un);f.querySelector('[name=unidadeSel]').value=known?un:'__outra';f.querySelector('[name=unidadeOutra]').value=known?'':un}
function aplicarModeloInd(idModelo){const f=document.getElementById('find'),m=MODELOS_IND.find(x=>x.id===idModelo);if(!f||!m)return;
  f.dataset.modelo=m.id;definirUnidade(f,m.unidade);f.querySelector(`[name=polaridade][value=${m.polaridade}]`).checked=true;definirTolerancia(f,m.tolerancia);
  f.querySelector('[name=nome]').placeholder='Ex.: '+m.exNome;f.querySelector('[name=descricao]').placeholder='Ex.: '+m.exForm;
  atualizarFormInd();f.querySelector('[name=nome]').focus()}
function inserirEtapasModelo(i){const ta=document.querySelector('#find [name=etapasTxt]');if(!ta)return;
  const atuais=ta.value.split('\n').map(x=>x.trim()).filter(Boolean);const novas=ETAPAS_MODELO[i][1].filter(n=>!atuais.some(a=>a.toLowerCase()===n.toLowerCase()));
  ta.value=[...atuais,...novas].join('\n');ta.focus()}
/* 1.16.0: acesso ao indicador. Quem não é Administrador vê os indicadores com vínculo ou do seu departamento / setor. */
const podeVincular=mt=>ME().perfil==='Administrador'||(mt?.id?(mt.criadoPor?mt.criadoPor===ME().id:isMgr()):isMgr());
function textoAcesso(area,resp,criador){
  const a=areaPorNome(area),d=a?DP(a.departamento):departamentoDaArea(U(resp)?.area);
  const quem=[d?`as pessoas do departamento <b>${esc(d.nome)}</b>`:'',area?`as pessoas da área / setor <b>${esc(area)}</b>`:''].filter(Boolean).join(' e ');
  return `Sem vincular ninguém, este indicador já aparece para os administradores, o responsável${criador?', quem criou ('+esc(NC(criador))+')':', quem criou'}${quem?' e '+quem:''}. Vincule outras pessoas que também precisam ver e acompanhar o indicador.`;
}
function abaIndicador(aba){const f=document.getElementById('find');if(!f)return;f.dataset.aba=aba;
  document.querySelectorAll('.ind-abas button').forEach(b=>{const on=b.dataset.aba===aba;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on))});
  document.querySelector('#modal .mb')?.scrollTo?.(0,0)}
function listaVinculados(mt){const vs=(mt.vinculados||[]).filter(id=>db.users.some(u=>u.id===id));
  return vs.length?`<div class="ind-vinc-lista">${vs.map(id=>pessoa(id)).join('')}</div>`:'<div class="small muted">Nenhuma pessoa vinculada.</div>'}
function formIndicador(id,aba){if(!isMgr())return;const mt=id?MT(id):{nome:'',descricao:'',unidade:'%',polaridade:'maior',metaPadrao:'',tolerancia:5,area:ME().area||'',responsavel:ME().id,projetoId:''};
  const tol=Number(mt.tolerancia??0),tolPadrao=TOLERANCIAS.includes(tol),unPadrao=UNIDADES.some(([v])=>v===mt.unidade);
  const pv=podeVincular(id?mt:null),nv=(mt.vinculados||[]).length;
  abrirModal(id?'Editar indicador':'Novo indicador',`<div class="tabs ind-abas" role="tablist"><button type="button" role="tab" class="${aba==='acesso'?'':'on'}" aria-selected="${aba!=='acesso'}" data-aba="dados" onclick="abaIndicador('dados')">📋 Dados</button><button type="button" role="tab" class="${aba==='acesso'?'on':''}" aria-selected="${aba==='acesso'}" data-aba="acesso" onclick="abaIndicador('acesso')">👥 Pessoas vinculadas<span class="ind-vinc-n">${nv?' ('+nv+')':''}</span> <span class="ind-opcional">opcional</span></button></div>
  <form id="find" class="grid g2 form-ind" data-aba="${aba==='acesso'?'acesso':'dados'}" data-id="${id||''}" data-modelo="${id?'':'pct'}" oninput="atualizarFormInd(event)" onchange="atualizarFormInd(event)" onsubmit="event.preventDefault()">
   ${id?'':`<div class="full ind-bloco"><div class="ind-tit">Comece por um modelo <span>preenche unidade, polaridade e tolerância; dá para ajustar depois</span></div>
    <div class="ind-modelos">${MODELOS_IND.map(m=>`<button type="button" class="btn sm ind-modelo" data-m="${m.id}" aria-pressed="${m.id==='pct'}" onclick="aplicarModeloInd('${m.id}')">${m.ic} ${m.nome}</button>`).join('')}</div></div>`}
   <label class="f full">Nome do indicador *<input name="nome" value="${esc(mt.nome)}" placeholder="Ex.: Índice de satisfação dos clientes" autocomplete="off"></label>
   <label class="f full">Como é calculado (fórmula)<input name="descricao" value="${esc(mt.descricao)}" placeholder="Ex.: clientes satisfeitos ÷ clientes pesquisados × 100" autocomplete="off"></label>
   <div class="full ind-tit ind-sep">Como medir</div>
   <label class="f">Unidade<select name="unidadeSel">${UNIDADES.map(([v,t])=>`<option value="${esc(v)}" ${mt.unidade===v?'selected':''}>${t}</option>`).join('')}<option value="__outra" ${unPadrao?'':'selected'}>Outra…</option></select>
    <input class="ind-un-outra" name="unidadeOutra" value="${unPadrao?'':esc(mt.unidade)}" placeholder="Digite a unidade (ex.: km, L, sacas)" ${unPadrao?'hidden':''} maxlength="20"></label>
   <label class="f">Meta padrão (por mês) *<span class="ind-campo-sufixo"><input name="metaPadrao" inputmode="decimal" value="${mt.metaPadrao??''}" placeholder="0"><span class="ind-sufixo" aria-hidden="true">${esc(mt.unidade)}</span></span></label>
   <fieldset class="f full ind-fs"><legend>Polaridade: o que é um bom resultado?</legend><div class="ind-opcoes">
    ${Object.entries(POLAR).map(([k,t])=>`<label class="ind-op"><input type="radio" name="polaridade" value="${k}" ${mt.polaridade===k?'checked':''}><span><b>${POLAR_IC[k]}</b> ${t[0].toUpperCase()+t.slice(1)}</span></label>`).join('')}</div></fieldset>
   <fieldset class="f full ind-fs"><legend>Tolerância (faixa amarela)</legend><div class="ind-opcoes">
    ${TOLERANCIAS.map(t=>`<label class="ind-op ind-op-c"><input type="radio" name="tolSel" value="${t}" ${tolPadrao&&tol===t?'checked':''}><span>${t===0?'Sem':t+'%'}</span></label>`).join('')}
    <label class="ind-op ind-op-c"><input type="radio" name="tolSel" value="outra" ${tolPadrao?'':'checked'}><span>Outra</span></label>
    <span class="ind-tol-outra ind-campo-sufixo" ${tolPadrao?'hidden':''}><input name="tolerancia" inputmode="decimal" value="${tol}" aria-label="Tolerância em %"><span class="ind-sufixo-fixo">%</span></span></div>
    <div class="small muted" id="indTolDica" aria-live="polite"></div></fieldset>
   <div class="full ind-tit ind-sep">Responsabilidade</div>
   <label class="f">Área / setor<select name="area">${optAreas(mt.area)}</select></label>
   <label class="f">Responsável *<select name="responsavel">${optU(mt.responsavel,'Selecione…')}</select></label>
   <label class="f full">Projeto vinculado<select name="projetoId">${optP(mt.projetoId,'Nenhum')}</select></label>
   <div class="full ind-tit ind-sep">Etapas para concluir o mês <span>opcional: o mês só fica concluído com todas marcadas</span></div>
   <div class="full ind-modelos"><span class="small muted">Inserir etapas prontas:</span>${ETAPAS_MODELO.map(([n],i)=>`<button type="button" class="btn sm" onclick="inserirEtapasModelo(${i})">+ ${n}</button>`).join('')}</div>
   <label class="f full"><span class="sr-only">Etapas, uma por linha</span><textarea name="etapasTxt" style="min-height:96px" placeholder="Uma etapa por linha. Deixe em branco se não houver etapas.">${esc((mt.etapas||[]).map(e=>e.nome).join('\n'))}</textarea></label>
   <label class="f full ind-check"><input type="checkbox" name="aplicar" ${id?'':'checked'}> Aplicar a meta padrão aos meses de ${state.metaAno||TODAY.getFullYear()} ${id?'ainda sem realizado':''}</label>
   <div class="full ind-acesso"><div class="ind-acesso-txt small" id="indAcessoTxt">${textoAcesso(mt.area,mt.responsavel,id?mt.criadoPor:ME().id)}</div>
    ${pv?`<div class="f"><span class="ind-tit">Pessoas vinculadas</span>${listaPessoas('vinculados',db.users.filter(u=>u.ativo!==false||(mt.vinculados||[]).includes(u.id)),mt.vinculados||[],'Pessoas vinculadas ao indicador')}</div>`
      :`<div class="ind-tit">Pessoas vinculadas</div>${listaVinculados(mt)}<div class="small muted" style="margin-top:8px">Só quem criou o indicador${mt.criadoPor?' ('+esc(NC(mt.criadoPor))+')':''} ou um administrador altera esta lista.</div>`}</div></form>`,
   `${id&&ME().perfil==='Administrador'?`<button class="btn danger" style="margin-right:auto" onclick="arquivarIndicador('${id}')">Arquivar</button>`:''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" onclick="salvarIndicador('${id||''}')">Salvar</button>`);
  atualizarFormInd()}
async function salvarIndicador(id){if(!isMgr())return;const fd=new FormData(document.getElementById('find'));const o=Object.fromEntries(fd);const ets=(o.etapasTxt||'').split('\n').map(x=>x.trim()).filter(Boolean);delete o.etapasTxt;const prev=id?(MT(id).etapas||[]):[];o.etapas=ets.map(n=>prev.find(e=>e.nome===n)||{id:uid('e'),nome:n});const apl=fd.has('aplicar');delete o.aplicar;
  const vinc=fd.getAll('vinculados');delete o.vinculados;const mexeVinc=podeVincular(id?MT(id):null)&&!!document.querySelector('#find [name=vinculados]');
  o.unidade=(o.unidadeSel==='__outra'?(o.unidadeOutra||''):o.unidadeSel||'').trim();delete o.unidadeSel;delete o.unidadeOutra;if(o.tolSel&&o.tolSel!=='outra')o.tolerancia=o.tolSel;delete o.tolSel;
  if(!o.unidade)return toast('Informe a unidade do indicador');
  o.nome=o.nome.trim();o.metaPadrao=parseNum(o.metaPadrao);o.tolerancia=parseNum(o.tolerancia);if(o.tolerancia==='')o.tolerancia=0;
  if(!Number.isFinite(o.tolerancia)||o.tolerancia<0||o.tolerancia>100)return toast('Informe uma tolerância de 0 a 100%.');
  if(ets.length>50||new Set(ets.map(name=>name.toLowerCase())).size!==ets.length)return toast('Use até 50 etapas com nomes distintos.');
  if(!o.nome)return toast('Informe o nome do indicador');if(o.metaPadrao===''||Number.isNaN(o.metaPadrao))return toast('Informe a meta padrão (número)');if(!o.responsavel)return toast('Escolha o responsável');
  const Y=state.metaAno||TODAY.getFullYear();let mt;
  if(id){mt=MT(id);Object.assign(mt,o);hist(mt,'Indicador editado')}else{mt=Object.assign({id:uid('mt'),ativo:true,valores:{},historico:[],criadoPor:ME().id},o);hist(mt,'Indicador criado');db.metas.push(mt)}
  if(mexeVinc){const antes=mt.vinculados||[];const mais=vinc.filter(x=>!antes.includes(x)),menos=antes.filter(x=>!vinc.includes(x));
    if(mais.length||menos.length){hist(mt,'Pessoas vinculadas: '+[...mais.map(x=>'+ '+U(x).nome),...menos.map(x=>'− '+U(x).nome)].join(', '))}
    if(vinc.length)mt.vinculados=vinc;else delete mt.vinculados}
  if(apl)for(let m=0;m<12;m++){const k=mKey(Y,m);const v=mt.valores[k]=mt.valores[k]||{};if(v.real===''||v.real==null)v.meta=o.metaPadrao}
  if(!await save())return;fecharModal();render();toast('Indicador salvo')}
async function arquivarIndicador(id){const mt=MT(id);if(!mt||ME().perfil!=='Administrador'||!confirm('Arquivar este indicador? O histórico e as ações serão mantidos.'))return;mt.ativo=false;hist(mt,'Indicador arquivado');if(!await save())return;fecharModal();render();toast('Indicador arquivado')}
function exportarMetas(){
  const year=state.metaAno||TODAY.getFullYear(),keys=mesesDoAno(year);
  const header=['Indicador','Unidade','Polaridade','Área','Responsável',...MESES.flatMap(m=>[m.slice(0,3)+' meta',m.slice(0,3)+' realizado'])];
  const numeric=value=>typeof value==='number'?String(value).replace('.',','):'';
  const rows=indicadoresVisiveis(keys,state.fm||{}).map(mt=>{
    const labels=[mt.nome,mt.unidade,POLAR[mt.polaridade],mt.area,U(mt.responsavel).nome].map(csvCell);
    return [...labels,...keys.flatMap(key=>[numeric(metaDoMes(mt,key)),numeric(mt.valores[key]?.real)])];
  });
  baixarTexto('metas-'+year+'.csv',[header.map(csvCell),...rows].map(row=>row.join(';')).join('\r\n'));
  toast('Planilha de metas exportada');
}
Object.assign(window,{ abaIndicador,MT,mKey,stMeta,ST_META,vMetas,abrirCelula,salvarCelula,marcarEtapa,planoDaMeta,abrirIndicador,
  formIndicador,salvarIndicador,aplicarModeloInd,atualizarFormInd,inserirEtapasModelo,arquivarIndicador,exportarMetas });
carregarPortal();
