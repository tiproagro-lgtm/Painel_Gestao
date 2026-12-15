const management = {u1:{gestor:'u8',areaGestao:'Gestão de Projetos e Operações',alcada:50000,substituto:'u3'},u2:{gestor:'u1'},u3:{gestor:'u8',areaGestao:'Tecnologia da Informação',alcada:30000,substituto:'u1'},u4:{gestor:'u1'},u5:{gestor:'u1'},u6:{gestor:'u1'},u7:{gestor:'u3',areaGestao:'Sistemas',alcada:10000},u8:{areaGestao:'Diretoria de Operações',alcada:500000}};

export const demoDepartments = {
  'Operações': ['Gestão de Projetos', 'Processos', 'Qualidade', 'Operações'],
  'Administrativo': ['Financeiro', 'TI'],
  'Diretoria': ['Diretoria']
};

// 1.28.0: ids fixos dos itens de exemplo dos espaços, para ligar as ações às listas.
const ES = (n) => 'es' + n.toString(16).padStart(20, '0');

export function demoState(){
  const today = new Date();
  const D = (n) => {
    const date = new Date(today);
    date.setDate(date.getDate() + n);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  };
  const br = (date) => date.split('-').reverse().join('/');
  const users=[
    {id:'u1',area:'Gestão de Projetos',capacidade:6,ativo:true,nome:'Ana Ribeiro',cargo:'Gerente de Projetos',perfil:'Gestor',email:'ana.ribeiro@empresa.com',cor:'#00703c'},
    {id:'u2',area:'Processos',capacidade:6,ativo:true,nome:'Bruno Costa',cargo:'Analista de Processos',perfil:'Membro',email:'bruno.costa@empresa.com',cor:'#2e6bd9'},
    {id:'u3',area:'TI',capacidade:6,ativo:true,nome:'Carla Mendes',cargo:'Coordenadora de TI',perfil:'Gestor',email:'carla.mendes@empresa.com',cor:'#6f4fd8'},
    {id:'u4',area:'Financeiro',capacidade:6,ativo:true,nome:'Diego Alves',cargo:'Analista Financeiro',perfil:'Membro',email:'diego.alves@empresa.com',cor:'#c05621'},
    {id:'u5',area:'Qualidade',capacidade:6,ativo:true,nome:'Eduarda Lima',cargo:'Analista de Qualidade',perfil:'Membro',email:'eduarda.lima@empresa.com',cor:'#b83280'},
    {id:'u6',area:'Operações',capacidade:6,ativo:true,nome:'Felipe Rocha',cargo:'Técnico de Operações',perfil:'Membro',email:'felipe.rocha@empresa.com',cor:'#2c7a7b'},
    {id:'u7',area:'TI',capacidade:6,ativo:true,nome:'Gabriela Souza',cargo:'Administradora do Sistema',perfil:'Administrador',email:'gabriela.souza@empresa.com',cor:'#4a5568'},
    {id:'u8',area:'Diretoria',capacidade:6,ativo:true,nome:'Henrique Dias',cargo:'Diretor de Operações',perfil:'Leitor',email:'henrique.dias@empresa.com',cor:'#975a16'}
  ];
  const H=(t,d)=>[{data:br(d||D(-1))+' 09:00',user:'Sistema',texto:t}];
  const projetos=[
    {id:'p1',nome:'Implantação do novo ERP',descricao:'Substituição do sistema legado por ERP integrado (financeiro, compras, estoque e fiscal).',objetivo:'Unificar processos e reduzir em 30% o tempo de fechamento contábil.',responsavel:'u3',equipe:['u2','u4','u7'],inicio:D(-90),fimPrevisto:D(60),fimReal:'',status:'Em andamento',prioridade:'Crítica',orcamento:450000,
      marcos:[{id:'m1',nome:'Levantamento de requisitos',data:D(-70),status:'Concluído'},{id:'m2',nome:'Configuração do módulo financeiro',data:D(-12),status:'Concluído'},{id:'m3',nome:'Migração de dados',data:D(20),status:'Pendente'},{id:'m4',nome:'Go-live',data:D(55),status:'Pendente'}],
      anexos:[{nome:'Termo de abertura - ERP.pdf',tam:'312 KB',data:br(D(-90))},{nome:'Cronograma macro.xlsx',tam:'88 KB',data:br(D(-85))}],historico:H('Projeto criado',D(-90))},
    {id:'p2',nome:'Certificação ISO 9001',descricao:'Preparação do departamento para certificação do sistema de gestão da qualidade.',objetivo:'Obter a certificação ISO 9001:2015 até o fim do semestre.',responsavel:'u5',equipe:['u1','u2','u6'],inicio:D(-60),fimPrevisto:D(120),fimReal:'',status:'Em andamento',prioridade:'Alta',orcamento:80000,
      marcos:[{id:'m5',nome:'Diagnóstico inicial',data:D(-40),status:'Concluído'},{id:'m6',nome:'Mapeamento de processos',data:D(15),status:'Pendente'},{id:'m7',nome:'Auditoria interna',data:D(80),status:'Pendente'},{id:'m8',nome:'Auditoria de certificação',data:D(115),status:'Pendente'}],
      anexos:[{nome:'Relatório de diagnóstico.pdf',tam:'1,2 MB',data:br(D(-40))}],historico:H('Projeto criado',D(-60))},
    {id:'p3',nome:'Ampliação do Centro de Distribuição',descricao:'Construção de novo galpão de 2.000 m² e adequações de segurança.',objetivo:'Aumentar em 40% a capacidade de armazenagem.',responsavel:'u1',equipe:['u4','u6'],inicio:D(-120),fimPrevisto:D(-5),fimReal:'',status:'Em andamento',prioridade:'Alta',orcamento:1200000,
      marcos:[{id:'m9',nome:'Fundação e estrutura',data:D(-70),status:'Concluído'},{id:'m10',nome:'Cobertura',data:D(-30),status:'Concluído'},{id:'m11',nome:'Licença de operação',data:D(-8),status:'Pendente'},{id:'m12',nome:'Inauguração',data:D(-5),status:'Pendente'}],
      anexos:[],historico:H('Projeto criado',D(-120))},
    {id:'p4',nome:'Programa de Desenvolvimento de Lideranças',descricao:'Trilha de formação para coordenadores e supervisores.',objetivo:'Formar 12 líderes e elevar o eNPS do departamento em 15 pontos.',responsavel:'u1',equipe:['u5','u2'],inicio:D(15),fimPrevisto:D(180),fimReal:'',status:'Planejamento',prioridade:'Média',orcamento:65000,
      marcos:[{id:'m13',nome:'Contratação da consultoria',data:D(14),status:'Pendente'},{id:'m14',nome:'Módulo 1 concluído',data:D(75),status:'Pendente'}],anexos:[],historico:H('Projeto criado',D(-10))},
    {id:'p5',nome:'Painel de Indicadores (BI)',descricao:'Painel de indicadores operacionais para a diretoria.',objetivo:'Disponibilizar indicadores diários sem planilhas manuais.',responsavel:'u2',equipe:['u3','u4'],inicio:D(-150),fimPrevisto:D(-30),fimReal:D(-35),status:'Concluído',prioridade:'Média',orcamento:30000,
      marcos:[{id:'m15',nome:'Publicação',data:D(-35),status:'Concluído'}],anexos:[],historico:H('Projeto concluído',D(-35))},
    {id:'p6',nome:'Migração do e-mail corporativo',descricao:'Migração para nova plataforma de colaboração.',objetivo:'Reduzir custo de licenças em 20%.',responsavel:'u3',equipe:['u7'],inicio:D(-45),fimPrevisto:D(40),fimReal:'',status:'Pausado',prioridade:'Baixa',orcamento:25000,
      marcos:[],anexos:[],historico:H('Projeto pausado aguardando orçamento 2027',D(-15))}
  ];
  const P=(ids,conf)=>ids.map(u=>({uid:u,presenca:conf===undefined?'Pendente':(conf.includes(u)?'Ausente':'Confirmado')}));
  const reunioes=[
    {id:'r1',titulo:'Kick-off ERP',tipo:'Kick-off',data:D(-88),hora:'09:00',duracao:90,local:'Sala de reuniões 3',organizador:'u3',projetoId:'p1',participantes:P(['u3','u2','u4','u7','u1'],[]),pauta:'1. Apresentação do escopo\n2. Papéis e responsabilidades\n3. Cronograma macro',ata:'Apresentado o escopo e o cronograma. Equipe de usuários-chave definida.',decisoes:['Go-live previsto para o início do próximo trimestre','Reunião diária de 15 min com a equipe técnica'],recorrencia:'',anteriorId:'',ataEnviada:D(-88)},
    {id:'r2',titulo:'Comitê de Projetos — mensal',tipo:'Comitê',data:D(-7),hora:'14:00',duracao:60,local:'https://teams.microsoft.com/l/comite',organizador:'u1',projetoId:'',participantes:P(['u1','u3','u5','u8','u4'],['u8']),pauta:'1. Status do portfólio\n2. Riscos do CD\n3. Orçamento 2027',ata:'Portfólio revisado. CD com atraso na licença de operação. ERP dentro do prazo, com atenção à migração de dados.',decisoes:['Priorizar a licença de operação do CD','Aprovar consultoria de lideranças em dezembro','Pausar a migração de e-mail até o orçamento 2027'],recorrencia:'Mensal',anteriorId:'',ataEnviada:D(-6)},
    {id:'r3',titulo:'Acompanhamento ISO 9001 #4',tipo:'Acompanhamento',data:D(-2),hora:'10:00',duracao:45,local:'Sala da Qualidade',organizador:'u5',projetoId:'p2',participantes:P(['u5','u1','u2','u6'],['u2']),pauta:'1. Pendências da semana\n2. POPs\n3. Instrumentos de medição',ata:'POPs em revisão. Identificada necessidade de calibração dos instrumentos antes da auditoria interna.',decisoes:['Calibração é pré-requisito para a auditoria interna'],recorrencia:'Semanal',anteriorId:'',ataEnviada:D(-2)},
    {id:'r4',titulo:'Acompanhamento ISO 9001 #5',tipo:'Acompanhamento',data:D(5),hora:'10:00',duracao:45,local:'Sala da Qualidade',organizador:'u5',projetoId:'p2',participantes:P(['u5','u1','u2','u6']),pauta:'1. Pendências da reunião anterior\n2. Mapeamento de processos',ata:'',decisoes:[],recorrencia:'Semanal',anteriorId:'r3',ataEnviada:''},
    {id:'r5',titulo:'Daily ERP',tipo:'Diária',data:D(1),hora:'09:00',duracao:15,local:'https://meet.google.com/erp-daily',organizador:'u3',projetoId:'p1',participantes:P(['u3','u2','u4','u7']),pauta:'O que fiz / o que farei / impedimentos',ata:'',decisoes:[],recorrencia:'Diária',anteriorId:'',ataEnviada:''},
    {id:'r6',titulo:'Alinhamento com a construtora',tipo:'Outra',data:D(3),hora:'15:30',duracao:60,local:'Canteiro de obras – CD',organizador:'u1',projetoId:'p3',participantes:P(['u1','u6','u4']),pauta:'1. Documentação para licença\n2. Sistema de incêndio\n3. Aditivo de orçamento',ata:'',decisoes:[],recorrencia:'',anteriorId:'',ataEnviada:''},
    {id:'r7',titulo:'Comitê de Projetos — mensal',tipo:'Comitê',data:D(23),hora:'14:00',duracao:60,local:'https://teams.microsoft.com/l/comite',organizador:'u1',projetoId:'',participantes:P(['u1','u3','u5','u8','u4']),pauta:'1. Pendências do comitê anterior\n2. Status do portfólio',ata:'',decisoes:[],recorrencia:'Mensal',anteriorId:'r2',ataEnviada:''}
  ];
  let n=0;
  const ac=(oque,quem,quando,status,prio,origem,projetoId,reuniaoId,pct,x={})=>Object.assign({id:'a'+(++n),oque,porque:'',onde:'',quando,quem,como:'',quanto:'',origem,projetoId:projetoId||'',reuniaoId:reuniaoId||'',status,prioridade:prio,pct:pct??(status==='Concluída'?100:0),comentarios:[],evidencias:[],reprogramacoes:[],historico:[{data:br(D(-14))+' 08:00',user:'Sistema',texto:'Ação criada'}],criadaEm:D(-14),criadoPor:'u1'},x);
  const acoes=[
    ac('Validar plano de contas no ERP','u4',D(-6),'Em andamento','Alta','Reunião','p1','r2',60,{porque:'Pré-requisito para a migração de saldos',onde:'Módulo financeiro do ERP',como:'Comparar plano atual x novo com a contabilidade',quanto:'Sem custo adicional'}),
    ac('Migrar cadastro de clientes e fornecedores','u2',D(18),'Em andamento','Crítica','Projeto','p1','',40,{porque:'Base necessária para o go-live',onde:'ERP / ambiente de homologação',como:'Extração do legado, saneamento e carga via planilha padrão',quanto:'R$ 8.000 (horas da consultoria)'}),
    ac('Treinar usuários-chave do financeiro','u4',D(40),'Não iniciada','Alta','Projeto','p1','',0,{porque:'Garantir autonomia da equipe no go-live',onde:'Sala de treinamento',como:'4 turmas de 4h com material da consultoria',quanto:'R$ 3.500'}),
    ac('Configurar integração bancária (CNAB)','u7',D(-15),'Concluída','Alta','Projeto','p1','',100,{porque:'Automatizar conciliação',como:'Layout CNAB 240 com os 3 bancos'}),
    ac('Definir política de backup do ERP','u3',D(2),'Em andamento','Média','Reunião','p1','r1',70,{porque:'Requisito de segurança da informação',onde:'Datacenter / nuvem',como:'Backup diário incremental e semanal completo'}),
    ac('Levantar requisitos fiscais','u4',D(-60),'Concluída','Alta','Reunião','p1','r1',100),
    ac('Revisar procedimentos operacionais (POPs)','u5',D(-3),'Em andamento','Alta','Reunião','p2','r3',50,{porque:'POPs desatualizados geram não conformidade',onde:'Todas as áreas do departamento',como:'Revisão com os donos de processo e aprovação da gestão'}),
    ac('Mapear processo de recebimento de mercadorias','u6',D(4),'Em andamento','Alta','Projeto','p2','',30,{porque:'Processo crítico sem fluxo documentado',onde:'Doca de recebimento',como:'Workshop + fluxograma BPMN'}),
    ac('Agendar auditoria interna','u1',D(10),'Não iniciada','Média','Reunião','p2','r3',0,{porque:'Etapa obrigatória antes da certificação',como:'Contratar auditor e definir agenda com as áreas'}),
    ac('Calibrar balanças e instrumentos de medição','u6',D(-1),'Não iniciada','Crítica','Reunião','p2','r3',0,{porque:'Instrumentos sem calibração invalidam a auditoria',onde:'Laboratório e expedição',como:'Laboratório acreditado RBC',quanto:'R$ 6.200'}),
    ac('Elaborar manual da qualidade','u5',D(30),'Em andamento','Média','Projeto','p2','',20),
    ac('Treinamento de conscientização ISO','u2',D(-20),'Concluída','Média','Projeto','p2','',100),
    ac('Obter licença de operação junto à prefeitura','u1',D(-10),'Em andamento','Crítica','Projeto','p3','',80,{porque:'Sem licença o CD não pode operar',onde:'Prefeitura municipal',como:'Protocolo com despachante e acompanhamento semanal',quanto:'R$ 4.800 (taxas)',reprogramacoes:[{de:D(-25),para:D(-10),motivo:'Prefeitura solicitou documentação complementar do Corpo de Bombeiros',data:br(D(-26)),user:'Ana Ribeiro'}]}),
    ac('Instalar sistema de prevenção de incêndio','u6',D(6),'Em andamento','Alta','Projeto','p3','',65,{quanto:'R$ 180.000'}),
    ac('Aprovar aditivo de orçamento da obra','u4',D(1),'Não iniciada','Alta','Reunião','p3','r2',0,{porque:'Custos de adequação acima do previsto',como:'Apresentar memória de cálculo à diretoria'}),
    ac('Contratar consultoria de liderança','u1',D(12),'Não iniciada','Média','Projeto','p4','',0,{criadaEm:D(-1),criadoPor:'u7',porque:'Decisão do comitê de projetos',como:'Cotação com 3 fornecedores'}),
    ac('Aplicar avaliação 360° nos líderes','u5',D(35),'Não iniciada','Baixa','Projeto','p4','',0),
    ac('Publicar painel de indicadores para a diretoria','u2',D(-40),'Concluída','Média','Projeto','p5','',100),
    ac('Atualizar matriz de responsabilidades (RACI) do departamento','u1',D(-4),'Em andamento','Média','Avulsa','','',50,{porque:'Novas funções após reestruturação',como:'Revisar com cada coordenador'}),
    ac('Consolidar relatório mensal de projetos','u1',D(3),'Não iniciada','Alta','Reunião','','r2',0,{porque:'Insumo para o próximo comitê',como:'Atualizar status, riscos e indicadores de cada projeto'}),
    ac('Renovar contratos de licenças de software','u3',D(8),'Em andamento','Média','Avulsa','','',40),
    ac('Revisar escala de férias da equipe','u1',D(20),'Não iniciada','Baixa','Avulsa','','',0),
    ac('Avaliar fornecedores de e-mail','u3',D(-12),'Cancelada','Baixa','Projeto','p6','',10),
    ac('Apresentar status dos projetos à diretoria','u1',D(-7),'Concluída','Alta','Reunião','','r2',100)
  ];
  acoes[0].comentarios=[{user:'u4',data:br(D(-3))+' 16:20',texto:'Faltam as contas de provisão. Aguardo retorno da contabilidade.'}];
  acoes[2].comentarios=[{user:'u4',data:br(D(-3))+' 10:15',texto:'Reservar a sala de treinamento para as 4 turmas.'},
    {user:'u1',data:br(D(-2))+' 09:40',texto:'Levantar com Processos quais telas do financeiro entram no material.'},
    {user:'u4',data:br(D(-1))+' 14:10',texto:'Confirmar com a consultoria a data das turmas.'}];
  acoes[12].comentarios=[{user:'u1',data:br(D(-2))+' 11:05',texto:'Vistoria dos Bombeiros agendada. Assim que sair o laudo, protocolamos.'}];
  const ck=(lista)=>lista.map(([texto,feita,por,dias],i)=>({id:'k'+(++n)+'x'+i,texto,feita,data:feita?D(dias):'',por:feita?por:''}));
  acoes[0].checklist=ck([['Exportar o plano de contas atual',true,'u4',-9],['Comparar com o plano do ERP novo',true,'u4',-7],['Ajustar as contas de provisão',false],['Validar com a contabilidade',false],['Aprovar com o controller',false]]);
  // 1.25.0: subações com responsável e prazo (uma atrasada, uma perto do prazo)
  acoes[2].checklist=[{id:'k'+(++n)+'s1',texto:'Levantar com Processos quais telas do financeiro entram no material.',feita:false,data:'',por:'',comentario:1,resp:'u2',prazo:D(-1)},
    {id:'k'+(++n)+'s2',texto:'Confirmar com a consultoria a data das turmas.',feita:false,data:'',por:'',comentario:2,resp:'u1',prazo:D(3)}];
  acoes[12].checklist=ck([['Reunir documentos do imóvel',true,'u1',-20],['Laudo do Corpo de Bombeiros',true,'u1',-12],['Protocolar o pedido na prefeitura',true,'u1',-11],['Acompanhar a vistoria',false]]);
  // 1.26.0: colunas personalizadas na aba Ações do projeto do ERP.
  projetos[0].colunas=[{id:'c1',nome:'Fornecedor',tipo:'texto',criadoPor:'u3'},{id:'c2',nome:'Aprovação',tipo:'lista',opcoes:['Aguardando','Aprovado','Recusado'],criadoPor:'u3'},
    {id:'c3',nome:'Custo real (R$)',tipo:'numero',criadoPor:'u7'},{id:'c4',nome:'Validado pelo usuário',tipo:'check',criadoPor:'u7'}];
  acoes[0].campos={c1:'Consultoria Alfa',c2:'Aguardando'};
  acoes[1].campos={c1:'Consultoria Alfa',c2:'Aprovado',c3:6200};
  acoes[2].campos={c1:'Treina+ Educação',c2:'Aguardando'};
  acoes[3].campos={c1:'Banco do Brasil / Itaú / Sicredi',c2:'Aprovado',c3:1800,c4:true};
  acoes[4].campos={c2:'Recusado'};
  // 1.28.0: ações nas listas dos espaços de exemplo (ver demoEspacos).
  acoes[18].listaId=ES(2);acoes[21].listaId=ES(2);acoes[20].listaId=ES(9);
  acoes.push(
    Object.assign(ac('Atualizar cronograma-mestre dos projetos','u1',D(5),'Em andamento','Alta','Avulsa','','',30,{como:'Revisar datas com cada responsável'}),{listaId:ES(2)}),
    Object.assign(ac('Mapear processo de compras','u2',D(9),'Em andamento','Alta','Avulsa','','',45,{porque:'Muitas compras emergenciais',como:'Entrevistas e fluxograma BPMN'}),{listaId:ES(6)}),
    Object.assign(ac('Padronizar indicadores de processo','u2',D(-2),'Não iniciada','Média','Avulsa','','',0),{listaId:ES(6)}),
    Object.assign(ac('Trocar switch do galpão 2','u7',D(3),'Não iniciada','Crítica','Avulsa','','',0,{onde:'Galpão 2',quanto:'R$ 2.400'}),{listaId:ES(9)}),
    Object.assign(ac('Atualizar antivírus das estações','u7',D(-8),'Concluída','Média','Avulsa','','',100),{listaId:ES(9)}),
    Object.assign(ac('Publicar portal do colaborador','u3',D(14),'Em andamento','Alta','Avulsa','','',55),{listaId:ES(11)}),
    Object.assign(ac('Conciliar contas bancárias do mês','u4',D(2),'Em andamento','Alta','Avulsa','','',70),{listaId:ES(13)}),
    Object.assign(ac('Instalar a nova linha de envase','u6',D(25),'Em andamento','Crítica','Avulsa','','',35,{onde:'Fábrica, linha 2',quanto:'R$ 320.000'}),{listaId:ES(18)}),
    Object.assign(ac('Treinar operadores da linha 2','u6',D(32),'Não iniciada','Alta','Avulsa','','',0),{listaId:ES(18)})
  );
  for (const user of users) Object.assign(user, management[user.id]);
  return { users, projetos, reunioes, acoes };
}

// 1.20.0: avisos de exemplo do quadro de avisos (o estado já tem departamentos e áreas cadastrados).
export function demoAvisos(state) {
  const dept = (nome) => state.departamentos.find((item) => item.nome === nome)?.id;
  const area = (nome) => state.areas.find((item) => item.nome === nome)?.id;
  const today = new Date();
  const D = (n) => {
    const date = new Date(today);
    date.setDate(date.getDate() + n);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  };
  const vazio = { todos: false, departamentos: [], areas: [], perfis: [], pessoas: [] };
  return [
    { autor: 'u7', titulo: 'Manutenção programada do servidor', importancia: 'normal', fixado: false, validade: D(-2),
      texto: 'O painel ficou fora do ar por 30 minutos para atualização.', publico: { ...vazio, todos: true }, lidos: ['u1', 'u2', 'u3'] },
    { autor: 'u3', titulo: 'Troca de senhas do ERP até sexta', importancia: 'importante', fixado: false, validade: D(5),
      texto: 'Todos do departamento Administrativo precisam trocar a senha do ERP até sexta-feira. Em caso de dúvida, procure a equipe de TI.',
      publico: { ...vazio, departamentos: [dept('Administrativo')].filter(Boolean) }, lidos: ['u7'] },
    { autor: 'u1', titulo: 'Reunião geral de resultados na segunda, 9h', importancia: 'normal', fixado: false, validade: D(4),
      texto: 'Vamos apresentar os resultados do trimestre do departamento de Operações. Sala 2 ou pelo link da agenda.',
      publico: { ...vazio, departamentos: [dept('Operações')].filter(Boolean) }, lidos: ['u2'] },
    { autor: 'u1', titulo: 'Auditoria interna da ISO 9001', importancia: 'urgente', fixado: false, validade: D(10),
      texto: 'A auditoria interna começa na próxima semana. Revisem os procedimentos e os registros das suas áreas.',
      publico: { ...vazio, areas: [area('Qualidade'), area('Processos')].filter(Boolean), pessoas: ['u6'] }, lidos: [] },
    { autor: 'u7', titulo: 'Bem-vindos ao novo quadro de avisos', importancia: 'normal', fixado: true, validade: '',
      texto: 'A partir de hoje os comunicados da empresa ficam aqui. Ao ler, clique em "Li o aviso" para que quem publicou saiba que você está ciente.',
      publico: { ...vazio, todos: true }, lidos: ['u3'] }
  ];
}

// 1.28.0: espaços de exemplo (modelo do ClickUp): espaços > pastas > listas > ações, e documentos.
export function demoEspacos() {
  const e = (n, nome, cor, autor, x = {}) => ({ ref: n, id: ES(n), tipo: 'espaco', autor, nome, cor, descricao: '', privado: false, membros: [], ...x });
  const i = (n, tipo, pai, nome, autor, x = {}) => ({ ref: n, id: ES(n), tipo, pai, autor, nome, ...(tipo === 'doc' ? {} : { descricao: '' }), ...x });
  return [
    e(1, 'Gestão de Projetos', '#2f9e44', 'u1', { descricao: 'Rotinas do PMO, modelos e documentos dos projetos.' }),
    i(2, 'lista', 1, 'Rotinas do PMO', 'u1', { descricao: 'Atividades recorrentes do escritório de projetos.' }),
    i(3, 'pasta', 1, 'Documentos', 'u1'),
    i(4, 'doc', 3, 'Guia de abertura de projetos', 'u1', { conteudo: '<h1>Guia de abertura de projetos</h1><p>Todo projeto novo passa por <b>três etapas</b> antes do kick-off:</p><ol><li>Termo de abertura aprovado pelo patrocinador</li><li>Equipe e responsável definidos no painel</li><li>Cronograma inicial com marcos</li></ol><h2>Checklist do kick-off</h2><ul data-checklist="1"><li data-feito="1">Convidar a equipe pela aba Reuniões</li><li>Apresentar objetivos e indicadores</li><li>Registrar as ações iniciais no plano 5W2H</li></ul><blockquote>Dúvidas: fale com o PMO.</blockquote>' }),
    e(5, 'Processos', '#f59f00', 'u1', { descricao: 'Mapeamento e melhoria de processos.' }),
    i(6, 'lista', 5, 'Processos prioritários', 'u2'),
    i(7, 'doc', 5, 'Padrão de fluxograma', 'u2', { conteudo: '<h1>Padrão de fluxograma</h1><p>Use a notação <b>BPMN</b> e salve o arquivo no padrão <i>AREA-PROCESSO-vX</i>.</p>' }),
    e(8, 'TI', '#f76707', 'u3', { descricao: 'Infraestrutura, sistemas e projetos de tecnologia.' }),
    i(9, 'lista', 8, 'Chamados de infraestrutura', 'u3'),
    i(10, 'pasta', 8, 'Projetos de TI', 'u3'),
    i(11, 'lista', 10, 'Sprint atual', 'u3'),
    i(12, 'pasta', 8, 'Documentos', 'u3'),
    i(19, 'doc', 12, 'Política de senhas', 'u3', { conteudo: '<h1>Política de senhas</h1><ul><li>Mínimo de 12 caracteres</li><li>Troca a cada 180 dias</li><li>Nunca compartilhe a senha por e-mail ou mensagem</li></ul>' }),
    e(14, 'Financeiro/Adm', '#4263eb', 'u3'),
    i(13, 'lista', 14, 'Fechamento mensal', 'u4'),
    e(15, 'Qualidade', '#7048e8', 'u1'),
    e(16, 'Diretoria', '#8d6e63', 'u1', { privado: true, membros: ['u8'], descricao: 'Espaço privado da diretoria.' }),
    i(20, 'doc', 16, 'Pauta estratégica 2027', 'u1', { conteudo: '<h1>Pauta estratégica 2027</h1><p>Rascunho das prioridades para o próximo ano.</p>' }),
    e(17, 'Fábrica', '#e03131', 'u1'),
    i(21, 'pasta', 17, 'Documentos', 'u1'),
    i(22, 'pasta', 17, 'Implantação', 'u1'),
    i(18, 'lista', 22, 'Linha 2 de envase', 'u6')
  ];
}
