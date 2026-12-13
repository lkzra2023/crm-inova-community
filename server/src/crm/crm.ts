import {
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
});
type ContactInput = z.infer<typeof contactInput>;
const stageInput = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
});

@Injectable()
export class CrmService {
  constructor(
    @InjectModel(Contact.name) private readonly contacts: Model<Contact>,
    @InjectModel(Stage.name) private readonly stages: Model<Stage>,
  ) {}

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

  async listContacts(q: { search?: string; stageId?: string; page?: number; pageSize?: number }) {
    const filter: Record<string, unknown> = { ...searchFilter(q.search) };
    if (q.stageId) filter.stageId = new Types.ObjectId(q.stageId);
    const pageSize = Math.min(Math.max(q.pageSize ?? 25, 1), 100);
    const page = Math.max(q.page ?? 1, 1);
    const [items, total] = await Promise.all([
      this.contacts.find(filter).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      this.contacts.countDocuments(filter),
    ]);
    return { items, total, page, pageSize };
  }

  async getContact(contactId: string) {
    const contact = await this.contacts.findById(contactId).lean();
    if (!contact) throw new NotFoundException("Contact not found.");
    return contact;
  }

  async createContact(input: ContactInput) {
    const phone = normalizePhone(input.phone);
    if (phone && (await this.contacts.exists({ phone }))) {
      throw new ConflictException("A contact with this phone already exists.");
    }
    const stageId = input.stageId ? new Types.ObjectId(input.stageId) : await this.firstStageId();
    return this.contacts.create({
      name: input.name,
      phone,
      email: input.email || undefined,
      notes: input.notes ?? "",
      tags: input.tags ?? [],
      stageId,
      stageEnteredAt: new Date(),
    });
  }

  async updateContact(contactId: string, input: Partial<ContactInput>) {
    const $set: Record<string, unknown> = {};
    const $unset: Record<string, 1> = {};
    if (input.name !== undefined) $set.name = input.name;
    if (input.notes !== undefined) $set.notes = input.notes;
    if (input.tags !== undefined) $set.tags = input.tags;
    if (input.email !== undefined) {
      if (input.email) $set.email = input.email;
      else $unset.email = 1;
    }
    if (input.phone !== undefined) {
      const phone = normalizePhone(input.phone);
      if (phone) {
        const other = await this.contacts.exists({ phone, _id: { $ne: contactId } });
        if (other) throw new ConflictException("A contact with this phone already exists.");
        $set.phone = phone;
      } else $unset.phone = 1;
    }
    const contact = await this.contacts.findByIdAndUpdate(contactId, { $set, $unset }, { new: true }).lean();
    if (!contact) throw new NotFoundException("Contact not found.");
    return contact;
  }

  async moveContact(contactId: string, stageId: string) {
    if (!(await this.stages.exists({ _id: stageId }))) throw new NotFoundException("Stage not found.");
    const contact = await this.contacts
      .findByIdAndUpdate(contactId, { stageId: new Types.ObjectId(stageId), stageEnteredAt: new Date() }, { new: true })
      .lean();
    if (!contact) throw new NotFoundException("Contact not found.");
    return contact;
  }

  /** Deleting a contact also deletes everything that belongs to it. */
  async deleteContact(contactId: string) {
    const res = await this.contacts.deleteOne({ _id: contactId });
    if (!res.deletedCount) throw new NotFoundException("Contact not found.");
    const owner = { contactId: new Types.ObjectId(contactId) };
    const db = this.contacts.db;
    const conversations = await db.collection("conversations").find(owner).project({ _id: 1 }).toArray();
    await Promise.all([
      db.collection("appointments").deleteMany(owner),
      db.collection("tasks").deleteMany(owner),
      db.collection("messages").deleteMany({ conversationId: { $in: conversations.map((c) => c._id) } }),
      db.collection("conversations").deleteMany(owner),
    ]);
    return { ok: true };
  }

  /** Imports rows from a spreadsheet; repeated phones are skipped, not overwritten. */
  async importContacts(rows: { name: string; phone?: string; email?: string }[]) {
    const stageId = await this.firstStageId();
    let created = 0;
    let skipped = 0;
    for (const row of rows) {
      const phone = normalizePhone(row.phone);
      if (!row.name?.trim() || (phone && (await this.contacts.exists({ phone })))) {
        skipped++;
        continue;
      }
      await this.contacts.create({
        name: row.name.trim(),
        phone,
        email: row.email?.trim() || undefined,
        stageId,
        stageEnteredAt: new Date(),
      });
      created++;
    }
    return { created, skipped };
  }

  /** Every stage with its contacts (up to `perStage`), for the board view. */
  async board(search?: string, perStage = 200) {
    const stages = await this.listStages();
    const filter = searchFilter(search);
    const columns = await Promise.all(
      stages.map(async (s) => {
        const where = { ...filter, stageId: s._id };
        const [contacts, total] = await Promise.all([
          this.contacts.find(where).sort({ stageEnteredAt: -1 }).limit(perStage).lean(),
          this.contacts.countDocuments(where),
        ]);
        return { ...s, contacts, total };
      }),
    );
    return { stages: columns };
  }
}

const listQuery = z.object({
  search: z.string().max(100).optional(),
  stageId: id.optional(),
  page: z.coerce.number().int().optional(),
  pageSize: z.coerce.number().int().optional(),
});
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
  @Post("stages") createStage(@Body(new ZodPipe(stageInput)) body: z.infer<typeof stageInput>) {
    return this.crm.createStage(body);
  }
  @Put("stages/order") reorder(@Body(new ZodPipe(z.object({ ids: z.array(id).max(50) }))) body: { ids: string[] }) {
    return this.crm.reorderStages(body.ids);
  }
  @Patch("stages/:id") updateStage(
    @Param("id", new ZodPipe(id)) stageId: string,
    @Body(new ZodPipe(stageInput.partial())) body: Partial<z.infer<typeof stageInput>>,
  ) {
    return this.crm.updateStage(stageId, body);
  }
  @Delete("stages/:id") deleteStage(@Param("id", new ZodPipe(id)) stageId: string) {
    return this.crm.deleteStage(stageId);
  }

  @Get("pipeline/board") board(@Query(new ZodPipe(z.object({ search: z.string().max(100).optional() }))) q: { search?: string }) {
    return this.crm.board(q.search);
  }

  @Get("contacts") list(@Query(new ZodPipe(listQuery)) q: z.infer<typeof listQuery>) {
    return this.crm.listContacts(q);
  }
  @Post("contacts/import") import(@Body(new ZodPipe(importBody)) body: z.infer<typeof importBody>) {
    return this.crm.importContacts(body.rows);
  }
  @Get("contacts/:id") get(@Param("id", new ZodPipe(id)) contactId: string) {
    return this.crm.getContact(contactId);
  }
  @Post("contacts") create(@Body(new ZodPipe(contactInput)) body: ContactInput) {
    return this.crm.createContact(body);
  }
  @Patch("contacts/:id") update(
    @Param("id", new ZodPipe(id)) contactId: string,
    @Body(new ZodPipe(contactInput.partial())) body: Partial<ContactInput>,
  ) {
    return this.crm.updateContact(contactId, body);
  }
  @Patch("contacts/:id/stage") move(
    @Param("id", new ZodPipe(id)) contactId: string,
    @Body(new ZodPipe(z.object({ stageId: id }))) body: { stageId: string },
  ) {
    return this.crm.moveContact(contactId, body.stageId);
  }
  @Delete("contacts/:id") remove(@Param("id", new ZodPipe(id)) contactId: string) {
    return this.crm.deleteContact(contactId);
  }
}
