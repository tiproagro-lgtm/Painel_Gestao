# Changelog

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
