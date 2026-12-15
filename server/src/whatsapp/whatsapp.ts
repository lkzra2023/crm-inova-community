// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Injectable,
  Logger,
  NotFoundException,
  Param,
  Post,
  Query,
  ServiceUnavailableException,
} from "@nestjs/common";
import { createHash, timingSafeEqual } from "node:crypto";

/** Compares secrets in constant time, so the answer time does not leak how much of it was right. */
function sameSecret(a: string, b: string): boolean {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
}
import { InjectModel, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { z } from "zod";
import { assertAdmin, AuthUser, CurrentUser, Public } from "../auth/auth";
import { config } from "../common/config";
import { objectIdPattern, ZodPipe } from "../common/zod.pipe";
import { CrmService, normalizePhone, searchFilter } from "../crm/crm";
import { Contact } from "../crm/crm.schemas";

@Schema({ collection: "conversations", timestamps: true })
export class Conversation {
  @Prop({ type: Types.ObjectId, ref: "Contact", required: true, unique: true }) contactId: Types.ObjectId;
  @Prop({ type: Date }) lastMessageAt?: Date;
  @Prop({ type: String, default: "" }) lastMessagePreview: string;
  @Prop({ type: Number, default: 0 }) unread: number;
}
export const ConversationSchema = SchemaFactory.createForClass(Conversation);

@Schema({ collection: "messages", timestamps: true })
export class Message {
  @Prop({ type: Types.ObjectId, ref: "Conversation", required: true, index: true }) conversationId: Types.ObjectId;
  @Prop({ type: String, required: true, enum: ["in", "out"] }) direction: "in" | "out";
  @Prop({ type: String, default: "" }) text: string;
  /** WhatsApp message id: makes the webhook idempotent (WAHA may deliver the same event twice). */
  @Prop({ type: String }) providerId?: string;
  @Prop({ type: Date, required: true }) at: Date;
}
export const MessageSchema = SchemaFactory.createForClass(Message);
MessageSchema.index({ providerId: 1 }, { unique: true, partialFilterExpression: { providerId: { $type: "string" } } });

/** Thin client for the WAHA HTTP API (https://waha.devlike.pro). */
@Injectable()
export class WahaClient {
  get configured() {
    return Boolean(config.wahaUrl);
  }

  async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (!this.configured) throw new ServiceUnavailableException("WhatsApp is not configured (WAHA_URL).");
    const res = await fetch(`${config.wahaUrl}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(config.wahaApiKey ? { "X-Api-Key": config.wahaApiKey } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) throw new ServiceUnavailableException(`WhatsApp gateway answered ${res.status}.`);
    const text = await res.text();
    return (text ? JSON.parse(text) : {}) as T;
  }
}

const id = z.string().regex(objectIdPattern, "invalid id");
const preview = (text: string) => text.replace(/\s+/g, " ").slice(0, 120);

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  constructor(
    @InjectModel(Conversation.name) private readonly conversations: Model<Conversation>,
    @InjectModel(Message.name) private readonly messages: Model<Message>,
    @InjectModel(Contact.name) private readonly contacts: Model<Contact>,
    private readonly crm: CrmService,
    private readonly waha: WahaClient,
  ) {}

  // ---------- Connection ----------

  async status() {
    if (!this.waha.configured) return { configured: false, status: "NOT_CONFIGURED" };
    try {
      const s = await this.waha.call<{ status?: string; me?: { id?: string } }>("GET", `/api/sessions/${config.wahaSession}`);
      return { configured: true, status: s.status ?? "UNKNOWN", number: s.me?.id?.split("@")[0] };
    } catch {
      return { configured: true, status: "STOPPED" };
    }
  }

  /** Creates (or restarts) the session pointing its webhook to this server. */
  async start() {
    const webhookUrl = `${config.publicServerUrl}/api/webhooks/waha?token=${encodeURIComponent(config.webhookSecret)}`;
    const sessionConfig = { webhooks: [{ url: webhookUrl, events: ["message.any"] }] };
    try {
      await this.waha.call("POST", "/api/sessions", { name: config.wahaSession, start: true, config: sessionConfig });
    } catch {
      await this.waha.call("PUT", `/api/sessions/${config.wahaSession}`, { config: sessionConfig });
      await this.waha.call("POST", `/api/sessions/${config.wahaSession}/start`);
    }
    return this.status();
  }

  async qr() {
    const img = await this.waha.call<{ mimetype?: string; data?: string }>(
      "GET",
      `/api/${config.wahaSession}/auth/qr?format=image`,
    );
    if (!img.data) throw new NotFoundException("No QR code right now.");
    return { image: `data:${img.mimetype ?? "image/png"};base64,${img.data}` };
  }

  async logout() {
    await this.waha.call("POST", `/api/sessions/${config.wahaSession}/logout`);
    return this.status();
  }

  // ---------- Conversations ----------

  async listConversations(search?: string) {
    const filter = searchFilter(search);
    const contactIds = Object.keys(filter).length
      ? (await this.contacts.find(filter).select("_id").limit(500).lean()).map((c) => c._id)
      : undefined;
    return this.conversations
      .find(contactIds ? { contactId: { $in: contactIds } } : {})
      .sort({ lastMessageAt: -1 })
      .limit(200)
      .populate("contactId", "name phone")
      .lean();
  }

  async openForContact(contactId: string) {
    const contact = await this.crm.getContact(contactId);
    const conv = await this.conversations.findOneAndUpdate(
      { contactId: contact._id },
      { $setOnInsert: { contactId: contact._id } },
      { upsert: true, new: true },
    );
    return conv.toObject();
  }

  async history(conversationId: string) {
    const conv = await this.conversations.findByIdAndUpdate(conversationId, { unread: 0 }, { new: true }).populate("contactId", "name phone").lean();
    if (!conv) throw new NotFoundException("Conversation not found.");
    const items = await this.messages.find({ conversationId: conv._id }).sort({ at: -1 }).limit(200).lean();
    return { conversation: conv, messages: items.reverse() };
  }

  async send(conversationId: string, text: string) {
    const conv = await this.conversations.findById(conversationId).lean();
    if (!conv) throw new NotFoundException("Conversation not found.");
    const contact = await this.contacts.findById(conv.contactId).lean();
    if (!contact?.phone) throw new BadRequestException("This contact has no phone number.");
    const sent = await this.waha.call<{ id?: string | { _serialized?: string } }>("POST", "/api/sendText", {
      session: config.wahaSession,
      chatId: `${contact.phone}@c.us`,
      text,
    });
    const providerId = typeof sent.id === "string" ? sent.id : sent.id?._serialized;
    const at = new Date();
    const msg = await this.messages.create({ conversationId: conv._id, direction: "out", text, providerId, at });
    await this.conversations.updateOne({ _id: conv._id }, { lastMessageAt: at, lastMessagePreview: preview(text) });
    return msg.toObject();
  }

  // ---------- Webhook ----------

  /** Stores a WhatsApp message (incoming, or sent from the phone itself). Groups and statuses are ignored. */
  async ingest(event: { event?: string; payload?: Record<string, any> }) {
    const p = event.payload;
    if (!p || !String(event.event ?? "").startsWith("message")) return { ignored: true };
    const fromMe = Boolean(p.fromMe);
    const chatId: string = fromMe ? p.to : p.from;
    if (!chatId?.endsWith("@c.us")) return { ignored: true };
    const phone = normalizePhone(chatId.split("@")[0]);
    if (!phone) return { ignored: true };
    const providerId: string | undefined = typeof p.id === "string" ? p.id : p.id?._serialized;
    if (providerId && (await this.messages.exists({ providerId }))) return { duplicate: true };

    let contact = await this.contacts.findOne({ phone }).lean();
    if (!contact) {
      if (fromMe) return { ignored: true }; // a message the team sent to someone who is not a contact
      const name = String(p._data?.notifyName ?? p.notifyName ?? "").trim() || `+${phone}`;
      contact = (await this.crm.createContact({ name, phone })).toObject();
    }
    const conv = await this.openForContact(String(contact._id));
    const text = String(p.body ?? (p.hasMedia ? "[media]" : ""));
    const at = p.timestamp ? new Date(Number(p.timestamp) * 1000) : new Date();
    try {
      await this.messages.create({ conversationId: conv._id, direction: fromMe ? "out" : "in", text, providerId, at });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) return { duplicate: true };
      throw err;
    }
    await this.conversations.updateOne(
      { _id: conv._id },
      { $set: { lastMessageAt: at, lastMessagePreview: preview(text) }, ...(fromMe ? {} : { $inc: { unread: 1 } }) },
    );
    this.logger.debug(`Message ${fromMe ? "sent" : "received"} for contact ${contact._id}`);
    return { ok: true };
  }
}

@Controller()
export class WhatsappController {
  constructor(private readonly wa: WhatsappService) {}

  @Get("whatsapp/status") status() {
    return this.wa.status();
  }
  @Post("whatsapp/start") start(@CurrentUser() me: AuthUser) {
    assertAdmin(me);
    return this.wa.start();
  }
  @Get("whatsapp/qr") qr() {
    return this.wa.qr();
  }
  @Post("whatsapp/logout") logout(@CurrentUser() me: AuthUser) {
    assertAdmin(me);
    return this.wa.logout();
  }

  @Get("conversations") list(@Query(new ZodPipe(z.object({ search: z.string().max(100).optional() }))) q: { search?: string }) {
    return this.wa.listConversations(q.search);
  }
  @Post("conversations/by-contact/:contactId") open(@Param("contactId", new ZodPipe(id)) contactId: string) {
    return this.wa.openForContact(contactId);
  }
  @Get("conversations/:id/messages") history(@Param("id", new ZodPipe(id)) conversationId: string) {
    return this.wa.history(conversationId);
  }
  @Post("conversations/:id/messages") send(
    @Param("id", new ZodPipe(id)) conversationId: string,
    @Body(new ZodPipe(z.object({ text: z.string().trim().min(1).max(4000) }))) body: { text: string },
  ) {
    return this.wa.send(conversationId, body.text);
  }

  /** Called by WAHA. Protected by the shared secret in the URL, not by a user session. */
  @Public()
  @Post("webhooks/waha")
  @HttpCode(200)
  webhook(@Query("token") token: string, @Body() body: { event?: string; payload?: Record<string, unknown> }) {
    if (!config.webhookSecret || !sameSecret(String(token ?? ""), config.webhookSecret)) {
      throw new ForbiddenException("Invalid webhook token.");
    }
    return this.wa.ingest(body);
  }
}
