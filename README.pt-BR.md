# CRM Inova Community

[![CI](https://github.com/lkzra2023/crm-inova-community/actions/workflows/ci.yml/badge.svg)](https://github.com/lkzra2023/crm-inova-community/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE) [![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md) [![good first issues](https://img.shields.io/github/issues/lkzra2023/crm-inova-community/good%20first%20issue?label=good%20first%20issues&color=7057ff)](https://github.com/lkzra2023/crm-inova-community/labels/good%20first%20issue)

[English](README.md) · **Português**

Um CRM simples, para instalar no seu próprio servidor, feito para pequenos negócios que vendem e atendem pelo WhatsApp.

- **Tela inicial**: contatos novos, conversas sem resposta, tarefas atrasadas, ganhos do mês e a agenda de hoje.
- **Funil em quadro**: arraste os contatos entre as etapas que você define, com o valor da negociação em cada card e o total por etapa. Mover para uma etapa de perda pede o motivo.
- **Contatos**: busca, etiquetas, responsável, importação de planilha (CSV) e o histórico completo de cada um (anotações, mudanças de etapa, agendamentos, tarefas e mensagens).
- **Agenda**: o seu horário de atendimento, horários livres, agendamentos e comparecimento.
- **Tarefas**: o que a equipe precisa fazer, com prazo e ligado a um contato.
- **Equipe**: administradores e atendentes, um responsável por contato e o filtro "Só os meus".
- **Conversas do WhatsApp**: respostas rápidas (digite `/`), conecte um número pelo QR code (via [WAHA](https://github.com/devlikeapro/waha)) e converse com os contatos. Quem manda mensagem pela primeira vez vira contato sozinho.
- Tela em português e inglês, modo claro e escuro, com o nome, a cor e a moeda da sua empresa.

Esta é a **edição Community**: pequena de propósito, fácil de ler e de rodar. Automações, agentes de IA, campanhas, API oficial do WhatsApp e várias unidades fazem parte da edição comercial.

## Experimente em um minuto (sem banco de dados)

Precisa do Node.js 20 ou mais novo.

```bash
npm install
npm run build --workspace server
PORT=3000 node server/dist/main.js     # modo demonstração: banco em memória com dados de exemplo
npm run dev:web                        # em outro terminal → http://localhost:5173
```

O servidor mostra o login de demonstração no terminal (`admin@example.com` / `demo1234`). Os dados somem quando o servidor para.

## Para usar de verdade, com Docker

```bash
cp .env.example .env      # depois edite: JWT_SECRET, ADMIN_PASSWORD, WAHA_API_KEY, WEBHOOK_SECRET
docker compose up -d
```

Abra http://localhost:8080 e entre com `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

Para conectar o WhatsApp, abra **Conversas → WhatsApp → Conectar** e leia o QR code com o celular (WhatsApp → Aparelhos conectados). Sem WhatsApp, apague o serviço `waha` e deixe `WAHA_URL` vazio.

> O WAHA usa o WhatsApp Web, que não é uma API oficial do WhatsApp. Mandar mensagens em massa ou para quem não pediu pode bloquear o número. Use para conversas reais com quem procurou você.

## Configuração

| Variável | Para que serve |
|---|---|
| `MONGO_URI` | Conexão com o MongoDB. Vazio = modo demonstração (em memória). |
| `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Assinatura das sessões e primeiro usuário administrador (criado na primeira execução). |
| `APP_TIMEZONE` | Fuso horário da empresa (ex.: `America/Sao_Paulo`). Horário de atendimento, horários livres e datas são lidos nele. |
| `DEFAULT_LANGUAGE` | `pt` ou `en`: nome das etapas padrão do funil na primeira execução. |
| `WAHA_URL`, `WAHA_API_KEY`, `WAHA_SESSION` | Ponte com o WhatsApp. |
| `WEBHOOK_SECRET`, `PUBLIC_SERVER_URL` | O WAHA chama `PUBLIC_SERVER_URL/api/webhooks/waha?token=WEBHOOK_SECRET`. |

## Organização do código

```
server/   API em NestJS + MongoDB (login, contatos e funil, agenda, tarefas, configurações, WhatsApp)
web/      Tela em React + Vite (pages/; i18n.ts guarda todos os textos em PT e EN)
```

Testes: `npm test` (os testes do servidor sobem um MongoDB em memória; na primeira vez ele é baixado).

## Comunidade

Este é um projeto feito para **ajudar pessoas**: pequenos negócios que precisam de um CRM sem pagar por usuário, e quem quer aprender programando num código de verdade.

- **Dúvidas ou ideias?** Abra uma conversa em [Discussions](https://github.com/lkzra2023/crm-inova-community/discussions).
- **Quer ajudar?** Escolha uma [`good first issue`](https://github.com/lkzra2023/crm-inova-community/labels/good%20first%20issue) e leia o [guia de contribuição](CONTRIBUTING.md). Quem nunca contribuiu é bem-vindo, e revisamos com paciência.
- **Achou um erro?** Abra uma [issue](https://github.com/lkzra2023/crm-inova-community/issues/new/choose). **Problema de segurança?** Veja o [SECURITY.md](SECURITY.md).
- Todo mundo segue o [código de conduta](CODE_OF_CONDUCT.md). O que muda em cada versão: [CHANGELOG.md](CHANGELOG.md).

### Roteiro

Ideias para as próximas versões (cada uma é um bom lugar para começar):

- [ ] Tradução para espanhol
- [ ] Exportar contatos em CSV
- [ ] Prints e um vídeo curto neste README
- [ ] "Carregar mais" nas colunas longas do funil
- [ ] Mais testes para o histórico do contato

## Autoria

O **CRM Inova Community** foi criado e é mantido por **LKzRA** ([github.com/lkzra2023](https://github.com/lkzra2023)). É a edição livre e básica do **CRM Inova**, escrita do zero para este repositório.

Manter o crédito faz parte da licença: o aviso de autoria no topo dos arquivos de código e a linha de créditos da tela de entrada e do menu do usuário ("CRM Inova Community · © LKzRA", com link para o código-fonte) devem continuar nas cópias e nas versões modificadas, como diz o arquivo [NOTICE](NOTICE), com base na seção 7(b) da AGPL-3.0.

## Licença

Copyright (C) 2026 LKzRA.

O código está sob a **GNU Affero General Public License v3.0 only** ([LICENSE](LICENSE)). Você pode usar, estudar, alterar e compartilhar. Se oferecer uma versão modificada como serviço para outras pessoas, precisa disponibilizar a elas o código da sua versão, sob a mesma licença.

Os nomes e logotipos "CRM Inova" e "CRM Inova Community" **não** fazem parte da licença do código: veja [TRADEMARKS.md](TRADEMARKS.md). Contribuições são bem-vindas nos termos do [CONTRIBUTING.md](CONTRIBUTING.md).
