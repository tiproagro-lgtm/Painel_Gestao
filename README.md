# Painel de Gestão

Consulte o [changelog](CHANGELOG.md) e o [checklist de responsividade](CHECKLIST-RESPONSIVIDADE.md) para validar a interface em celulares, tablets e desktop.

O portal HTML original usa um backend em Node.js e PostgreSQL. O servidor entrega a interface, valida sessões e permissões e armazena projetos, reuniões, ações, usuários e arquivos.

As sessões abertas recebem as alterações automaticamente. Enquanto um formulário estiver aberto ou um campo da página estiver em edição, o portal aguarda o fim da interação antes de atualizar a tela. Se a versão mudou antes de você salvar, o servidor preserva a alteração já gravada e pede que você repita a sua.

## Gestão de Metas

- O menu **Gestão de Metas** mostra metas e resultados por mês, etapas de fechamento, prazo de lançamento e atingimento anual. Ele inclui filtros, visualização do histórico e exportação CSV para Excel.
- Gestores e administradores cadastram indicadores e definem as metas. O responsável com perfil de membro pode lançar o realizado e marcar etapas. Resultados fora da faixa exigem uma análise. Um plano de ação criado pelo indicador fica vinculado ao mês escolhido.
- O banco existente recebe o novo módulo na próxima inicialização. Os indicadores de exemplo fazem parte do modo de demonstração.

## Banco de dados (PostgreSQL)

O painel precisa de um **PostgreSQL 12 ou superior** e de um banco vazio com um usuário dono dele. Exemplo no `psql` como administrador do PostgreSQL:

```sql
CREATE USER painel WITH PASSWORD 'troque-esta-senha';
CREATE DATABASE painel OWNER painel;
```

Informe a conexão no arquivo `.env` na raiz do projeto (veja `.env.example`):

```dotenv
DATABASE_URL=postgres://painel:troque-esta-senha@127.0.0.1:5432/painel
```

As tabelas são criadas na primeira execução. Os dados reais ficam no schema `public` (ajustável por `PAINEL_SCHEMA`) e a demonstração usa o schema `demo` (ajustável por `PAINEL_SCHEMA_DEMO`). Para um PostgreSQL em outro servidor que exija TLS, acrescente `?sslmode=require` ao endereço.

### Migrar os dados do SQLite

Para levar os dados de uma instalação anterior (até a versão 1.2.0), pare o servidor, faça uma cópia de segurança da pasta `data` e execute:

```powershell
npm.cmd run migrar-sqlite -- data/painel.sqlite
```

O comando copia usuários, senhas, sessões, anexos, histórico de acessos, notificações lidas e a fila de convites dentro de uma única transação e confere o resultado. Se algo falhar, nada é gravado. Ele recusa um banco que já tenha dados do painel. Para apagar esses dados e copiar de novo, acrescente `--substituir`. Para a demonstração, use `npm.cmd run migrar-sqlite -- data/demo.sqlite --demo`. O arquivo SQLite não é alterado.

## Executar no Windows

Com **Node.js 24 ou superior** e o `DATABASE_URL` configurado, execute o comando abaixo no PowerShell da pasta do projeto.

```powershell
npm.cmd ci
npm.cmd start
```

Abra [o Painel de Gestão](http://127.0.0.1:3000). Na primeira execução, o terminal mostra o e-mail do administrador inicial e a senha temporária. O portal pede uma nova senha no primeiro acesso.

Para testar com os exemplos do HTML original, execute `npm.cmd run demo`. O painel mostra as contas de exemplo na tela de entrada e usa o schema `demo`, separado dos dados reais.

## Ambiente de testes

Para testar uma versão nova antes da produção, rode uma segunda cópia do painel com **outro banco** e **outro endereço**, e configure no `.env` dessa cópia:

```dotenv
AMBIENTE=teste
PUBLIC_ORIGIN=https://teste-gestao.seudominio.com.br
DATABASE_URL=postgres://painel_teste:senha@127.0.0.1:5432/painel_teste
SMTP_HOST=
SMTP_FROM=
CALENDAR_RSVP=0
```

- `AMBIENTE` coloca uma faixa laranja no topo de todas as telas (e `[TESTE]` no título da aba), para ninguém confundir com a produção. Sem essa variável, nada muda.
- Deixe o SMTP vazio: o banco de testes costuma ser uma cópia da produção, com e-mails reais e convites na fila. Sem SMTP, nenhum e-mail sai do ambiente de testes e a caixa de entrada não é lida (as respostas de calendário continuam indo só para a produção).
- O banco de testes pode ser recriado a qualquer momento a partir de um `pg_dump` da produção. O que se faz no teste nunca volta para a produção.

## Operação

- `PORT` define a porta (padrão `3000`). `DATABASE_URL` indica o PostgreSQL.
- Antes da primeira execução, você pode definir `ADMIN_EMAIL` e `ADMIN_PASSWORD` no ambiente para escolher o e-mail e a senha temporária iniciais.
- Se perder o acesso de administrador, execute `npm.cmd run recuperar-admin -- admin@painel.local` no servidor, usando o e-mail da conta e o mesmo `DATABASE_URL` da aplicação. O comando gera uma senha temporária e encerra as sessões dessa conta.
- Para disponibilizar o portal pela rede, configure um proxy reverso com HTTPS e defina `SECURE_COOKIE=1` e `PUBLIC_ORIGIN` com a origem HTTPS do portal. O servidor escuta em `127.0.0.1` por padrão. Configure o proxy para transmitir `/api/updates` sem buffering.
- Anexos e evidências novos são guardados no PostgreSQL e podem ser baixados pelo portal. O limite é de 5 MB por arquivo. Os anexos fictícios da demonstração têm apenas os metadados do HTML original.
- A tela de entrada e o "Esqueci minha senha" pedem um código de verificação (CAPTCHA) de 5 números, desenhado e conferido pelo próprio servidor. Não precisa de conta externa nem de variável no `.env`.
- Atas são publicadas nas notificações do portal. Com o SMTP configurado, a senha temporária de cada usuário novo (ou redefinida) segue por e-mail para a pessoa, com o link do painel; sem SMTP, o administrador repassa os dados exibidos na tela.
- Dados que tenham sido cadastrados no HTML antigo ficam no armazenamento local daquele navegador. O novo banco começa com o administrador inicial ou com os exemplos no modo de demonstração.

## Convites de reunião por e-mail

No modo normal, cada reunião nova gera um convite com um arquivo `convite.ics` por participante. Uma nova ocorrência agendada recebe seu próprio convite. Ao incluir um participante depois, só ele recebe um convite novo. A ficha da reunião mostra se os convites estão na fila, foram aceitos pelo SMTP ou apresentaram falha.

Configure o SMTP no arquivo `.env` na raiz do projeto e reinicie com `npm.cmd start`. Use o endereço de remetente autorizado pelo seu provedor e as credenciais fornecidas por ele.

```dotenv
SMTP_HOST=smtp.sua-empresa.com.br
SMTP_PORT=587
SMTP_FROM=convites@sua-empresa.com.br
SMTP_USER=convites@sua-empresa.com.br
SMTP_PASS="substitua-pela-credencial-smtp"
```

A porta 587 usa STARTTLS e a 465 usa TLS direto. As reuniões usam o fuso `America/Fortaleza` por padrão, ajustável pela variável `TZ`. O arquivo de calendário envia os horários em UTC para que cada participante veja a hora correspondente no seu calendário.

Sem SMTP, o agendamento fica salvo e os convites permanecem na fila. Ao configurar o envio, o portal processa os convites pendentes das reuniões ainda em andamento ou futuras. Falhas temporárias têm novas tentativas automáticas. O modo de demonstração não envia e-mails.

### Respostas do calendário

Quando o remetente e o usuário SMTP são a mesma conta do Gmail, o painel usa essa caixa como organizadora técnica do arquivo `.ics`. O organizador cadastrado continua identificado no convite. A ficha da reunião mostra **Aceitou**, **Talvez**, **Recusou** ou **Sem resposta** para cada convidado, com base nas respostas do calendário.

O portal verifica a Caixa de entrada por IMAP com TLS na porta 993 a cada 30 segundos enquanto houver convites rastreáveis. Ele registra respostas de calendário recebidas por e-mail e associadas ao convite e ao destinatário. A opção do calendário que grava a decisão sem enviá-la deixa o indicador em **Sem resposta**.

Para reuniões futuras com convites enviados antes desta atualização, o organizador pode usar **Reenviar convites com retorno** na ficha. Isso gera um novo convite de calendário. A cópia anterior pode continuar no calendário dos participantes. Para desativar a consulta automática, configure `CALENDAR_RSVP=0` no `.env`.
