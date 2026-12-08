# Checklist de responsividade

Use contas de demonstração ou registros próprios de teste. Confira os temas claro e escuro. Os critérios de layout são de 360 a 1920 px.

| Tela | Navegador | O que conferir |
| --- | --- | --- |
| 360 px | Chrome Android e Safari iOS | Login, menu hambúrguer, abas e notificações. Abra a ficha de reunião e crie uma ação rápida. Verifique a tela inteira do modal, fechar e salvar, teclado correto e ausência de zoom ao focar campos. Confira cartões das tabelas, expansão de colunas e valores, agenda e troca de status no Kanban. |
| 768 px | Safari iOS/iPadOS e Chrome Android | Duas colunas de KPIs. Teste filtros recolhíveis, leitura do gráfico, teclado virtual, primeira coluna e cabeçalho fixos ao rolar a matriz de metas. |
| 1024 px | Safari iPadOS e Chrome desktop | Navegação lateral, quatro KPIs por linha e formulários com espaço suficiente. Confira notificações, calendário, cronograma e ações de toque quando aplicáveis. |
| 1280 e 1920 px | Chrome desktop | Composição original, tabelas com todas as colunas, filtros visíveis, gráfico e Gantt e arraste no Kanban. Confira modo claro e escuro, exportação CSV e impressão. |

## Verificações em todas as larguras

- [ ] O documento inteiro não rola horizontalmente. Em tabelas extensas, somente a área da tabela rola.
- [ ] Filtros, totais e detalhamento conferem com os dados. Rode uma busca, troque de página e exporte a lista filtrada completa.
- [ ] Tab e Shift+Tab têm foco visível. Escape fecha menu ou modal e o foco retorna ao controle de origem.
- [ ] Consulte, crie e edite registros conforme o perfil. Confirme sincronização entre duas sessões e os fluxos de reunião e de lançamento de metas.
- [ ] Simule rede móvel no DevTools. A busca e a paginação da lista carregada não disparam uma requisição a cada tecla ou mudança de página.
- [ ] Confirme a impressão clara com o modo escuro ativo e a leitura dos estados por texto, além da cor.
