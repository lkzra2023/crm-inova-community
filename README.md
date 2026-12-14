# CRM Inova Community

[![CI](https://github.com/lkzra2023/crm-inova-community/actions/workflows/ci.yml/badge.svg)](https://github.com/lkzra2023/crm-inova-community/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE) [![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md) [![good first issues](https://img.shields.io/github/issues/lkzra2023/crm-inova-community/good%20first%20issue?label=good%20first%20issues&color=7057ff)](https://github.com/lkzra2023/crm-inova-community/labels/good%20first%20issue)

**English** · [Português](README.pt-BR.md)

A simple, self-hosted CRM for small businesses that sell and serve over WhatsApp.

- **Home dashboard**: new contacts, unanswered chats, late tasks, deals won this month and today's agenda.
- **Pipeline board**: drag contacts between stages you define, with the deal value per card and the total per stage. Moving to a "lost" stage asks for the reason.
- **Contacts**: search, tags, owner, CSV import, and a full history per contact (notes, stage changes, bookings, tasks and messages).
- **Agenda**: your own opening hours, free slots, bookings and attendance.
- **Tasks**: team to-dos, linked to a contact, with due dates.
- **Team**: admins and agents, an owner per contact and a "only mine" filter.
- **WhatsApp chat**: quick replies (type `/`), connect a number with a QR code (via [WAHA](https://github.com/devlikeapro/waha)) and talk to contacts. New people who message you become contacts automatically.
- Portuguese and English interface, light and dark mode, your company name, color and currency.

This is the **Community edition**: small on purpose, easy to read and to run. Automations, AI agents, campaigns, the official WhatsApp API and multi-unit features are part of the commercial edition.

## Try it in one minute (no database needed)

Requires Node.js 20+.

```bash
npm install
npm run build --workspace server
PORT=3000 node server/dist/main.js     # demo mode: in-memory database with sample data
npm run dev:web                        # in another terminal → http://localhost:5173
```

The server prints the demo login in the terminal (`admin@example.com` / `demo1234`). Demo data is lost when the server stops.

## Run for real with Docker

```bash
cp .env.example .env      # then edit: JWT_SECRET, ADMIN_PASSWORD, WAHA_API_KEY, WEBHOOK_SECRET
docker compose up -d
```

Open http://localhost:8080 and sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

To connect WhatsApp, open **Conversations → WhatsApp → Connect** and scan the QR code with the phone (WhatsApp → Linked devices). Without WhatsApp, remove the `waha` service and leave `WAHA_URL` empty.

> WAHA uses WhatsApp Web, which is not an official WhatsApp API. Sending bulk or unsolicited messages can get a number banned. Use it for real conversations with people who contacted you.

## Configuration

| Variable | What it does |
|---|---|
| `MONGO_URI` | MongoDB connection. Empty = demo mode (in-memory). |
| `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Session signing and the first admin user (created on first run). |
| `APP_TIMEZONE` | Business time zone (e.g. `America/Sao_Paulo`). Opening hours, slots and dates are read in it. |
| `DEFAULT_LANGUAGE` | `pt` or `en`: names of the default pipeline stages on first run. |
| `WAHA_URL`, `WAHA_API_KEY`, `WAHA_SESSION` | WhatsApp gateway. |
| `WEBHOOK_SECRET`, `PUBLIC_SERVER_URL` | WAHA calls `PUBLIC_SERVER_URL/api/webhooks/waha?token=WEBHOOK_SECRET`. |

## Project layout

```
server/   NestJS + MongoDB API (auth, contacts & pipeline, agenda, tasks, settings, WhatsApp)
web/      React + Vite interface (pages/, i18n.ts holds every text in PT and EN)
```

Tests: `npm test` (server tests start an in-memory MongoDB; the first run downloads it).

## Community

This is a project made to **help people**: small businesses that need a CRM without paying per user, and people who want to learn by working on real code.

- **Questions or ideas?** Start a conversation in [Discussions](https://github.com/lkzra2023/crm-inova-community/discussions).
- **Want to help?** Pick a [`good first issue`](https://github.com/lkzra2023/crm-inova-community/labels/good%20first%20issue) and read the [contributing guide](CONTRIBUTING.md). First-time contributors are welcome, and we review with patience.
- **Found a bug?** Open an [issue](https://github.com/lkzra2023/crm-inova-community/issues/new/choose). **Security problem?** See [SECURITY.md](SECURITY.md).
- Everyone follows the [code of conduct](CODE_OF_CONDUCT.md). What changes in each version: [CHANGELOG.md](CHANGELOG.md).

### Roadmap

Ideas for the next versions (each one is a good place to start):

- [ ] Spanish translation
- [ ] Export contacts to CSV
- [ ] Screenshots and a short video in this README
- [ ] "Load more" in long pipeline columns
- [ ] More tests for the contact history

## Credits

**CRM Inova Community** is created and maintained by **LKzRA** ([github.com/lkzra2023](https://github.com/lkzra2023)). It is the free, basic edition of **CRM Inova**, written from scratch for this repository.

Keeping the credit is part of the license: the author notice at the top of the source files and the credits line on the sign-in screen and in the user menu ("CRM Inova Community · © LKzRA", with a link to the source code) must stay in copies and in modified versions, as set out in [NOTICE](NOTICE) under section 7(b) of the AGPL-3.0.

## License

Copyright (C) 2026 LKzRA.

The code is licensed under the **GNU Affero General Public License v3.0 only** ([LICENSE](LICENSE)). You may use, study, change and share it. If you run a modified version as a service for other people, you must offer them the source code of your version under the same license.

The names and logos "CRM Inova" and "CRM Inova Community" are **not** covered by the code license: see [TRADEMARKS.md](TRADEMARKS.md). Contributions are welcome under the terms in [CONTRIBUTING.md](CONTRIBUTING.md).
