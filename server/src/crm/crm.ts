// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Injectable,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { z } from "zod";
import { ActivityService } from "../activity/activity";
import { assertAdmin, AuthUser, CurrentUser, User } from "../auth/auth";
import { objectIdPattern, ZodPipe } from "../common/zod.pipe";
import { Contact, Stage } from "./crm.schemas";

/** Keeps only digits; a phone is stored with country code, e.g. 5511999998888. */
export function normalizePhone(raw: string | undefined | null): string | undefined {
  const digits = (raw ?? "").replace(/\D/g, "");
  return digits.length >= 8 ? digits : undefined;
}

/** Case-insensitive "contains" search on name, email and phone. Escapes regex metacharacters. */
export function searchFilter(search: string | undefined): Record<string, unknown> {
  const term = (search ?? "").trim();
  if (!term) return {};
  const safe = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const or: Record<string, unknown>[] = [
    { name: { $regex: safe, $options: "i" } },
    { email: { $regex: safe, $options: "i" } },
  ];
  const digits = term.replace(/\D/g, "");
  if (digits) or.push({ phone: { $regex: digits } });
  return { $or: or };
}

const id = z.string().regex(objectIdPattern, "invalid id");
const contactInput = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().email().max(200).optional().nullable().or(z.literal("")),
  notes: z.string().max(5000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  stageId: id.optional().nullable(),
  value: z.number().min(0).max(1e12).optional().nullable(),
  ownerId: id.optional().nullable(),
});
type ContactInput = z.infer<typeof contactInput>;
const stageInput = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  kind: z.enum(["open", "won", "lost"]).optional(),
});
/** `owner`: a user id, `me` or `none`. */
const ownerFilter = z.union([id, z.literal("me"), z.literal("none")]).optional();

const ownerPopulate = { path: "ownerId", select: "name" };

@Injectable()
export class CrmService {
  constructor(
    @InjectModel(Contact.name) private readonly contacts: Model<Contact>,
    @InjectModel(Stage.name) private readonly stages: Model<Stage>,
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly activity: ActivityService,
  ) {}

  // ---------- Stages ----------

  listStages() {
    return this.stages.find().sort({ order: 1, createdAt: 1 }).lean();
  }

  async firstStageId(): Promise<Types.ObjectId | undefined> {
    const first = await this.stages.findOne().sort({ order: 1, createdAt: 1 }).lean();
    return first?._id;
  }

  async createStage(input: z.infer<typeof stageInput>) {
    const last = await this.stages.findOne().sort({ order: -1 }).lean();
    return this.stages.create({ ...input, order: (last?.order ?? -1) + 1 });
  }

  async updateStage(stageId: string, input: Partial<z.infer<typeof stageInput>>) {
    const stage = await this.stages.findByIdAndUpdate(stageId, input, { new: true }).lean();
    if (!stage) throw new NotFoundException("Stage not found.");
    return stage;
  }

  async deleteStage(stageId: string) {
    const inUse = await this.contacts.countDocuments({ stageId: new Types.ObjectId(stageId) });
    if (inUse) throw new ConflictException(`Move the ${inUse} contact(s) out of this stage before deleting it.`);
    await this.stages.deleteOne({ _id: stageId });
    return { ok: true };
  }

  async reorderStages(ids: string[]) {
    await Promise.all(ids.map((stageId, order) => this.stages.updateOne({ _id: stageId }, { order })));
    return this.listStages();
  }

  // ---------- Contacts ----------

  private filterFor(q: { search?: string; owner?: string; tag?: string }, me: AuthUser): Record<string, unknown> {
    const filter: Record<string, unknown> = { ...searchFilter(q.search) };
    if (q.owner === "me") filter.ownerId = new Types.ObjectId(me.sub);
    else if (q.owner === "none") filter.ownerId = { $exists: false };
    else if (q.owner) filter.ownerId = new Types.ObjectId(q.owner);
    if (q.tag) filter.tags = q.tag;
    return filter;
  }

  async listContacts(q: { search?: string; stageId?: string; owner?: string; tag?: string; page?: number; pageSize?: number }, me: AuthUser) {
    const filter = this.filterFor(q, me);
    if (q.stageId) filter.stageId = new Types.ObjectId(q.stageId);
    const pageSize = Math.min(Math.max(q.pageSize ?? 25, 1), 100);
    const page = Math.max(q.page ?? 1, 1);
    const [items, total] = await Promise.all([
      this.contacts.find(filter).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).populate(ownerPopulate).lean(),
      this.contacts.countDocuments(filter),
    ]);
    return { items, total, page, pageSize };
  }

  async tags() {
    return (await this.contacts.distinct("tags")).sort();
  }

  async getContact(contactId: string) {
    const contact = await this.contacts.findById(contactId).populate(ownerPopulate).lean();
    if (!contact) throw new NotFoundException("Contact not found.");
    return contact;
  }

  private async assertOwner(ownerId: string | null | undefined) {
    if (ownerId && !(await this.users.exists({ _id: ownerId, active: true }))) throw new BadRequestException("ownerId: unknown user");
  }

  async createContact(input: ContactInput, actor?: AuthUser) {
    const phone = normalizePhone(input.phone);
    if (phone && (await this.contacts.exists({ phone }))) {
      throw new ConflictException("A contact with this phone already exists.");
    }
    await this.assertOwner(input.ownerId);
    const stageId = input.stageId ? new Types.ObjectId(input.stageId) : await this.firstStageId();
    const contact = await this.contacts.create({
      name: input.name,
      phone,
      email: input.email || undefined,
      notes: input.notes ?? "",
      tags: input.tags ?? [],
      stageId,
      stageEnteredAt: new Date(),
      value: input.value ?? undefined,
      ownerId: input.ownerId ? new Types.ObjectId(input.ownerId) : undefined,
    });
    await this.activity.log(contact._id, "created", actor ? "" : "whatsapp", actor);
    return contact;
  }

  async updateContact(contactId: string, input: Partial<ContactInput>, actor: AuthUser) {
    const before = await this.contacts.findById(contactId).populate(ownerPopulate).lean();
    if (!before) throw new NotFoundException("Contact not found.");
    const $set: Record<string, unknown> = {};
    const $unset: Record<string, 1> = {};
    const put = (key: string, value: unknown) => (value === null || value === "" ? ($unset[key] = 1) : ($set[key] = value));
    if (input.name !== undefined) $set.name = input.name;
    if (input.notes !== undefined) $set.notes = input.notes;
    if (input.tags !== undefined) $set.tags = input.tags;
    if (input.email !== undefined) put("email", input.email);
    if (input.value !== undefined) put("value", input.value);
    if (input.ownerId !== undefined) {
      await this.assertOwner(input.ownerId);
      put("ownerId", input.ownerId ? new Types.ObjectId(input.ownerId) : null);
    }
    if (input.phone !== undefined) {
      const phone = normalizePhone(input.phone);
      if (phone && (await this.contacts.exists({ phone, _id: { $ne: contactId } }))) {
        throw new ConflictException("A contact with this phone already exists.");
      }
      put("phone", phone ?? null);
    }
    const contact = await this.contacts.findByIdAndUpdate(contactId, { $set, $unset }, { new: true }).populate(ownerPopulate).lean();
    const ownerName = (c: typeof before | null) => (c?.ownerId as unknown as { name?: string } | undefined)?.name ?? "";
    if (input.ownerId !== undefined && ownerName(before) !== ownerName(contact)) {
      await this.activity.log(contactId, "owner", ownerName(contact), actor);
    }
    if (input.value !== undefined && (before.value ?? null) !== (input.value ?? null)) {
      await this.activity.log(contactId, "value", input.value == null ? "" : String(input.value), actor);
    }
    return contact;
  }

  async moveContact(contactId: string, stageId: string, lostReason: string | undefined, actor?: AuthUser) {
    const stage = await this.stages.findById(stageId).lean();
    if (!stage) throw new NotFoundException("Stage not found.");
    if (stage.kind === "lost" && !lostReason?.trim()) throw new BadRequestException("lostReason: tell why the deal was lost");
    const before = await this.contacts.findById(contactId).lean();
    if (!before) throw new NotFoundException("Contact not found.");
    if (String(before.stageId) === stageId) return before;
    const update =
      stage.kind === "lost"
        ? { $set: { stageId: stage._id, stageEnteredAt: new Date(), lostReason: lostReason!.trim() } }
        : { $set: { stageId: stage._id, stageEnteredAt: new Date() }, $unset: { lostReason: 1 } };
    const contact = await this.contacts.findByIdAndUpdate(contactId, update, { new: true }).lean();
    await this.activity.log(contactId, "stage", stage.kind === "lost" ? `${stage.name}: ${lostReason!.trim()}` : stage.name, actor);
    return contact;
  }

  async addNote(contactId: string, text: string, actor: AuthUser) {
    if (!(await this.contacts.exists({ _id: contactId }))) throw new NotFoundException("Contact not found.");
    await this.activity.log(contactId, "note", text, actor);
    return { ok: true };
  }

  /** Contact history: team actions and WhatsApp messages, newest first. */
  async timeline(contactId: string) {
    const owner = { contactId: new Types.ObjectId(contactId) };
    const db = this.contacts.db;
    const conv = await db.collection("conversations").findOne(owner, { projection: { _id: 1 } });
    const [activities, messages] = await Promise.all([
      this.activity.forContact(contactId),
      conv
        ? db.collection("messages").find({ conversationId: conv._id }).sort({ at: -1 }).limit(50).toArray()
        : Promise.resolve([]),
    ]);
    const items = [
      ...activities.map((a) => ({ _id: String(a._id), kind: a.type, text: a.text, userName: a.userName, at: a.at })),
      ...messages.map((m) => ({ _id: String(m._id), kind: m.direction === "in" ? "message_in" : "message_out", text: m.text as string, at: m.at as Date })),
    ];
    return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 120);
  }

  /** Deleting a contact also deletes everything that belongs to it. */
  async deleteContact(contactId: string, actor: AuthUser) {
    assertAdmin(actor);
    const res = await this.contacts.deleteOne({ _id: contactId });
    if (!res.deletedCount) throw new NotFoundException("Contact not found.");
    const owner = { contactId: new Types.ObjectId(contactId) };
    const db = this.contacts.db;
    const conversations = await db.collection("conversations").find(owner).project({ _id: 1 }).toArray();
    await Promise.all([
      db.collection("appointments").deleteMany(owner),
      db.collection("tasks").deleteMany(owner),
      db.collection("activities").deleteMany(owner),
      db.collection("messages").deleteMany({ conversationId: { $in: conversations.map((c) => c._id) } }),
      db.collection("conversations").deleteMany(owner),
    ]);
    return { ok: true };
  }

  /** Imports rows from a spreadsheet; repeated phones are skipped, not overwritten. */
  async importContacts(rows: { name: string; phone?: string; email?: string }[], actor: AuthUser) {
    const stageId = await this.firstStageId();
    let created = 0;
    let skipped = 0;
    for (const row of rows) {
      const phone = normalizePhone(row.phone);
      if (!row.name?.trim() || (phone && (await this.contacts.exists({ phone })))) {
        skipped++;
        continue;
      }
      const contact = await this.contacts.create({
        name: row.name.trim(),
        phone,
        email: row.email?.trim() || undefined,
        stageId,
        stageEnteredAt: new Date(),
      });
      await this.activity.log(contact._id, "created", "import", actor);
      created++;
    }
    return { created, skipped };
  }

  /** Every stage with its contacts (up to `perStage`), count and total value, for the board. */
  async board(q: { search?: string; owner?: string; tag?: string }, me: AuthUser, perStage = 200) {
    const stages = await this.listStages();
    const filter = this.filterFor(q, me);
    const columns = await Promise.all(
      stages.map(async (s) => {
        const where = { ...filter, stageId: s._id };
        const [contacts, sums] = await Promise.all([
          this.contacts.find(where).sort({ stageEnteredAt: -1 }).limit(perStage).populate(ownerPopulate).lean(),
          this.contacts.aggregate<{ total: number; value: number }>([
            { $match: where },
            { $group: { _id: null, total: { $sum: 1 }, value: { $sum: { $ifNull: ["$value", 0] } } } },
          ]),
        ]);
        return { ...s, contacts, total: sums[0]?.total ?? 0, value: sums[0]?.value ?? 0 };
      }),
    );
    return { stages: columns };
  }
}

const listQuery = z.object({
  search: z.string().max(100).optional(),
  stageId: id.optional(),
  owner: ownerFilter,
  tag: z.string().max(40).optional(),
  page: z.coerce.number().int().optional(),
  pageSize: z.coerce.number().int().optional(),
});
const boardQuery = z.object({ search: z.string().max(100).optional(), owner: ownerFilter, tag: z.string().max(40).optional() });
const importBody = z.object({
  rows: z
    .array(z.object({ name: z.string().max(120), phone: z.string().max(30).optional(), email: z.string().max(200).optional() }))
    .max(5000),
});

@Controller()
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get("stages") listStages() {
    return this.crm.listStages();
  }
  @Post("stages") createStage(@CurrentUser() me: AuthUser, @Body(new ZodPipe(stageInput)) body: z.infer<typeof stageInput>) {
    assertAdmin(me);
    return this.crm.createStage(body);
  }
  @Put("stages/order") reorder(@CurrentUser() me: AuthUser, @Body(new ZodPipe(z.object({ ids: z.array(id).max(50) }))) body: { ids: string[] }) {
    assertAdmin(me);
    return this.crm.reorderStages(body.ids);
  }
  @Patch("stages/:id") updateStage(
    @CurrentUser() me: AuthUser,
    @Param("id", new ZodPipe(id)) stageId: string,
    @Body(new ZodPipe(stageInput.partial())) body: Partial<z.infer<typeof stageInput>>,
  ) {
    assertAdmin(me);
    return this.crm.updateStage(stageId, body);
  }
  @Delete("stages/:id") deleteStage(@CurrentUser() me: AuthUser, @Param("id", new ZodPipe(id)) stageId: string) {
    assertAdmin(me);
    return this.crm.deleteStage(stageId);
  }

  @Get("pipeline/board") board(@CurrentUser() me: AuthUser, @Query(new ZodPipe(boardQuery)) q: z.infer<typeof boardQuery>) {
    return this.crm.board(q, me);
  }

  @Get("contacts") list(@CurrentUser() me: AuthUser, @Query(new ZodPipe(listQuery)) q: z.infer<typeof listQuery>) {
    return this.crm.listContacts(q, me);
  }
  @Get("contacts/tags") tags() {
    return this.crm.tags();
  }
  @Post("contacts/import") import(@CurrentUser() me: AuthUser, @Body(new ZodPipe(importBody)) body: z.infer<typeof importBody>) {
    return this.crm.importContacts(body.rows, me);
  }
  @Get("contacts/:id") get(@Param("id", new ZodPipe(id)) contactId: string) {
    return this.crm.getContact(contactId);
  }
  @Get("contacts/:id/timeline") timeline(@Param("id", new ZodPipe(id)) contactId: string) {
    return this.crm.timeline(contactId);
  }
  @Post("contacts/:id/notes") note(
    @CurrentUser() me: AuthUser,
    @Param("id", new ZodPipe(id)) contactId: string,
    @Body(new ZodPipe(z.object({ text: z.string().trim().min(1).max(5000) }))) body: { text: string },
  ) {
    return this.crm.addNote(contactId, body.text, me);
  }
  @Post("contacts") create(@CurrentUser() me: AuthUser, @Body(new ZodPipe(contactInput)) body: ContactInput) {
    return this.crm.createContact(body, me);
  }
  @Patch("contacts/:id") update(
    @CurrentUser() me: AuthUser,
    @Param("id", new ZodPipe(id)) contactId: string,
    @Body(new ZodPipe(contactInput.partial())) body: Partial<ContactInput>,
  ) {
    return this.crm.updateContact(contactId, body, me);
  }
  @Patch("contacts/:id/stage") move(
    @CurrentUser() me: AuthUser,
    @Param("id", new ZodPipe(id)) contactId: string,
    @Body(new ZodPipe(z.object({ stageId: id, lostReason: z.string().max(300).optional() }))) body: { stageId: string; lostReason?: string },
  ) {
    return this.crm.moveContact(contactId, body.stageId, body.lostReason, me);
  }
  @Delete("contacts/:id") remove(@CurrentUser() me: AuthUser, @Param("id", new ZodPipe(id)) contactId: string) {
    return this.crm.deleteContact(contactId, me);
  }
}
