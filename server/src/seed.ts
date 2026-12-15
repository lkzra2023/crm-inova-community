// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { INestApplication, Logger } from "@nestjs/common";
import { getModelToken } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Activity } from "./activity/activity";
import { Appointment } from "./agenda/agenda";
import { hashPassword, User } from "./auth/auth";
import { Contact, Stage } from "./crm/crm.schemas";
import { Task } from "./tasks/tasks";
import { QuickReply } from "./quick-replies/quick-replies";
import { Conversation, Message } from "./whatsapp/whatsapp";
import { config } from "./common/config";
import { addDays, localDateKey, zonedToInstant } from "./common/timezone";

const STAGES = {
  pt: [
    ["Novo", "#64748b"],
    ["Em atendimento", "#2563eb"],
    ["Proposta", "#d97706"],
    ["Ganho", "#16a34a"],
    ["Perdido", "#dc2626"],
  ],
  en: [
    ["New", "#64748b"],
    ["In progress", "#2563eb"],
    ["Proposal", "#d97706"],
    ["Won", "#16a34a"],
    ["Lost", "#dc2626"],
  ],
} as const;

/** First run: admin user and default pipeline stages. Demo mode also adds sample data. */
export async function seed(app: INestApplication, opts: { email: string; password: string; demo: boolean; lang: string }) {
  const logger = new Logger("Seed");
  const users = app.get<Model<User>>(getModelToken(User.name));
  const stages = app.get<Model<Stage>>(getModelToken(Stage.name));

  if (!(await users.exists({}))) {
    await users.create({ name: "Admin", email: opts.email, passwordHash: await hashPassword(opts.password), role: "admin" });
    logger.log(`Admin user created: ${opts.email}`);
  }
  if (!(await stages.exists({}))) {
    const list = STAGES[opts.lang === "en" ? "en" : "pt"];
    const kinds = ["open", "open", "open", "won", "lost"];
    await stages.insertMany(list.map(([name, color], order) => ({ name, color, order, kind: kinds[order] })));
    const pt = opts.lang !== "en";
    await app.get<Model<QuickReply>>(getModelToken(QuickReply.name)).insertMany(
      pt
        ? [
            { title: "Saudação", text: "Olá, {nome}! Tudo bem? Como posso ajudar?" },
            { title: "Horário", text: "Atendemos de segunda a sexta, das 8h às 18h." },
            { title: "Obrigado", text: "Obrigado pelo contato, {nome}! Qualquer dúvida é só chamar." },
          ]
        : [
            { title: "Greeting", text: "Hi {name}! How can I help you?" },
            { title: "Hours", text: "We are open Monday to Friday, 8am to 6pm." },
            { title: "Thanks", text: "Thanks for reaching out, {name}! Let us know if you need anything." },
          ],
    );
  }
  if (!opts.demo) return;
  const pt = opts.lang !== "en";

  const contacts = app.get<Model<Contact>>(getModelToken(Contact.name));
  if (await contacts.exists({})) return;
  const all = await stages.find().sort({ order: 1 }).lean();
  const agent = await users.create({
    name: pt ? "Marina Atendimento" : "Marina Support",
    email: "equipe@example.com",
    passwordHash: await hashPassword("demo1234"),
    role: "agent",
  });
  const admin = await users.findOne({ role: "admin" }).lean();
  const day = 86_400_000;
  const people = [
    ["Ana Souza", "5511990000001", 0, 1200, admin?._id, ["site"], 0],
    ["Bruno Lima", "5511990000002", 0, undefined, undefined, ["indicação"], 1],
    ["Carla Mendes", "5511990000003", 1, 3500, agent._id, ["instagram", "vip"], 3],
    ["Diego Alves", "5511990000004", 1, 800, agent._id, [], 5],
    ["Elisa Rocha", "5511990000005", 2, 5400, admin?._id, ["site"], 8],
    ["Fábio Nunes", "5511990000006", 3, 2900, agent._id, ["indicação"], 12],
    ["Gabriela Prado", "5511990000007", 2, 2100, agent._id, [], 6],
    ["Henrique Dias", "5511990000008", 4, 1500, admin?._id, [], 9],
  ] as const;
  const created = await contacts.insertMany(
    people.map(([name, phone, stage, value, ownerId, tags, ago]) => ({
      name,
      phone,
      stageId: all[stage]._id,
      stageEnteredAt: new Date(Date.now() - ago * day),
      value,
      ownerId,
      tags,
      lostReason: stage === 4 ? (pt ? "Achou caro" : "Too expensive") : undefined,
    })),
  );
  const tasks = app.get<Model<Task>>(getModelToken(Task.name));
  await tasks.insertMany([
    { title: pt ? "Ligar para confirmar interesse" : "Call to confirm interest", contactId: created[0]._id, dueAt: new Date(Date.now() + 3_600_000) },
    { title: pt ? "Enviar proposta" : "Send proposal", contactId: created[4]._id, dueAt: new Date(Date.now() + 86_400_000) },
  ]);
  const appointments = app.get<Model<Appointment>>(getModelToken(Appointment.name));
  // 10:00 two days from now, in the business time zone.
  const start = zonedToInstant(addDays(localDateKey(new Date(), config.timeZone), 2), "10:00", config.timeZone);
  await appointments.create({
    contactId: created[2]._id,
    startsAt: start,
    endsAt: new Date(start.getTime() + 3_600_000),
    title: pt ? "Primeira visita" : "First visit",
  });
  // Something on the agenda today, so the home screen is not empty.
  const today = zonedToInstant(localDateKey(new Date(), config.timeZone), "16:00", config.timeZone);
  await appointments.create({
    contactId: created[4]._id,
    startsAt: today,
    endsAt: new Date(today.getTime() + 3_600_000),
    title: pt ? "Apresentar proposta" : "Present proposal",
    status: "confirmed",
  });

  // Sample chats, so the conversation screen can be tried without connecting WhatsApp.
  const conversations = app.get<Model<Conversation>>(getModelToken(Conversation.name));
  const messages = app.get<Model<Message>>(getModelToken(Message.name));
  const min = 60_000;
  const chats: [number, number, ["in" | "out", string, number][]][] = [
    [2, 0, pt
      ? [["in", "Oi! Vi o anúncio de vocês no Instagram. Ainda tem horário essa semana?", 190], ["out", "Oi, Carla! Tudo bem? Temos sim. Prefere manhã ou tarde?", 186], ["in", "De manhã, se der.", 180], ["out", "Perfeito! Deixei marcado para quinta às 10h. Te mando um lembrete na véspera 😉", 176], ["in", "Combinado, obrigada!", 175]]
      : [["in", "Hi! I saw your ad on Instagram. Any openings this week?", 190], ["out", "Hi Carla! Sure. Morning or afternoon?", 186], ["in", "Morning, if possible.", 180], ["out", "Great! You are booked for Thursday at 10am. I will send a reminder the day before 😉", 176], ["in", "Perfect, thanks!", 175]]],
    [0, 2, pt
      ? [["out", "Oi, Ana! Aqui é da equipe. Recebemos seu contato pelo site, posso te ajudar?", 60], ["in", "Oi! Queria saber os valores e as formas de pagamento.", 12], ["in", "Vocês parcelam?", 11]]
      : [["out", "Hi Ana! This is the team. We got your message from the website, how can we help?", 60], ["in", "Hi! I would like to know the prices and payment options.", 12], ["in", "Do you offer installments?", 11]]],
  ];
  for (const [who, unread, lines] of chats) {
    const last = lines[lines.length - 1];
    const conv = await conversations.create({
      contactId: created[who]._id,
      unread,
      lastMessageAt: new Date(Date.now() - last[2] * min),
      lastMessagePreview: last[1],
    });
    await messages.insertMany(lines.map(([direction, text, ago]) => ({ conversationId: conv._id, direction, text, at: new Date(Date.now() - ago * min) })));
  }

  // A short history on one contact, so the timeline shows how the team works.
  await app.get<Model<Activity>>(getModelToken(Activity.name)).insertMany([
    { contactId: created[2]._id, type: "created", text: "whatsapp", at: new Date(Date.now() - 3 * day) },
    { contactId: created[2]._id, type: "stage", text: all[1].name, userName: agent.name, userId: agent._id, at: new Date(Date.now() - 3 * day + 20 * min) },
    { contactId: created[2]._id, type: "note", text: pt ? "Quer começar ainda este mês. Prefere atendimento de manhã." : "Wants to start this month. Prefers mornings.", userName: agent.name, userId: agent._id, at: new Date(Date.now() - 2 * day) },
  ]);
  logger.log("Demo data created.");
}
