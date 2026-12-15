# CRM Inova Community

[![CI](https://github.com/lkzra2023/crm-inova-community/actions/workflows/ci.yml/badge.svg)](https://github.com/lkzra2023/crm-inova-community/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE) [![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md) [![good first issues](https://img.shields.io/github/issues/lkzra2023/crm-inova-community/good%20first%20issue?label=good%20first%20issues&color=7057ff)](https://github.com/lkzra2023/crm-inova-community/labels/good%20first%20issue)

**English** · [Português](README.pt-BR.md)

A simple, self-hosted CRM for small businesses that sell and serve over WhatsApp.

<p align="center"><img src="docs/screenshots/pipeline.png" alt="CRM Inova Community pipeline board" width="900"></p>

- **Home dashboard**: new contacts, unanswered chats, late tasks, deals won this month and today's agenda.
- **Pipeline board**: drag contacts between stages you define, with the deal value per card and the total per stage. Moving to a "lost" stage asks for the reason.
- **Contacts**: search, tags, owner, CSV import, and a full history per contact (notes, stage changes, bookings, tasks and messages).
- **Agenda**: your own opening hours, free slots, bookings and attendance.
- **Tasks**: team to-dos, linked to a contact, with due dates.
- **Team**: admins and agents, an owner per contact and a "only mine" filter.
- **WhatsApp chat**: quick replies (type `/`), connect a number with a QR code (via [WAHA](https://github.com/devlikeapro/waha)) and talk to contacts. New people who message you become contacts automatically.
- Portuguese and English interface, light and dark mode, your company name, color and currency.

This is the **Community edition**: small on purpose, easy to read and to run. Automations, AI agents, campaigns, the official WhatsApp API and multi-unit features are part of the commercial edition.

## Screens

<sub>Screenshots use the Portuguese demo; switch to English in the user menu.</sub>

<table>
<tr><td width="50%"><img src="docs/screenshots/home.png" alt="Home: your day at a glance"><br><sub><b>Home: your day at a glance</b></sub></td><td width="50%"><img src="docs/screenshots/contact.png" alt="Contact record with full history"><br><sub><b>Contact record with full history</b></sub></td></tr>
<tr><td width="50%"><img src="docs/screenshots/chat.png" alt="Chat with quick replies (type /)"><br><sub><b>Chat with quick replies (type /)</b></sub></td><td width="50%"><img src="docs/screenshots/agenda.png" alt="Agenda with free slots"><br><sub><b>Agenda with free slots</b></sub></td></tr>
<tr><td width="50%"><img src="docs/screenshots/pipeline-dark.png" alt="Dark mode"><br><sub><b>Dark mode</b></sub></td><td width="50%"><img src="docs/screenshots/settings.png" alt="Team and roles"><br><sub><b>Team and roles</b></sub></td></tr>
</table>

<p align="center"><img src="docs/screenshots/mobile.png" alt="Mobile view" width="260"><br><sub><b>Works on mobile too</b></sub></p>

## Who it is for

Any small business where **customers arrive through WhatsApp** and someone has to follow up until the sale:

| Business | How it helps |
|---|---|
| 🛍️ Shops and small e-commerce | Whoever asks for a price becomes a contact; the board shows who is at the proposal stage and how much is at stake. |
| 💇 Salons, barbershops, beauty | Agenda with free slots, confirmations and each client's history. |
| 🩺 Small practices and clinics | From first message to appointment, with who handled it and what was agreed. |
| 🏠 Real estate agents | One card per lead, with the deal value and follow-up tasks. |
| 🎓 Courses, schools and tutors | Enrollment leads, trial classes on the agenda, why people gave up. |
| 🧰 Service providers and freelancers | Quotes on the board, the value of each one and what you won this month. |

## How it works day to day

1. **A customer messages** the business WhatsApp → they become a **contact** automatically, in the first pipeline stage.
2. The team **replies from the Conversations screen**, with quick replies (`/`) for the usual questions.
3. Each contact gets an **owner, a deal value and tags** (where they came from, what they want).
4. Agreed on a visit? **Book it** by clicking a free slot. Promised to call back? **Create a task** with a due date.
5. **Drag the card** as the conversation moves on: proposal, won or lost (with the reason).
6. The **home screen** shows what needs attention today, and the **contact record** keeps everything that happened.

Full walkthrough with tips for the team: [User guide](docs/user-guide.md).

## Install on your server

You need a server (VPS) with Docker and a domain, such as `crm.yourcompany.com`, pointing to it.

```bash
git clone https://github.com/lkzra2023/crm-inova-community.git && cd crm-inova-community
cp .env.example .env
openssl rand -hex 32      # run once per secret and paste it into .env
docker compose up -d
```

In `.env`, fill in `DOMAIN`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `WAHA_API_KEY` and `WEBHOOK_SECRET`. Then open `https://` + your domain and sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

**Secure by default:**
- **Free automatic HTTPS** (Caddy + Let's Encrypt). Only ports 80 and 443 are open; database, API and WhatsApp stay on a private Docker network.
- **Strong secrets required**: the server will not start with a short secret or one copied from the example.
- **Login protection**: after 5 wrong passwords, that account is locked for 15 minutes from that address.
- Browser security headers, bcrypt password hashing and sessions that expire after 7 days.

To connect WhatsApp, open **Conversations → WhatsApp → Connect** and scan the QR code with the phone (WhatsApp → Linked devices). Without WhatsApp, remove the `waha` service and leave `WAHA_URL` empty.

> WAHA uses WhatsApp Web, which is not an official WhatsApp API. Sending bulk or unsolicited messages can get a number banned. Use it for real conversations with people who contacted you.

## Try it on your computer (no database needed)

Requires Node.js 20+. This is demo mode: an in-memory database with sample data, gone when you close it.

```bash
npm install
npm run dev:server        # terminal 1: API with sample data
npm run dev:web           # terminal 2: open the address it prints
```

Sign in with `admin@example.com` / `demo1234`. That login only exists in demo mode.

## Configuration

| Variable | What it does |
|---|---|
| `DOMAIN` | Your domain. The HTTPS certificate is issued and renewed automatically. |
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
- Want to spread the word? Ready-made posts, hashtags and images: [press kit](docs/divulgacao.md).

### Roadmap

Ideas for the next versions (each one is a good place to start):

- [ ] Spanish translation
- [ ] Export contacts to CSV
- [x] Screenshots in this README · [ ] a short video of the demo
- [ ] "Load more" in long pipeline columns
- [ ] More tests for the contact history

## Credits

**CRM Inova Community** is created and maintained by **LKzRA** ([github.com/lkzra2023](https://github.com/lkzra2023)). It is the free, basic edition of **CRM Inova**, written from scratch for this repository.

Keeping the credit is part of the license: the author notice at the top of the source files and the credits line on the sign-in screen and in the user menu ("CRM Inova Community · © LKzRA", with a link to the source code) must stay in copies and in modified versions, as set out in [NOTICE](NOTICE) under section 7(b) of the AGPL-3.0.

## License

Copyright (C) 2026 LKzRA.

The code is licensed under the **GNU Affero General Public License v3.0 only** ([LICENSE](LICENSE)). You may use, study, change and share it. If you run a modified version as a service for other people, you must offer them the source code of your version under the same license.

The names and logos "CRM Inova" and "CRM Inova Community" are **not** covered by the code license: see [TRADEMARKS.md](TRADEMARKS.md). Contributions are welcome under the terms in [CONTRIBUTING.md](CONTRIBUTING.md).
