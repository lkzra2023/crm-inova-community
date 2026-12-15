# User guide

**English** · [Português](guia-de-uso.md)

How a small team uses CRM Inova Community day to day. To install it, see the [README](../README.md).

> Tip: run the **demo mode** (no database needed) and follow along. Sign in as `admin@example.com` / `demo1234`, or as the agent `equipe@example.com` / `demo1234` to see what the team sees. Switch the app to English in the user menu.

## 1. First steps: make it yours

In **Settings** (admins only):

- **Business**: name, color and currency. The menu and buttons take your color. The time zone comes from the server (`APP_TIMEZONE` in `.env`).
- **Pipeline stages**: rename, recolor and reorder. Mark which stage means **won** and which means **lost**: the home screen counts "won this month" from it, and asks for a reason when a deal is lost.
- **Business hours**: days and hours of the week. The agenda only offers free slots inside them.
- **Team**: add the people who serve customers. *Admins* configure everything; *agents* work the contacts.
- **Quick replies**: texts the team sends all the time (hours, address, payment options). Use `{nome}` for the contact's first name.
- **WhatsApp**: in **Conversations**, click *WhatsApp · Disconnected* and scan the QR code with your phone (requires [WAHA](https://github.com/devlikeapro/waha); see the README).

## 2. Getting contacts in

All three ways land in the first pipeline stage:

1. **Automatically, from WhatsApp**: whoever messages you for the first time becomes a contact.
2. **Spreadsheet**: **Contacts → Import CSV**. The first line is the header, with the columns name, phone and email. Separator `;` or `,`. Repeated phones are skipped.
3. **By hand**: **Contacts → New contact**.

<img src="screenshots/contact.png" alt="Contact record" width="800">

## 3. The contact record

Everything about one person on one screen:

- **Stage, owner, deal value and tags** on the left.
- **History** on the right: notes, stage changes, owner changes, value, appointments, tasks and, optionally, messages.
- **Log what happened** in the history box: "called, asked me to call back Friday". Whoever picks the contact up tomorrow knows where it stopped.
- **Chat** opens the conversation with them.

## 4. Conversations

<img src="screenshots/chat.png" alt="Conversations" width="800">

- The list shows the latest replies on top and how many messages are unread.
- Type **`/`** to pick a quick reply; `{nome}` is filled in for you.
- The side menu shows the number of unanswered chats, so nothing is forgotten.

## 5. Pipeline

- Each column is a stage, with the **money total** at the top.
- **Drag a card** to change its stage. Dropping it on a lost stage asks for the **reason** ("too expensive", "bought elsewhere") — that is what shows where you are losing sales.
- **Only mine** filters the contacts of whoever is signed in.

## 6. Agenda and tasks

<img src="screenshots/agenda.png" alt="Agenda" width="800">

- **Agenda**: click a free slot to book. Then update the status: *confirmed*, *attended*, *missed* or *cancelled*.
- **Tasks**: what needs to be done, with a due date and linked to a contact ("send proposal", "call Friday"). Late tasks show in red and in the notification bell.

## 7. The daily routine

1. Open the **home screen**: new contacts, unanswered chats, late tasks, won this month and today's agenda.
2. Answer the pending **conversations**.
3. Do today's **tasks** and log what happened in the history.
4. **Drag the cards** whose situation changed.
5. At the end of the day, make sure every new contact has an **owner**.

## Shortcuts

| Shortcut | What it does |
|---|---|
| `Ctrl` + `K` | Search a contact from any screen |
| `/` in the chat | Quick replies |
| `Esc` | Closes menus and dialogs |
| Moon icon | Dark mode |
| User menu | Switch between Portuguese and English |

## FAQ

**Does it cost anything?** No. It is free software (AGPL-3.0). You only pay for the server you install it on, if you do not use your own.

**Where is my data?** On your server, in your MongoDB database. Nothing is sent to us.

**Does it work with the official WhatsApp API?** This edition uses WAHA (QR code connection). The official API, automations and AI are part of the commercial edition.

**Can I use it for more than one business?** Each installation is one business. For several, install it once per business.

**Found a bug or have an idea?** Open an [issue](https://github.com/lkzra2023/crm-inova-community/issues/new/choose) or talk in [Discussions](https://github.com/lkzra2023/crm-inova-community/discussions).
