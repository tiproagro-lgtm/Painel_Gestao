# Changelog

## 1.37.0 · não publicada

- **Menu lateral mais largo** no computador: de cerca de 236 px para cerca de 296 px numa tela de 1440 px (entre 240 e 296 px, conforme a tela). Os nomes dos espaços, pastas e listas cortam menos.
- **Largura ajustável**: arraste a borda direita do menu (entre 220 e 420 px). A largura fica guardada neste navegador; duplo clique na borda volta ao padrão.
- Sem mudança no banco.

## 1.36.0 · não publicada

Criação de ação no modelo do ClickUp (a partir dos vídeos enviados).

- **Nova janela compacta de criação** em todos os botões de nova ação (Nova ação, + Ação da lista, Calendário, projeto, meta). Ela tem as abas **Ação**, **Lembrete** e **Documento**, um seletor de **local** com busca (Avulsa, listas dos espaços, projetos, reuniões), o **nome** grande, a **descrição** e os campos em chips: **Status** (com os status da lista), **Responsável** (busca por pessoa), **Data de vencimento** (Hoje, Amanhã, Esta sexta, Em 1 semana… ou outra data), **Prioridade**, **Etiquetas** e **⋯**.
- Os **Campos 5W2H** (por quê, onde, quanto) ficam escondidos até você pedir. **Abrir formulário completo** leva ao formulário de antes, com o que já foi preenchido.
- **Anexar** um arquivo já na criação.
- **Criar ação ⌄** tem as opções **Criar e abrir** e **Criar e começar outra**, que mantém o local, o responsável e o prazo. Enter cria e Shift+Enter cria e começa outra.
- Depois de criar, a janela fecha e a ação aparece na lista na hora, com um aviso "Ação criada · Abrir".
- Se você fechar com texto escrito, a janela pergunta antes de descartar.
- **Colunas da lista**: dá para arrastar o cabeçalho e mudar a ordem, como no ClickUp. A ordem fica na sua visualização até você usar "Salvar visualização".
- Banco: sem mudança.

## 1.35.0 · não publicada

Janela da ação no modelo do ClickUp (abre ao clicar em qualquer ação existente).

- **Janela larga em duas partes**: à esquerda o conteúdo da ação, à direita **Comentários** e **Atividade** (histórico), com a caixa "Escreva um comentário" fixa embaixo (Enter envia, Shift+Enter quebra linha) e o estado vazio "Envie o primeiro comentário". No celular vira uma coluna só.
- **Topo** com o caminho da ação (espaço / pasta / lista, ou projeto / reunião / meta), **Compartilhar** (copia o link `#acao=<id>`, que abre a ação depois de entrar) e **⋯** (copiar link, abrir o projeto ou a lista, excluir).
- **Título grande editável** e etiquetas de tipo (Ação, checklist feito/total, subações em aberto, somente leitura).
- **Campos em duas colunas**: Status, Datas (criada → prazo), Progresso e Tempo restante de um lado; Responsável, Prioridade, Lista e Etiquetas do outro.
- **Seletor de status com busca**, status ativos com os ícones coloridos e a seção **Fechado** separada; botão ✓ conclui a ação. Respeita os status personalizados da lista.
- **Prazo** abre um balão com a reprogramação (motivo continua obrigatório) e a lista de reprogramações.
- **Descrição** (o "Como" do 5W2H), seção recolhível **Campos** (Por quê, Onde, Quanto, Origem/Projeto/Reunião e as colunas do projeto), **Checklist e subações**, **Anexos** e os atalhos Criar checklist, Adicionar subação, Vincular, Anexar arquivo e Reprogramar prazo.
- Salvar mantém a janela aberta. O que ainda não foi salvo fica guardado quando a janela se redesenha (marcar tarefa, comentar, anexar, mudar etiqueta) e há aviso antes de fechar com alterações pendentes.
- A janela de **Nova ação** continua a mesma.
- Banco: sem mudança (usa as chaves que já existem). Voltar para a 1.34.0 não exige restaurar dump.

## 1.34.0 · não publicada

- **+ Novo status** direto na lista, abaixo dos grupos (como o "Adicionar novo grupo" do ClickUp): campo **Nome do status** com o quadradinho de cor, Enter salva e Esc cancela. O status entra como ativo, no fim. Se a lista herdava os status da pasta, do espaço ou do painel, ela passa a ter status próprios (copiados de lá, sem mudar as ações) e ganha o novo. Aparece para quem gerencia a lista, com a lista agrupada por status.
- **Seletor de cor** com a paleta, **Adicionar cor** (qualquer cor, pelo seletor do navegador) e **Configurações avançadas** (abre o Editar status). O "Adicionar cor" também está no Editar status.
- Banco: sem chave nova; a cor do status passa a aceitar hexadecimal (#rrggbb). A 1.33.0 troca uma cor livre por cinza ao salvar, sem perder dados.

## 1.33.0 · não publicada

Organização e segurança dos Espaços, com base na documentação de Espaços do ClickUp.

- **Lixeira**: excluir um espaço, pasta, lista ou documento agora manda para a **Lixeira** (no fim da seção Espaços do menu e na página Todos os espaços), com tudo o que há dentro. Dá para **Restaurar** por 30 dias; depois disso, ou ao clicar em **Excluir para sempre**, sai de vez. Restauram: quem excluiu, quem criou o item, o dono do espaço e os administradores. As ações das listas nunca vão para a lixeira (continuam em Planos de Ação e voltam a aparecer na lista ao restaurar).
- **Arquivar / Desarquivar**: o item some do menu e das visões gerais sem apagar nada. Uma faixa avisa quando você abre algo arquivado. **Mostrar arquivados** fica no ⋯ ao lado de "Espaços" e na página Todos os espaços.
- **Duplicar** espaço, pasta ou lista com tudo o que há dentro (status, visualizações, privacidade e documentos), com a opção de **copiar as ações** (responsável, prazo, status, etiquetas e subações; sem comentários, anexos e histórico) e de copiar ou não o texto dos documentos.
- **Menu ⋯** em cada item (menu lateral, cartões e título): favoritar, renomear e configurações, compartilhar, ocultar do menu, duplicar, arquivar e mover para a lixeira.
- **Favoritos** na barra lateral (☆ no título de qualquer espaço, pasta, lista ou documento), **reordenar os espaços arrastando** e **ocultar espaços** do menu. Isso vale só para você, neste navegador, como no ClickUp.
- **Todos os espaços**: busca, ordenar (sua ordem, alfabética, criação, atualização), Ocultar/Mostrar em cada cartão, seção "Ocultos do menu" e acesso à Lixeira.
- **Lista, Quadro (e as demais visualizações do espaço) com todas as ações** do espaço ou da pasta, ao lado da Visão geral, com a coluna **Lista** e a opção de agrupar por lista. Arrastar no quadro muda o status (quando as listas têm status diferentes, vai para o equivalente de cada lista).
- Banco: sem tabela nova. Os itens ganham as chaves opcionais `arquivado` e `excluido` no JSON da tabela `espacos`. A 1.32.0 ignora essas chaves (mostraria o que está na lixeira e o arquivado como itens normais), então voltar de versão pede restaurar o `pg_dump`.

## 1.32.0 · não publicada

Janela **Criar pasta** e menu **+** do espaço no modelo do ClickUp.

- **Criar pasta**: nome com o botão de **cor da pasta** (💧, a pasta aparece pintada no menu e no título), descrição, localização, **Configurações › Status** (usar os status do espaço/pasta ou já escolher um modelo, como Kanban, Scrum ou Projetos), **Tornar privado** e **Compartilhar apenas com**.
- **Usar modelos** no rodapé: pastas prontas (Projeto, Cliente, Equipe, Sprints e Atendimento) que já criam as listas, os documentos e os status.
- **Criar lista** ganha o mesmo **Configurações › Status** e o **Tornar privado**.
- **Pastas e listas privadas**: só quem criou, as pessoas escolhidas, o dono do espaço e os administradores veem o item e tudo o que há dentro (o servidor também recusa abrir, editar ou criar dentro para quem não tem acesso). O 🔒 aparece no menu lateral e no título. As ações de uma lista privada continuam em Planos de Ação pelas regras de sempre, como já acontece com o espaço privado.
- **Menu +** do espaço: Lista, Pasta e Documento com descrições, e **Modelos** (abre o Criar pasta já com os modelos).
- Banco: sem tabela nova. Pastas e listas ganham as chaves opcionais `privado`, `membros` e `cor` (pasta) no JSON da tabela `espacos`. A 1.31.0 ignora essas chaves (mostraria as pastas privadas para todos), então voltar de versão pede restaurar o `pg_dump`.

## 1.31.0 · não publicada

Mais recursos dos Espaços no modelo do ClickUp, com base nos novos prints de referência.

- **Editar status** em três seções: **Ativos**, **Concluídos** (novo) e **Fechados**. Cada status tem o menu **⋯** (renomear, trocar a cor, subir/descer, mover para outra seção, excluir) e a **paleta de 12 cores**. Os modelos ganharam **Kanban**, **Scrum** e **Projetos**, o seletor de modelos tem busca, e o botão **Salvar como modelo** guarda os seus status como modelo (no navegador de cada pessoa). Concluídos e Fechados equivalem a "Concluída" no restante do painel.
- **Menu ⋯ do grupo** na lista: Recolher grupo, Recolher/Expandir todos os grupos, Editar status e Ocultar status. Cada grupo tem também o **+** para criar a ação já naquele status.
- **Quadro** com as colunas na cor do status e **+ Adicionar ação** no pé e no topo de cada coluna (nome e Enter).
- Novas visualizações **Calendário** (mês, com Hoje e as setas, "em atraso" e **+** em cada dia), **Gantt** (barras da criação ao prazo, Semana ou Mês, linha de Hoje) e **Equipe** (um cartão por pessoa com em aberto, atrasadas, concluídas e a lista). O botão **+ Visualização** liga e desliga as visualizações da lista (quem gerencia a lista).
- **Subações**: Recolhidas (padrão), Expandidas ou Separadas (como linhas próprias). Na linha da ação, ao passar o mouse: **+** cria uma subação ali mesmo (nome, responsável, prazo, Cancelar/Salvar), **🏷** edita as **etiquetas** e **✎** renomeia.
- **Painel Campos** (▥): busca, campos mostrados e as propriedades para ligar como colunas (Etiquetas, Data criada, Criado por, Comentários, Checklist, Evidências, Origem, Onde, Quanto, Por quê e ID).
- **Filtrar ações por responsável** (👥), botão **Eu** (só as minhas), mostrar/ocultar fechadas (✓) e busca na barra da lista.
- **+ Ação ⌄** com os tipos: Ação, Ação rápida, Subação, Documento e **Ação de outra lista** (traz uma ação existente para a lista).
- **Salvar visualização**: as mudanças na arrumação (colunas, agrupamento, filtros, subações) ficam só no seu navegador até clicar em **Salvar visualização**, que grava para todos; **×** descarta.
- **Compartilhar esta lista** (↗ Compartilhar): link direto (Copiar link), com quem o espaço é compartilhado, pessoas com acesso e **Tornar privado**. O link abre o painel já na lista, para quem tem acesso.
- Banco: sem tabela nova. A lista ganha a chave opcional `vista`, os status ganham `feitos` e a ação ganha o campo opcional `etiquetas`. A 1.30.0 recusa salvar uma ação com `etiquetas`; por isso o deploy faz um `pg_dump` antes e voltar exige restaurar o dump.

## 1.30.0 · não publicada

Layout dos Espaços no modelo do ClickUp, com base nos prints de referência.

- **+ Criar** abre um menu com Lista, Pasta e Documento. As janelas **Criar espaço**, **Criar lista** e **Criar pasta** seguem o ClickUp: ícone e nome (clique no ícone para trocar a cor), descrição opcional, localização, **Tornar privado** com chave e **Compartilhar apenas com** (fotos das pessoas e a lista para escolher).
- **Criar espaço em 2 passos**: depois de Continuar vem **Defina seu fluxo de trabalho**, com os modelos Iniciante, Equipes de marketing, Gestão de projetos e Suporte e chamados. Cada modelo já traz as visualizações, os status, os recursos e as primeiras listas, e tudo pode ser trocado: **Visualizações padrão** (Lista obrigatória, Quadro opcional), **Status das ações** e **Habilitar recursos** (Prioridade, Progresso, Checklist/subações/anexos e Etiqueta de projeto, como os ClickApps). Num espaço que já existe, o ⚙️ tem o botão **Fluxo de trabalho**.
- **Permissão padrão** do espaço: Edição total, Editar (padrão, igual a antes) ou Apenas exibição.
- **Status personalizados** (janela **Editar status**, como o "Editar status de List" do ClickUp): a lista **herda** da pasta ou do espaço, ou usa **status personalizados**, divididos em **Ativos** e **Fechados**. Dá para escolher um modelo, renomear, trocar a cor, reordenar (arrastando ou pelas setas), criar e remover. O primeiro ativo equivale a "Não iniciada", os demais ativos a "Em andamento" e os fechados a "Concluída", então Planos de Ação, Dashboard e relatórios continuam funcionando. O botão **◎ Status** fica na lista, na pasta e no espaço.
- **Lista agrupada por status**, com o selo colorido de cada grupo, contagem, Concluída/Cancelada recolhidas e **+ Adicionar ação** em cada grupo. Clicar no ícone ou no selo de status de uma ação abre o menu para mudar o status ali mesmo.
- **Menu do cabeçalho das colunas**: Classificar (dentro dos grupos), Ordenar coluna inteira, Agrupar por esta coluna (status, responsável, data de vencimento ou prioridade), Sem grupos, Mover para o início ou o final, **Calcular** (contar, mais cedo/mais tarde, atrasadas, média/mínimo/máximo do progresso etc., numa linha no fim de cada grupo) e Ocultar coluna. O **⊕** no canto mostra as colunas ocultas e restaura o padrão. Essa arrumação fica guardada no navegador de cada pessoa, para cada lista.
- **Ação > Subação**: a setinha ao lado da ação abre o checklist e as subações como linhas dentro da lista, com responsável e prazo, e dá para marcar sem abrir a ação.
- **Quadro** com os status da lista (arrastar o cartão muda o status).
- **Visão geral** do espaço e da pasta com os cartões **Recentes**, **Documentos**, **Favoritos**, **Pastas** (ou Resumo, na pasta) e **Listas**, com estados vazios e botões Adicionar. Os cartões se reorganizam arrastando pela alça ⠿ (a ordem fica no navegador de cada pessoa). **Favoritos** guardam endereços da web ou itens do espaço para a equipe.
- Trilha "Espaço / Pasta / Lista" no topo, abas Lista e Quadro, e a janela da ação com uma grade de propriedades (status, responsável, prazo, prioridade, progresso e origem).
- No menu lateral, **Todos os espaços** e **+ Novo espaço**.
- **Demonstração sem PostgreSQL**: `npm run demo` sem `DATABASE_URL` usa um PostgreSQL embutido na memória (PGlite), então dá para testar no Windows só com o Node instalado. Os dados da demonstração somem ao fechar. A produção continua exigindo `DATABASE_URL`.
- Corrigido: depois de abrir uma janela dos Espaços, as outras janelas do painel ficavam com a largura estreita.
- Banco: sem tabela nova. Os espaços, pastas e listas ganham chaves opcionais no JSON da tabela `espacos` (`permissao`, `status`, `visoes`, `recursos`, `favoritos`) e a ação ganha o campo opcional `etapa` (status personalizado). A 1.29.0 recusa salvar uma ação com `etapa`; por isso o deploy faz um `pg_dump` antes e voltar exige restaurar o dump.

## 1.29.0 · não publicada

- Os **espaços aparecem direto no menu lateral**, numa seção **ESPAÇOS** logo abaixo de Gestão de Metas, no lugar do item "Espaços". Cada espaço mostra a letra e a cor, a setinha abre e fecha as pastas, listas e documentos (com uma linha guia à esquerda), e o item aberto fica destacado.
- O **+** ao lado de "Espaços" cria um espaço (gestores e administradores). Ao passar o mouse num item aparecem o **⋯** (editar) e, em espaços e pastas, o **+** (criar pasta, lista ou documento ali). Clicar em "Espaços" abre a visão de todos os espaços.
- O menu ganhou o título **Início** acima do Dashboard, como na referência.
- No computador a árvore que ficava dentro da página sai (fica só no menu) e o conteúdo usa a largura toda. No celular a página continua com a árvore, e o menu ☰ também mostra os espaços.
- Só muda o navegador. Sem mudança no servidor ou no banco. Voltar para a 1.28.0 é seguro.

## 1.28.0 · não publicada

- Nova aba **🧩 Espaços** no menu, logo abaixo de Planos de Ação, inspirada nos espaços do ClickUp. A hierarquia é **Espaço** (uma área ou equipe, como TI ou Fábrica) › **Pasta** (agrupa) › **Lista** (ações) e **Documentos** em qualquer nível (no espaço, numa pasta ou numa lista).
- À esquerda fica a árvore dos espaços, com a letra e a cor de cada espaço, pastas, listas (com o número de ações em aberto) e documentos. Cada item tem **⋯** (editar ou ver detalhes) e os espaços e pastas têm **+** para criar pasta, lista ou documento ali dentro. A árvore lembra o que ficou aberto ou fechado.
- **Todos os espaços** mostra um cartão por espaço com pastas, listas, documentos, ações em aberto, atrasadas e progresso. A página do espaço mostra os indicadores, as pastas, as listas e os documentos; a da pasta, suas listas e documentos.
- **Lista**: as ações são as mesmas ações do painel (5W2H, checklist, subações, prazo, comentários, evidências e histórico), então também aparecem em Planos de Ação, Minhas ações e nas notificações. Há a linha **+ Adicionar ação** (título, responsável e prazo, tecle Enter), o botão **+ Nova ação** (formulário completo), busca, filtro de status (começa em Em aberto) e os modos **☰ Lista** e **▦ Quadro** (arrastar o cartão muda o status).
- O formulário da ação ganhou o campo **Lista (Espaços)**, para colocar, trocar ou tirar a ação de uma lista. Uma ação de projeto ou reunião também pode ficar numa lista. Em Planos de Ação, a origem mostra a lista com link.
- **Documentos**: editor de texto com negrito, itálico, sublinhado, riscado, título, subtítulo, listas, **lista de tarefas** (clique na caixinha para marcar), citação, linha e link. Botão **Salvar** (ou Ctrl+S); o rodapé mostra quem editou por último e quando. Se outra pessoa salvou o mesmo documento enquanto você editava, o painel avisa e não sobrescreve. O painel pergunta antes de sair de um documento com alterações não salvas.
- **Quem vê e quem altera**: espaço **público** (todos do painel) ou **privado** (só as pessoas escolhidas, quem criou e os administradores). Gestores e administradores criam espaços. Quem criou o espaço (ou um administrador) muda nome, cor, descrição e pessoas, ou exclui. Qualquer pessoa que vê o espaço, menos o perfil Leitor, cria pastas, listas e documentos e edita o texto dos documentos. Renomear, mover ou excluir uma pasta, lista ou documento: quem criou, o dono do espaço ou um administrador. O Leitor só lê. O Membro vê nas listas as ações com que tem vínculo (as mesmas regras de Planos de Ação).
- Excluir um espaço ou pasta exclui o que está dentro. As ações das listas excluídas **não são apagadas**: continuam em Planos de Ação. O painel avisa antes.
- Criar, editar e excluir espaços, pastas, listas e documentos fica registrado no **Monitoramento** (tipo "Espaços").
- Funciona no celular (a árvore vira a primeira tela e cada item abre em tela cheia com o botão ‹ para voltar) e nos temas claro e escuro. O modo demonstração vem com espaços de exemplo.
- Banco: tabela nova `espacos` (criada sozinha na inicialização) e o campo opcional `listaId` na ação, dentro do JSON. A 1.27.0 recusa salvar uma ação que esteja numa lista; por isso o deploy faz um `pg_dump` antes.

## 1.27.0 · não publicada

- **Ambiente de testes**: a variável `AMBIENTE` (por exemplo `AMBIENTE=teste`) marca o painel com uma faixa laranja no topo de todas as telas, inclusive a de entrada, com o texto "TESTE · ambiente de testes, não é a produção" (no celular, só "TESTE"). O título da aba do navegador ganha `[TESTE]` na frente. Sem a variável, a produção fica exatamente como antes.
- O README explica como montar a cópia de testes: outro banco (cópia da produção), outro endereço e SMTP vazio para nenhum e-mail sair do teste.
- Sem mudança no banco.

## 1.26.0 · não publicada

- Na tela de um projeto, a aba **Ações** ganhou **colunas personalizadas**. No fim do cabeçalho da tabela há um botão **+** (Adicionar coluna). A pessoa dá um nome e escolhe o tipo: **Texto**, **Número**, **Data**, **Lista de opções** (com as opções, uma por linha) ou **Sim / Não**.
- A coluna vale para o **projeto**: todos que veem o projeto enxergam a coluna e os valores. Até 20 colunas por projeto, com nomes distintos.
- **Quem criou a coluna** (e os administradores) pode renomeá-la, mudar as opções da lista ou removê-la, clicando no nome da coluna no cabeçalho. Os demais veem só as informações (tipo e quem criou). O tipo não muda depois de criada.
- Os valores são preenchidos **direto na tabela**: clique na célula, digite e tecle Enter (Esc cancela); lista abre a escolha; Sim / Não é uma caixa de marcar. Preenche quem edita a ação (responsável e gestores) e também quem criou a coluna, em qualquer ação do projeto. Cada mudança fica no Histórico da ação.
- No formulário da ação (aba 5W2H) aparece a seção **Colunas do projeto** com os mesmos campos.
- O **⬇️ Exportar Excel** inclui as colunas personalizadas no fim da planilha (datas e números como datas e números do Excel).
- No celular a tabela vira cartões: os valores aparecem em cada cartão e o botão **▦ Colunas** da barra lista, cria e edita as colunas.
- Remover uma coluna (ou tirar uma opção da lista) apaga os valores correspondentes; o painel avisa antes. O registro fica no Histórico do projeto e no Monitoramento.
- Servidor: novo campo opcional `colunas` no projeto e `campos` na ação, dentro do JSON. O servidor registra quem criou cada coluna, só deixa o criador (ou administrador) alterar/remover, só deixa um Membro preencher valores de colunas que ele criou (ou de ações sob sua responsabilidade) e limpa valores de colunas removidas. A 1.25.0 recusa salvar projetos/ações com esses campos; por isso o deploy faz um `pg_dump` antes.

## 1.25.0 · não publicada

- Ao clicar em **↳ Tornar subação** num comentário, abre um pequeno formulário com **Responsável** (já vem com o responsável pela ação) e **Prazo para conclusão**. Os dois campos são opcionais; o formulário lembra o prazo da ação e avisa se o prazo da subação ficar depois dele.
- No **Checklist**, cada subação mostra o responsável e o prazo. Quem edita a ação (responsável e gestores) pode trocar os dois ali mesmo; a mudança fica no Histórico. Subação vencida aparece em vermelho com os dias de atraso; perto do prazo, em amarelo.
- O **responsável pela subação** passa a ver a ação (mesmo sendo Membro sem outro vínculo) e pode marcar como feita **só a sua subação**. O servidor recusa qualquer outra mudança dessa pessoa na ação.
- **Minhas ações** ganhou o cartão **↳ Minhas subações**, com as subações em aberto da pessoa, ordenadas por prazo, e uma caixa para marcar como feita. O contador vermelho do menu soma as subações atrasadas.
- **Notificações** novas: subação atribuída a você, prazo da subação chegando (3 dias) e subação atrasada.
- A regra da 1.15.0 continua: a ação só conclui com todas as subações feitas. O prazo da subação não muda o status da ação.
- Banco: dois campos opcionais (`resp`, `prazo`) nos itens do checklist, dentro do JSON da ação. Não há tabela nova. Voltar para a 1.24.0 funciona, mas a 1.24.0 recusa salvar uma ação que tenha subação com responsável ou prazo; por isso o deploy faz um `pg_dump` antes.

## 1.24.0 · não publicada

- Na tela de um projeto, a aba **Ações** ganhou um filtro de **Status**. Ao abrir um projeto, a aba já mostra só as ações **Em andamento**. As opções são Em andamento, Não iniciada, Atrasada, Concluída, Cancelada, Em aberto (todas) e Todos os status, cada uma com a quantidade de ações entre parênteses. Ao lado aparece "X de Y ações".
- O status segue a mesma regra de Planos de Ação: uma ação em aberto com prazo vencido conta como **Atrasada** (não como Em andamento).
- Quando o filtro não tem nenhuma ação, a aba avisa e oferece o link "Ver todas as ações". O filtro volta para Em andamento sempre que se abre um projeto.
- O botão **⬇️ Exportar Excel** passa a exportar **só as ações exibidas** pelo filtro. A planilha informa o filtro usado no subtítulo (por exemplo "Filtro de status: Em andamento · 3 de 10 ações do projeto") e o nome do arquivo leva o status. Para exportar tudo, escolha "Todos os status".
- Só muda o navegador (`public/portal-do-gestor.html`). Sem mudança no servidor ou no banco. Voltar para a versão anterior é seguro.

## 1.23.0 · não publicada

- Na tela de um projeto, a aba **Ações** ganhou o botão **⬇️ Exportar Excel**, ao lado de "+ Nova ação no projeto". Ele baixa as ações daquele projeto numa planilha **.xlsx** de verdade (não CSV), que abre direto no Excel, LibreOffice e Google Planilhas.
- A planilha traz o nome do projeto, quem emitiu e quando, o total de ações, concluídas, atrasadas e o progresso. As colunas são O quê, Por quê, Onde, Como, Quem, Quando (prazo), Prazo original, Reprogramações, Status, Prioridade, % conclusão, Quanto custa, Origem, Checklist, Comentários, Criada em e Criada por.
- Datas saem como datas do Excel (dd/mm/aaaa) e o % como porcentagem, então dá para ordenar e filtrar. O cabeçalho fica fixo, com filtro automático, e o status vem colorido (Atrasada, Em andamento, Concluída). Na impressão, a planilha cabe na largura de uma página em paisagem.
- O botão aparece para todos que veem o projeto, inclusive quem só tem leitura. Fica desativado quando o projeto não tem ações.
- A planilha é montada no navegador por um gerador próprio (`public/xlsx.js`), sem biblioteca nova e sem mudança no servidor ou no banco. Voltar para a versão anterior é seguro.

## 1.21.0 · não publicada

- Nova aba **🖥️ Monitoramento** no menu Administração, logo abaixo de Usuários. Ela aparece e funciona **só para o perfil Administrador**: os demais perfis não veem o item no menu e a API (`POST /api/auditoria`) responde "Acesso restrito à administração".
- Registra os **acessos**: entrada no sistema, primeiro acesso, saída, login recusado (com o motivo: senha incorreta e qual tentativa, e-mail não cadastrado, usuário bloqueado ou inativo), troca de senha, pedido de recuperação e envio (ou falha) dos e-mails de acesso.
- Registra as **atividades**: quem criou, editou ou excluiu projetos, reuniões, ações, indicadores, usuários, departamentos, áreas e avisos. O detalhe mostra o que mudou, por exemplo "Status: Em andamento → Concluída", "Prazo reprogramado de 10/12 para 20/12", "Equipe: + Ana R.", o texto do comentário ou o mês do resultado lançado. Também registra bloqueios e redefinições de senha feitos pelo administrador, reenvio de convite e download de anexos.
- Cada registro guarda data e hora, pessoa, IP e dispositivo (computador ou celular, navegador e sistema). Atrás do proxy reverso o IP vem do cabeçalho `X-Real-IP` do traefik.
- A tela mostra os totais do período (acessos e pessoas diferentes, itens criados, edições e exclusões, falhas e recusas), **quem está conectado agora**, as pessoas mais ativas e um gráfico de registros por dia.
- Filtros por período (hoje, 7, 30 ou 90 dias, todo o histórico ou datas personalizadas), pessoa, tipo de registro, só falhas, e busca por pessoa, item, detalhe ou IP. Clicar numa pessoa filtra os registros dela; clicar no item abre o projeto, a reunião, a ação ou o indicador.
- Botão **Exportar planilha** (CSV para o Excel, até 20 mil registros por vez). O cartão "Registro de acessos" da tela Usuários ganhou o atalho "ver monitoramento completo".
- O conteúdo da Pasta Segura não é registrado. Os registros ficam guardados por 400 dias (limite de 300 mil linhas) e os mais antigos são apagados sozinhos.
- Funciona no celular (registros em cartões) e nos temas claro e escuro. O modo demonstração vem com uma semana de registros de exemplo.
- Banco de dados: tabela nova `auditoria` (criada sozinha na inicialização). Voltar para a 1.20.0 é seguro: a tabela é ignorada.

## 1.20.0 · não publicada

- Novo **📢 Quadro de avisos** no menu, logo abaixo do Dashboard. Gestores e administradores publicam comunicados; as demais pessoas só leem.
- Ao publicar, quem escreve escolhe **para quem é o aviso**: todos os usuários, ou qualquer combinação de departamentos, áreas / setores, perfis (Gestor, Membro…) e pessoas específicas. Recebe o aviso quem se encaixar em qualquer item marcado. A tela mostra na hora quantas pessoas o aviso vai alcançar.
- Departamento e área usam o cadastro da aba Áreas e Departamentos: a pessoa recebe pelo seu setor, pelo departamento do seu setor ou pela "Área / departamento sob gestão" do cadastro.
- Cada pessoa vê **só os avisos destinados a ela**. A regra vale no servidor: os outros avisos nem chegam ao navegador, e só Gestor e Administrador conseguem publicar, editar ou excluir (a API recusa os demais perfis).
- Gestor edita e exclui os avisos que publicou; Administrador gerencia todos. A aba "Publicados por mim" (ou "Todos os avisos", para o administrador) mostra o público de cada aviso e os encerrados.
- Importância (Normal, Importante, Urgente), opção de fixar no topo e data de validade opcional: depois dela o aviso sai do quadro de quem recebeu e fica como "Encerrado" para quem publicou.
- Botão **✓ Li o aviso**. Quem publicou vê "Lido por X de Y" e a lista de quem já leu e de quem ainda não leu.
- Avisos não lidos aparecem no sino de notificações, com contador no menu e um cartão no topo do Dashboard. O quadro atualiza sozinho nas telas abertas.
- Funciona no celular e nos temas claro e escuro. O modo demonstração vem com avisos de exemplo.
- Banco de dados: duas tabelas novas, `avisos` e `avisos_leitura` (criadas sozinhas na inicialização). Voltar para a 1.19.0 é seguro: as tabelas são ignoradas.

## 1.19.0 · não publicada

- CAPTCHA de acesso: a tela de login ganhou o campo **Código de verificação**, com uma imagem de 5 números tortos e riscados. Sem o código certo o servidor nem confere o e-mail e a senha, o que dificulta robôs que testam senhas em massa.
- O **Esqueci minha senha** também exige o código, para que ninguém dispare e-mails de recuperação em massa.
- O CAPTCHA é próprio do painel: o servidor desenha a imagem (PNG) e guarda a resposta só na memória. Não usa Google, Cloudflare nem outro serviço externo, não precisa de chave nem de variável nova no `.env`, e a resposta não vai para o navegador.
- Cada código vale uma tentativa e expira em 5 minutos. Errou o código: a tela avisa, mostra um código novo e mantém o e-mail e a senha digitados. O botão ↻ gera outro código se a imagem estiver difícil de ler.
- No celular o campo abre o teclado numérico. Funciona no tema claro e no escuro, e no modo demonstração.
- Limite de 120 imagens por minuto por IP (atrás do proxy reverso, para o painel inteiro), para que ninguém ocupe o servidor só pedindo imagens.
- Reiniciar a aplicação descarta os códigos pendentes: quem estava com a tela de login aberta só precisa digitar o código novo que aparece.
- Banco de dados: sem mudança.

## 1.18.0 · não publicada

- Recuperação de senha pela tela de login: a pessoa digita o e-mail e clica em **Esqueci minha senha**. O painel envia para esse e-mail uma senha temporária, válida por 1 hora. Ao entrar com ela, o portal exige a criação de uma nova senha (a mesma tela do primeiro acesso).
- A senha atual continua valendo até a senha temporária ser usada. Assim, um pedido feito por outra pessoa não tranca ninguém para fora. Se a pessoa entrar com a senha atual, a senha temporária pendente deixa de valer. Um novo pedido substitui o anterior.
- A tela responde sempre a mesma mensagem, exista ou não o e-mail, e o envio acontece depois da resposta (o tempo de resposta também não revela se a conta existe).
- Limites: até 3 e-mails de recuperação por hora para o mesmo endereço (os excedentes são ignorados em silêncio) e até 30 pedidos a cada 15 minutos por IP (acima disso a tela pede para aguardar). Atrás do proxy reverso todos chegam com o mesmo IP, por isso esse limite é folgado; a proteção contra excesso de e-mails é o limite por endereço.
- Quem foi bloqueado por errar a senha 5 vezes pode se desbloquear com a recuperação. Usuários inativos ou bloqueados pelo administrador não recebem e-mail.
- O registro de acessos mostra "recuperação de senha solicitada", "senha de recuperação enviada por e-mail" (ou a falha) e "entrou com a senha temporária de recuperação".
- Usa o mesmo SMTP dos convites e da 1.17.0; o link do e-mail usa `PUBLIC_ORIGIN`. Nenhuma variável nova. No modo demonstração não há e-mail: a senha temporária aparece no console do servidor.
- Banco de dados: tabela nova `password_recovery` (criada sozinha na inicialização; guarda só o hash da senha temporária e a validade). Voltar para a 1.17.0 é seguro: a tabela é ignorada.

## 1.17.0 · não publicada

- Todo usuário novo recebe por e-mail as credenciais de primeiro acesso: endereço do painel, login (e-mail) e uma senha temporária. No primeiro login o portal continua exigindo a troca por uma senha pessoal.
- O botão 🔑 Senha (redefinir senha) da aba Usuários também envia a nova senha temporária por e-mail.
- O administrador vê o resultado do envio. Se o SMTP falhar, o cadastro fica salvo, a senha temporária aparece na tela para ser compartilhada e há o botão **Gerar nova senha e reenviar**. Sem SMTP configurado, o comportamento é o de antes (o administrador repassa os dados).
- O envio usa o mesmo SMTP dos convites de reunião (`SMTP_HOST`, `SMTP_FROM` etc.). O link do e-mail usa `PUBLIC_ORIGIN` ou, sem ela, o endereço pelo qual o administrador acessou o painel. Nenhuma variável nova.
- O registro de acessos mostra "credenciais enviadas por e-mail" ou "falha no envio das credenciais por e-mail". A senha temporária não é guardada em texto no banco.
- Banco de dados: sem mudança de estrutura.

## 1.16.0 · não publicada

- Gestão de Metas com controle de acesso: quem não é Administrador só vê os indicadores com que tem vínculo ou que são do seu departamento / setor. Vínculo = responsável, quem criou, pessoa vinculada ou responsável por um plano de ação ligado ao indicador. Departamento / setor = mesma área / setor da pessoa, mesmo departamento (regra da aba Departamentos) ou a "Área / departamento sob gestão" do cadastro.
- A regra vale no servidor: os indicadores fora do acesso nem chegam ao navegador, e um salvamento não consegue alterá-los. Dashboard, Departamentos e Calendário seguem a mesma regra. Administradores continuam vendo tudo (com a barra "Visão" da 1.14.0).
- Novo indicador / Editar indicador ganhou a aba opcional **👥 Pessoas vinculadas**, com a lista de pessoas e busca. Só quem criou o indicador ou um administrador altera essa lista; indicadores criados antes da 1.16.0 (sem criador registrado) podem ser ajustados por gestores e administradores.
- O detalhe do indicador mostra quem tem acesso e as pessoas vinculadas, com o botão "Vincular pessoas".
- O servidor registra quem criou cada indicador novo (`criadoPor`). Mudanças nas pessoas vinculadas ficam no histórico do indicador.
- Banco de dados: sem tabela nova. Os indicadores (no JSON do workspace) ganham os campos opcionais `criadoPor` e `vinculados`. Voltar para a 1.15.0 depois de usar a aba exige restaurar o backup do banco feito antes do deploy.

## 1.15.0 · não publicada

- Planos de Ação → Comentários: cada comentário ganhou o botão **↳ Tornar subação**. A subação entra no Checklist da ação com a etiqueta "Subação", e o comentário passa a mostrar "Subação em aberto" ou "Subação concluída" (um clique leva ao Checklist).
- A ação só pode ser concluída quando todas as suas subações estiverem feitas. A regra vale no formulário 5W2H, no quadro Kanban, no "marcar como concluída" de Minhas ações e também no servidor. O formulário mostra quantas subações faltam.
- Se uma subação for desmarcada numa ação já concluída, a ação volta para "Em andamento".
- Tarefas comuns do checklist continuam como antes (não bloqueiam a conclusão). Para desfazer uma subação, remova-a no Checklist (✕); o comentário volta a oferecer o botão.
- O botão aparece para quem pode editar a ação (gestores e o responsável) e só enquanto a ação está em aberto.
- Banco de dados não muda de estrutura (as subações ficam no checklist da ação, já existente). Versões anteriores ignoram a ligação com o comentário.

## 1.14.0 · não publicada

- Visão por departamento para administradores: Dashboard, Projetos, Reuniões, Planos de Ação, Gestão de Metas, Equipe e Calendário ganharam uma barra "Visão" com três botões: **Todos** (como era antes), **Meu departamento** (só o departamento da área / setor do administrador) e **Outros departamentos** (com um seletor para escolher qual departamento ver).
- Com um departamento escolhido, aparece também o seletor de área / setor ("Todo o departamento" ou um setor específico; o setor do próprio administrador vem marcado como "meu setor").
- Usa a mesma regra da aba Departamentos: projetos, reuniões e ações entram no departamento das pessoas envolvidas; indicadores, no departamento da sua área.
- A escolha vale para todas essas abas ao mesmo tempo e fica guardada no navegador de cada administrador. O padrão é "Todos".
- Exportações de Planos de Ação (Excel/PDF) e de Metas seguem a visão escolhida.
- Gestores, membros e leitores não veem a barra; as restrições do perfil Membro continuam iguais.
- Banco de dados não muda.

## 1.13.0 · não publicada

- Projetos: a aba abre mostrando só os projetos em andamento e em planejamento. O filtro de status ganhou a opção "Em andamento e planejamento" e continua permitindo escolher "Todos os status" ou um status específico.
- Planos de Ação: a aba abre mostrando só as ações em aberto (não iniciadas, em andamento e atrasadas). Para ver concluídas e canceladas, escolha "Todos os status" ou clique em "Limpar filtros".
- Ao entrar pelo menu, as duas abas voltam sempre a esse filtro inicial. Os atalhos do Dashboard (ações atrasadas, por responsável etc.) continuam abrindo com o filtro do atalho.
- Banco de dados não muda.

## 1.12.0 · não publicada

- Nomes das pessoas aparecem abreviados em todo o painel: primeiro nome completo e iniciais dos sobrenomes ("Eduardo Rodrigues Fernandes" → "Eduardo R. F."). Partículas como de, da, do, dos e das são omitidas ("Maria da Silva Souza" → "Maria S. S.").
- Vale para o topo e o menu da conta, listas, cartões, seletores de responsável e participantes, comentários, históricos, registro de acessos e Usuários.
- Se duas pessoas ficarem com a mesma abreviação, as duas aparecem com o nome completo para não confundir.
- O nome completo continua gravado e aparece no formulário de cadastro, na dica ao passar o mouse (ou tocar no avatar), nos relatórios impressos/exportados (ata, 5W2H, CSV) e nos convites por e-mail. A busca continua encontrando pelo nome completo.
- Banco de dados não muda.

## 1.11.0 · não publicada

- Gestão de Metas: o formulário "Novo indicador" foi reorganizado em seções (Como medir, Responsabilidade, Etapas) e passou a trazer as opções prontas para escolher.
- Modelos de indicador no topo (Percentual, Prazo em dias, Receita, Custo, Quantidade, Horas paradas, Produtividade t/h): um clique preenche unidade, polaridade, tolerância e os exemplos de nome e fórmula. Tudo pode ser ajustado depois.
- Unidade vira lista (%, dias, h, qtde, un, R$, t, t/h) com a opção "Outra…" para digitar qualquer unidade. Indicadores antigos com unidade própria continuam funcionando.
- Polaridade em botões (↑ Maior é melhor, ↓ Menor é melhor, = Igual à meta) e tolerância em botões (Sem, 2%, 5%, 10%, 15%, 20% ou Outra), com uma explicação ao vivo de quando o resultado fica amarelo ou vermelho.
- A meta padrão mostra a unidade ao lado do número.
- Etapas: botões que inserem listas prontas (Fechamento mensal, Coleta de dados, Inspeção / auditoria), sem duplicar as que já estão escritas.
- Banco de dados não muda.

## 1.10.1 · não publicada

- Minhas ações no celular (telas até 767 px): o título de cada ação passa a ocupar a linha inteira (até duas linhas) e a origem fica logo abaixo; a barra de progresso, o prazo e a prioridade vão para uma linha própria embaixo. Antes, esses itens ocupavam a largura toda e o título aparecia cortado em uma letra. Vale para as quatro seções (Atrasadas, Vencem em 7 dias, Demais em aberto e Concluídas).
- Desktop e tablet não mudam.

## 1.10.0 · não publicada

- Nova aba "Pasta Segura" (menu Pessoas), com três seções: Tarefas, Lembretes e Anotações.
- Privacidade: cada pessoa vê e altera só os próprios itens, em qualquer perfil, inclusive Administrador. O servidor envia a cada sessão apenas a pasta do próprio usuário e recusa editar ou excluir item de outra pessoa, mesmo sabendo o código dele.
- Tarefas: adicione com Enter, com prazo opcional; marque como feita, renomeie direto na lista, edite o prazo, exclua e limpe as concluídas. Atrasadas aparecem em vermelho e as do dia, em destaque.
- Lembretes: título, data, hora e detalhes. Ficam agrupados em Vencidos, Hoje, Próximos e Concluídos; os vencidos podem ser adiados em 1 hora ou para amanhã no mesmo horário.
- Avisos: lembretes vencidos e tarefas atrasadas ou do dia entram no sino de notificações e no contador do menu. Com o Portal aberto, o lembrete que vence mostra um aviso na tela, e quem ativar os avisos do navegador recebe a notificação mesmo com o Portal em outra aba.
- Anotações: título e texto livre (até 20 mil caracteres), busca, fixar no topo e data da última edição.
- Limites: até 500 itens de cada tipo por pessoa. Ao excluir um usuário, a pasta dele é apagada junto.
- Banco: nova tabela `pasta_segura`, criada automaticamente ao iniciar. Os dados existentes não mudam, e a 1.9.0 continua funcionando com o banco (ela só ignora a tabela nova).

## 1.9.0 · não publicada

- Nova aba "Checklist" no plano de ação: cadastre as tarefas da ação, marque cada uma ao concluir, renomeie, reordene (↑ ↓) e remova. A aba mostra o contador (ex.: "Checklist (3/5)") e a barra de progresso.
- Cada tarefa feita registra quem marcou e em que dia (preenchido pelo servidor). Desmarcar limpa o registro.
- O % de conclusão da ação não muda sozinho: quando o checklist está à frente, o Portal sugere "Usar X% na conclusão"; com todas as tarefas feitas, sugere "Marcar a ação como concluída".
- Podem alterar o checklist os gestores, os administradores e o Membro responsável pela ação. Os demais veem a lista em modo leitura. Tudo fica registrado no Histórico da ação.
- A lista de ações, o Kanban e Minhas ações mostram ☑ 3/5 ao lado da ação. A exportação para Excel ganha a coluna "Checklist".
- Até 100 tarefas por ação, com até 300 caracteres cada.
- O banco não ganha tabelas novas: o checklist é gravado junto com a ação. Mas a 1.8.0 não aceita salvar dados com checklist; para voltar à 1.8.0 depois de usar o checklist, restaure o backup feito antes do deploy.

## 1.8.0 · não publicada

- O perfil Membro passa a ver apenas os projetos, reuniões e ações com que tem vínculo. O filtro é aplicado no servidor: os demais itens não são enviados ao navegador.
- Projeto: a pessoa é responsável, faz parte da equipe ou é responsável por alguma ação do projeto.
- Reunião: a pessoa organiza, participa ou é responsável por alguma ação nascida da reunião.
- Ação: a pessoa é responsável ou criou a ação, ou a ação pertence a um projeto ou reunião visível para ela.
- O dashboard, a agenda, o calendário, a busca e a aba Departamentos do Membro passam a contar só esses itens.
- Anexos e evidências de itens sem vínculo não podem ser baixados pelo Membro, e ao salvar o servidor mantém intactos os itens que ele não vê.
- Administrador, Gestor e Leitor continuam vendo tudo. Indicadores não mudam.
- O banco não muda nesta versão.

## 1.7.0 · não publicada

- A aba Departamentos agora agrupa tudo por departamento: cada cartão mostra as áreas, as pessoas, os projetos ativos, as próximas reuniões, as ações abertas e atrasadas e os indicadores.
- Ao abrir um departamento, as abas Resumo, Projetos, Reuniões (próximas e anteriores), Ações (em aberto ou todas), Indicadores e Pessoas mostram os itens dele, com filtro por área / setor.
- Regra: a pessoa pertence ao departamento da sua área. Projetos e reuniões entram nos departamentos do responsável, da equipe, do organizador e dos participantes; ações, no departamento de quem é responsável; indicadores, no departamento da sua área.
- Pessoas sem área, ou em áreas sem departamento, aparecem em "Sem departamento".
- O banco não muda nesta versão.

## 1.6.1 · não publicada

- Equipe do projeto e participantes da reunião começam recolhidos: aparece só um resumo com os escolhidos (por exemplo, "Ana Ribeiro, Bruno Costa e mais 3") e o total. Ao clicar, a lista abre.
- O campo de busca aparece sempre que a lista é aberta, já com o cursor nele. "Marcar todos" vira "Marcar encontrados" durante a busca, e Enter na busca não envia o formulário.

## 1.6.0 · não publicada

- Nova aba "Áreas e Departamentos": gestores e administradores cadastram, renomeiam e excluem departamentos e áreas / setores. Cada área / setor pode pertencer a um departamento.
- Na primeira inicialização, o cadastro é criado automaticamente com as áreas que já estavam em uso nas pessoas e nos indicadores. Nenhum dado existente é alterado.
- O campo "Área / setor" do membro e do indicador passa a ser escolhido da lista cadastrada, agrupada por departamento. Renomear uma área atualiza as pessoas e os indicadores que a usam.
- Uma área em uso não pode ser excluída. Ao excluir um departamento, as áreas dele ficam "Sem departamento".
- A tela Departamentos mostra a qual departamento cada área pertence.
- Equipe do projeto e participantes da reunião viram uma lista vertical, uma pessoa por linha, com avatar, cargo e área, busca, "Marcar visíveis", "Limpar" e contador. No celular as linhas são maiores para o toque.
- Abas abertas antes da atualização continuam salvando sem apagar o cadastro de áreas.

## 1.5.0 · não publicada

- Usuários no celular e no tablet: cada usuário vira um cartão com avatar, nome, cargo, e-mail, perfil, situação, último acesso e botões de ação com rótulo. No desktop a tabela continua igual.
- "O que cada perfil pode fazer" no celular: a permissão fica em cima e os quatro perfis lado a lado, com ✔ em verde, — em cinza e "só as suas" em destaque.
- O botão flutuante (por exemplo, "+ Novo usuário") encolhe para um círculo "+" ao rolar a tela para baixo e volta ao rolar para cima, sem cobrir o conteúdo.
- O histórico de reprogramações da ação também aparece em cartões no celular.
- Tabelas podem pedir o formato de cartões no celular com o atributo `data-cards`.

## 1.4.0 · não publicada

- Identidade visual da Proagro: paleta verde (#00703C) com destaque amarelo (#FFD100), nos temas claro e escuro, com contraste mínimo de 4,5:1 nos textos.
- Tela de entrada com o logotipo da Proagro e a faixa "No campo e na cidade" sobre o fundo verde da marca.
- Menu lateral em degradê verde com o logotipo, item ativo marcado em amarelo e links em verde.
- Novo favicon (o "P" com a folha) e ícones de instalação com o logotipo. O `icone.svg` foi substituído por `favicon.png`.

## 1.3.0 · não publicada

- O banco passa a ser o PostgreSQL (versão 12 ou superior), configurado por `DATABASE_URL` no `.env`. O SQLite deixa de ser usado pelo servidor.
- Novo comando `npm run migrar-sqlite` copia um `painel.sqlite` existente para o PostgreSQL e confere linhas, dados do painel e anexos antes de gravar.
- A demonstração usa o schema `demo` do mesmo banco, separado dos dados reais.
- As sessões abertas são avisadas das alterações pelo próprio PostgreSQL (LISTEN/NOTIFY), inclusive as feitas pelo comando de recuperação do administrador.

## 1.2.0 · não publicada

- Celular e tablet: cabeçalho de uma linha com o título da tela, busca aberta por ícone e menu da conta com tema, senha e saída.
- Barra inferior com Início, Minhas ações, Reuniões, Metas e Mais. A ação principal de cada tela fica num botão flutuante e as ações secundárias ficam em "Mais ações".
- Texto com corpo de 16 px e mínimo de 12 px. Indicadores em duas colunas e cartões das tabelas com os campos lado a lado.
- Filtros mostram a quantidade ativa e chips para remover cada um. Abas sinalizam quando há mais opções. Kanban escolhe a coluna por chips.
- Formulário de ação com os campos obrigatórios primeiro, teclado numérico no custo e atalhos de 0 a 100% no progresso. Toque no avatar mostra o nome.
- Matriz de metas abre no mês atual. Agenda com dia da semana. Avisos não cobrem mais os botões do modal.
- Ícone e manifest para instalar o portal na tela inicial. Respostas comprimidas e arquivos estáticos em cache com versão.
- Corrigido: rótulos dos cartões apareciam nas tabelas do desktop.

## 1.1.0 · 27/11/2026

- Interface mobile-first com transições em 480, 768, 1024 e 1280 px. A composição do desktop continua disponível na largura original.
- Menu móvel, filtros recolhíveis, abas com rolagem interna e modais de tela cheia com cabeçalho e controles de ação acessíveis.
- Registros operacionais em cartões no celular. Tabelas largas com rolagem interna, cabeçalho e primeira coluna fixos em telas pequenas. Colunas secundárias podem ser reveladas.
- Indicadores em uma, duas, quatro ou seis colunas conforme a largura. Valores grandes podem ser expandidos com um toque.
- Calendário em agenda no celular e no tablet, Kanban com troca de status por toque e cronograma e gráfico de metas adaptados a telas estreitas.
- Buscas locais com debounce de 180 ms. Paginação de listas e tabelas extensas. Os totais, os filtros e as exportações usam o conjunto completo.
- Ajustes de contraste, foco visível, navegação por teclado, rótulos, campos de telefone e alvos de toque.
