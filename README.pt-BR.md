# CRM Inova Community

[![CI](https://github.com/lkzra2023/crm-inova-community/actions/workflows/ci.yml/badge.svg)](https://github.com/lkzra2023/crm-inova-community/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE) [![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md) [![good first issues](https://img.shields.io/github/issues/lkzra2023/crm-inova-community/good%20first%20issue?label=good%20first%20issues&color=7057ff)](https://github.com/lkzra2023/crm-inova-community/labels/good%20first%20issue)

[English](README.md) · **Português**

Um CRM simples, para instalar no seu próprio servidor, feito para pequenos negócios que vendem e atendem pelo WhatsApp.

<p align="center"><img src="docs/screenshots/pipeline.png" alt="Funil em quadro do CRM Inova Community" width="900"></p>

- **Tela inicial**: contatos novos, conversas sem resposta, tarefas atrasadas, ganhos do mês e a agenda de hoje.
- **Funil em quadro**: arraste os contatos entre as etapas que você define, com o valor da negociação em cada card e o total por etapa. Mover para uma etapa de perda pede o motivo.
- **Contatos**: busca, etiquetas, responsável, importação de planilha (CSV) e o histórico completo de cada um (anotações, mudanças de etapa, agendamentos, tarefas e mensagens).
- **Agenda**: o seu horário de atendimento, horários livres, agendamentos e comparecimento.
- **Tarefas**: o que a equipe precisa fazer, com prazo e ligado a um contato.
- **Equipe**: administradores e atendentes, um responsável por contato e o filtro "Só os meus".
- **Conversas do WhatsApp**: respostas rápidas (digite `/`), conecte um número pelo QR code (via [WAHA](https://github.com/devlikeapro/waha)) e converse com os contatos. Quem manda mensagem pela primeira vez vira contato sozinho.
- Tela em português e inglês, modo claro e escuro, com o nome, a cor e a moeda da sua empresa.

Esta é a **edição Community**: pequena de propósito, fácil de ler e de rodar. Automações, agentes de IA, campanhas, API oficial do WhatsApp e várias unidades fazem parte da edição comercial.

## Telas

<table>
<tr><td width="50%"><img src="docs/screenshots/home.png" alt="Tela inicial: o resumo do dia"><br><sub><b>Tela inicial: o resumo do dia</b></sub></td><td width="50%"><img src="docs/screenshots/contact.png" alt="Ficha do contato com histórico"><br><sub><b>Ficha do contato com histórico</b></sub></td></tr>
<tr><td width="50%"><img src="docs/screenshots/chat.png" alt="Conversas com respostas rápidas (digite /)"><br><sub><b>Conversas com respostas rápidas (digite /)</b></sub></td><td width="50%"><img src="docs/screenshots/agenda.png" alt="Agenda com horários livres"><br><sub><b>Agenda com horários livres</b></sub></td></tr>
<tr><td width="50%"><img src="docs/screenshots/pipeline-dark.png" alt="Modo escuro"><br><sub><b>Modo escuro</b></sub></td><td width="50%"><img src="docs/screenshots/settings.png" alt="Equipe e permissões"><br><sub><b>Equipe e permissões</b></sub></td></tr>
</table>

<p align="center"><img src="docs/screenshots/mobile.png" alt="Versão de celular" width="260"><br><sub><b>Também no celular</b></sub></p>

## Para quem é

Para qualquer negócio pequeno em que **o cliente chega pelo WhatsApp** e alguém precisa acompanhar até fechar:

| Negócio | Como usa |
|---|---|
| 🛍️ Lojas e e-commerce pequeno | Quem pergunta preço vira contato; o funil mostra quem está na proposta e quanto está em jogo. |
| 💇 Salões, barbearias, estética | Agenda com horários livres, confirmação e histórico de cada cliente. |
| 🩺 Consultórios e clínicas pequenas | Do primeiro contato ao agendamento, com quem atendeu e o que foi combinado. |
| 🏠 Corretores e imobiliárias | Um card por interessado, com valor do negócio e tarefas de retorno. |
| 🎓 Cursos, escolas e professores | Interessados em matrícula, aula experimental na agenda, motivo de quem desistiu. |
| 🧰 Prestadores de serviço e freelancers | Orçamentos no funil, valor de cada um e o que ganhou no mês. |

## Como funciona no dia a dia

1. **O cliente manda mensagem** no WhatsApp da empresa → vira **contato** sozinho, na primeira etapa do funil.
2. A equipe **responde pela tela de Conversas**, com respostas rápidas (`/`) para as perguntas de sempre.
3. Cada contato ganha **responsável, valor da negociação e etiquetas** (de onde veio, interesse).
4. Combinou uma visita? **Marque na agenda** clicando num horário livre. Combinou um retorno? **Crie uma tarefa** com prazo.
5. **Arraste o card** conforme a conversa anda: proposta, ganho ou perdido (com o motivo).
6. A **tela inicial** mostra o que pede atenção hoje, e a **ficha** guarda tudo o que aconteceu com cada cliente.

Passo a passo completo, com dicas para a equipe: [Guia de uso](docs/guia-de-uso.md).

## Instalar no seu servidor

Você precisa de um servidor (VPS) com Docker e de um domínio, por exemplo `crm.suaempresa.com.br`, apontando para ele.

```bash
git clone https://github.com/lkzra2023/crm-inova-community.git && cd crm-inova-community
cp .env.example .env
openssl rand -hex 32      # rode uma vez para cada segredo e cole no .env
docker compose up -d
```

No `.env`, preencha `DOMAIN`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `WAHA_API_KEY` e `WEBHOOK_SECRET`. Depois abra `https://` + o seu domínio e entre com `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

**O que já vem protegido:**
- **HTTPS automático e gratuito** (Caddy + Let's Encrypt). Só as portas 80 e 443 ficam abertas; banco, API e WhatsApp ficam numa rede privada do Docker.
- **Segredos fortes obrigatórios**: o servidor não inicia com segredo curto ou copiado do exemplo.
- **Proteção do login**: depois de 5 senhas erradas, a conta fica bloqueada por 15 minutos naquele endereço.
- Cabeçalhos de segurança no navegador, senhas guardadas com bcrypt e sessões que expiram em 7 dias.

Para conectar o WhatsApp, abra **Conversas → WhatsApp → Conectar** e leia o QR code com o celular (WhatsApp → Aparelhos conectados). Sem WhatsApp, apague o serviço `waha` e deixe `WAHA_URL` vazio.

> O WAHA usa o WhatsApp Web, que não é uma API oficial do WhatsApp. Mandar mensagens em massa ou para quem não pediu pode bloquear o número. Use para conversas reais com quem procurou você.

## Testar no seu computador (sem banco de dados)

Precisa do Node.js 20 ou mais novo. É o modo demonstração: banco em memória, já com dados de exemplo, que somem quando você fecha.

```bash
npm install
npm run dev:server        # terminal 1: API com dados de exemplo
npm run dev:web           # terminal 2: abra o endereço que aparecer
```

Entre com `admin@example.com` / `demo1234`. Esse login só existe no modo demonstração.

## Configuração

| Variável | Para que serve |
|---|---|
| `DOMAIN` | Seu domínio. O certificado HTTPS é emitido e renovado sozinho. |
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
- Quer divulgar? Textos prontos, hashtags e imagens: [kit de divulgação](docs/divulgacao.md).

### Roteiro

Ideias para as próximas versões (cada uma é um bom lugar para começar):

- [ ] Tradução para espanhol
- [ ] Exportar contatos em CSV
- [x] Prints neste README · [ ] um vídeo curto do demo
- [ ] "Carregar mais" nas colunas longas do funil
- [ ] Mais testes para o histórico do contato

## Autoria

O **CRM Inova Community** foi criado e é mantido por **LKzRA** ([github.com/lkzra2023](https://github.com/lkzra2023)). É a edição livre e básica do **CRM Inova**, escrita do zero para este repositório.

Manter o crédito faz parte da licença: o aviso de autoria no topo dos arquivos de código e a linha de créditos da tela de entrada e do menu do usuário ("CRM Inova Community · © LKzRA", com link para o código-fonte) devem continuar nas cópias e nas versões modificadas, como diz o arquivo [NOTICE](NOTICE), com base na seção 7(b) da AGPL-3.0.

## Licença

Copyright (C) 2026 LKzRA.

O código está sob a **GNU Affero General Public License v3.0 only** ([LICENSE](LICENSE)). Você pode usar, estudar, alterar e compartilhar. Se oferecer uma versão modificada como serviço para outras pessoas, precisa disponibilizar a elas o código da sua versão, sob a mesma licença.

Os nomes e logotipos "CRM Inova" e "CRM Inova Community" **não** fazem parte da licença do código: veja [TRADEMARKS.md](TRADEMARKS.md). Contribuições são bem-vindas nos termos do [CONTRIBUTING.md](CONTRIBUTING.md).
