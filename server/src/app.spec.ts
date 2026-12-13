import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "./app.module";
import { seed } from "./seed";

let app: INestApplication;
let mongod: MongoMemoryServer;
let base = "";
let token = "";

async function api(method: string, path: string, body?: unknown, auth = true) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.WEBHOOK_SECRET = "";
  const mod = await Test.createTestingModule({ imports: [AppModule.register(mongod.getUri("t"), "test-secret")] }).compile();
  app = mod.createNestApplication();
  app.setGlobalPrefix("api");
  await seed(app, { email: "admin@example.com", password: "secret123", demo: false, lang: "en" });
  await app.listen(0);
  base = await app.getUrl();
  base = base.replace("[::1]", "localhost");
});

afterAll(async () => {
  await app?.close();
  await mongod?.stop();
});

describe("API", () => {
  it("rejects requests without a session and wrong passwords", async () => {
    expect((await api("GET", "/contacts", undefined, false)).status).toBe(401);
    expect((await api("POST", "/auth/login", { email: "admin@example.com", password: "nope" }, false)).status).toBe(401);
  });

  it("signs in, creates a contact in the first stage and moves it on the board", async () => {
    const login = await api("POST", "/auth/login", { email: "admin@example.com", password: "secret123" }, false);
    expect(login.status).toBe(201);
    token = login.body.token;

    const stages = (await api("GET", "/stages")).body;
    expect(stages.map((s: { name: string }) => s.name)).toEqual(["New", "In progress", "Proposal", "Won", "Lost"]);

    const created = await api("POST", "/contacts", { name: "Maria", phone: "+55 (11) 98888-7777" });
    expect(created.status).toBe(201);
    expect(created.body.phone).toBe("5511988887777");
    expect(created.body.stageId).toBe(stages[0]._id);

    const dup = await api("POST", "/contacts", { name: "Other", phone: "5511988887777" });
    expect(dup.status).toBe(409);

    const moved = await api("PATCH", `/contacts/${created.body._id}/stage`, { stageId: stages[2]._id });
    expect(moved.body.stageId).toBe(stages[2]._id);

    const board = (await api("GET", "/pipeline/board?search=mar")).body;
    expect(board.stages[2].contacts).toHaveLength(1);
    expect(board.stages[0].contacts).toHaveLength(0);

    const blocked = await api("DELETE", `/stages/${stages[2]._id}`);
    expect(blocked.status).toBe(409);
  });

  it("books an appointment and refuses a second one at the same time", async () => {
    const contact = (await api("POST", "/contacts", { name: "João" })).body;
    const startsAt = new Date(Date.now() + 3 * 86_400_000).toISOString();
    expect((await api("POST", "/appointments", { contactId: contact._id, startsAt })).status).toBe(201);
    expect((await api("POST", "/appointments", { contactId: contact._id, startsAt })).status).toBe(409);
  });

  it("creates and completes a task; deleting the contact removes its tasks", async () => {
    const contact = (await api("POST", "/contacts", { name: "Pedro" })).body;
    const task = (await api("POST", "/tasks", { title: "Call back", contactId: contact._id })).body;
    await api("PATCH", `/tasks/${task._id}`, { done: true });
    const list = (await api("GET", `/tasks?contactId=${contact._id}`)).body;
    expect(list.done).toHaveLength(1);
    await api("DELETE", `/contacts/${contact._id}`);
    const after = (await api("GET", `/tasks?contactId=${contact._id}`)).body;
    expect(after.done).toHaveLength(0);
  });

  it("refuses the WhatsApp webhook without the shared secret", async () => {
    const res = await api("POST", "/webhooks/waha?token=x", { event: "message.any", payload: {} }, false);
    expect(res.status).toBe(403);
  });
});
