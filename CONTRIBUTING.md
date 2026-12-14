# Como contribuir / Contributing

**Português** · [English below](#english)

Obrigado por querer ajudar! Este projeto também é um lugar para **aprender**: se é a sua primeira contribuição em código aberto, você está no lugar certo.

## Primeiros passos

1. Escolha uma issue com a etiqueta [`good first issue`](../../labels/good%20first%20issue) e comente "quero fazer esta". Assim ninguém faz o mesmo trabalho em dobro.
2. Faça um *fork* do repositório e crie uma *branch* com um nome curto: `traducao-espanhol`, `exportar-csv`.
3. Rode o projeto na sua máquina (abaixo), faça a mudança e rode os testes.
4. Abra o *pull request* preenchendo o modelo. Se travar em algo, abra o PR mesmo assim como **rascunho** e pergunte: ajudamos a terminar.

## Rodar na sua máquina

Precisa de **Node.js 20 ou mais novo**. Não precisa instalar banco de dados.

```bash
npm install
npm run dev:server   # terminal 1: API em http://localhost:3000, com dados de exemplo
npm run dev:web      # terminal 2: tela em http://localhost:5173
```

Entre com `admin@example.com` / `demo1234`.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `server/src/crm` | contatos, etapas do funil, histórico |
| `server/src/agenda`, `server/src/tasks` | agenda e tarefas |
| `server/src/whatsapp` | conversas e integração com o WAHA |
| `server/src/seed.ts` | dados de exemplo do modo demonstração |
| `web/src/pages` | uma tela por arquivo |
| `web/src/i18n.ts` | **todos** os textos da tela, em português e inglês |
| `web/src/styles.css` | cores, espaçamentos e componentes visuais |

## Combinados

- **Simples primeiro.** A edição Community é para continuar fácil de entender e de instalar.
- **Todo texto de tela vai em `web/src/i18n.ts`**, em português **e** inglês (o teste falha se faltar um dos dois).
- **Datas no fuso da empresa** (`APP_TIMEZONE`), nunca no relógio do servidor. Use as funções de `server/src/common/timezone.ts` e os formatadores de `web/src/api.ts`.
- **Sem dados reais** em código, testes, prints ou issues: use nomes e telefones inventados e e-mails `@example.com`.
- **Sem segredos** no código: chaves e senhas vão no `.env`, que nunca é versionado.
- Mantenha o aviso de autoria no topo dos arquivos (`SPDX-License-Identifier`) e copie-o nos arquivos novos.
- Rode `npm test` e `npm run build` antes de abrir o PR. O GitHub roda os dois de novo em todo PR.

## Acordo de contribuição

Ao enviar uma contribuição você confirma que a escreveu (ou tem o direito de enviá-la) e concorda que ela fica sob a AGPL-3.0 **e** que LKzRA também pode usá-la, alterá-la e distribuí-la sob outras licenças, inclusive na edição comercial. Os direitos autorais da sua contribuição continuam seus.

Ao participar, você concorda com o [código de conduta](CODE_OF_CONDUCT.md).

---

## English

Thanks for wanting to help! This project is also a place to **learn**: if this is your first open-source contribution, you are in the right place.

### First steps

1. Pick an issue labeled [`good first issue`](../../labels/good%20first%20issue) and comment "I'll take this one", so nobody does the same work twice.
2. Fork the repository and create a short-named branch: `spanish-translation`, `export-csv`.
3. Run the project locally (below), make the change and run the tests.
4. Open the pull request using the template. If you get stuck, open it as a **draft** and ask: we will help you finish.

### Run it locally

You need **Node.js 20 or newer**. No database to install.

```bash
npm install
npm run dev:server   # terminal 1: API on http://localhost:3000, with sample data
npm run dev:web      # terminal 2: interface on http://localhost:5173
```

Sign in with `admin@example.com` / `demo1234`.

### Ground rules

- **Simple first.** The Community edition should stay easy to understand and install.
- **Every on-screen text goes in `web/src/i18n.ts`**, in Portuguese **and** English (a test fails if one is missing).
- **Dates in the business time zone** (`APP_TIMEZONE`), never the server clock.
- **No real data** in code, tests, screenshots or issues; use made-up names, phones and `@example.com` emails.
- **No secrets** in code: keys and passwords live in `.env`, which is never committed.
- Keep the authorship notice at the top of source files (`SPDX-License-Identifier`) and copy it into new files.
- Run `npm test` and `npm run build` before opening the PR. GitHub runs both again on every PR.

### Contributor agreement

By sending a contribution you confirm that you wrote it (or have the right to send it) and you agree that it is licensed under the AGPL-3.0 **and** that LKzRA may also use, change and distribute it under other license terms, including in the commercial edition. You keep the copyright of your contribution.

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md).
