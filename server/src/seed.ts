import { INestApplication, Logger } from "@nestjs/common";
import { getModelToken } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Appointment } from "./agenda/agenda";
import { hashPassword, User } from "./auth/auth";
import { Contact, Stage } from "./crm/crm.schemas";
import { Task } from "./tasks/tasks";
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
    await stages.insertMany(list.map(([name, color], order) => ({ name, color, order })));
  }
  if (!opts.demo) return;

  const contacts = app.get<Model<Contact>>(getModelToken(Contact.name));
  if (await contacts.exists({})) return;
  const all = await stages.find().sort({ order: 1 }).lean();
  const pt = opts.lang !== "en";
  const people = [
    ["Ana Souza", "5511990000001", 0],
    ["Bruno Lima", "5511990000002", 0],
    ["Carla Mendes", "5511990000003", 1],
    ["Diego Alves", "5511990000004", 1],
    ["Elisa Rocha", "5511990000005", 2],
    ["Fábio Nunes", "5511990000006", 3],
  ] as const;
  const created = await contacts.insertMany(
    people.map(([name, phone, stage]) => ({ name, phone, stageId: all[stage]._id, stageEnteredAt: new Date(), tags: [] })),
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
  logger.log("Demo data created.");
}
