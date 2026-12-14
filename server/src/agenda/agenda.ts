// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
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
  Query,
} from "@nestjs/common";
import { InjectModel, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { z } from "zod";
import { config } from "../common/config";
import { objectIdPattern, ZodPipe } from "../common/zod.pipe";
import { SettingsService } from "../settings/settings";
import { ActivityService } from "../activity/activity";
import { AuthUser, CurrentUser } from "../auth/auth";
import { freeSlots } from "./slots";

@Schema({ collection: "appointments", timestamps: true })
export class Appointment {
  @Prop({ type: Types.ObjectId, ref: "Contact", required: true, index: true }) contactId: Types.ObjectId;
  @Prop({ type: Date, required: true, index: true }) startsAt: Date;
  @Prop({ type: Date, required: true }) endsAt: Date;
  @Prop({ type: String, default: "" }) title: string;
  @Prop({ type: String, default: "scheduled", enum: ["scheduled", "confirmed", "done", "missed", "cancelled"] }) status: string;
  @Prop({ type: String, default: "" }) notes: string;
}
export const AppointmentSchema = SchemaFactory.createForClass(Appointment);

const id = z.string().regex(objectIdPattern, "invalid id");
const status = z.enum(["scheduled", "confirmed", "done", "missed", "cancelled"]);
const createInput = z.object({
  contactId: id,
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().optional(),
  title: z.string().max(120).optional(),
  notes: z.string().max(2000).optional(),
});
const updateInput = z.object({
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
  title: z.string().max(120).optional(),
  notes: z.string().max(2000).optional(),
  status: status.optional(),
});
const rangeQuery = z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() });

@Injectable()
export class AgendaService {
  constructor(
    @InjectModel(Appointment.name) private readonly appointments: Model<Appointment>,
    private readonly settings: SettingsService,
    private readonly activity: ActivityService,
  ) {}

  /** Appointments in the range (default: from now to 7 days ahead), with the contact name. */
  async list(from?: Date, to?: Date) {
    const start = from ?? new Date();
    const end = to ?? new Date(start.getTime() + 7 * 86_400_000);
    return this.appointments
      .find({ startsAt: { $gte: start, $lt: end } })
      .sort({ startsAt: 1 })
      .populate("contactId", "name phone")
      .lean();
  }

  async slots(days = 7) {
    const s = await this.settings.get();
    const now = new Date();
    const busy = await this.appointments
      .find({ status: { $ne: "cancelled" }, endsAt: { $gt: now } })
      .select("startsAt endsAt")
      .lean();
    return freeSlots(s, busy, config.timeZone, now, days);
  }

  private async assertFree(startsAt: Date, endsAt: Date, ignoreId?: string) {
    const clash = await this.appointments.exists({
      status: { $ne: "cancelled" },
      startsAt: { $lt: endsAt },
      endsAt: { $gt: startsAt },
      ...(ignoreId ? { _id: { $ne: ignoreId } } : {}),
    });
    if (clash) throw new ConflictException("This time is already taken.");
  }

  async create(input: z.infer<typeof createInput>, actor?: AuthUser) {
    const s = await this.settings.get();
    const endsAt = input.endsAt ?? new Date(input.startsAt.getTime() + s.slotMinutes * 60_000);
    await this.assertFree(input.startsAt, endsAt);
    const appt = await this.appointments.create({ ...input, contactId: new Types.ObjectId(input.contactId), endsAt });
    // History text: "booked|<instant>|<title>"; the screen formats the date in the business time zone.
    await this.activity.log(input.contactId, "appointment", `booked|${input.startsAt.toISOString()}|${input.title ?? ""}`, actor);
    return appt;
  }

  async update(appointmentId: string, input: z.infer<typeof updateInput>, actor?: AuthUser) {
    const current = await this.appointments.findById(appointmentId).lean();
    if (!current) throw new NotFoundException("Appointment not found.");
    if (input.startsAt || input.endsAt) {
      const startsAt = input.startsAt ?? current.startsAt;
      const length = current.endsAt.getTime() - current.startsAt.getTime();
      input.endsAt = input.endsAt ?? new Date(startsAt.getTime() + length);
      await this.assertFree(startsAt, input.endsAt, appointmentId);
    }
    const updated = await this.appointments.findByIdAndUpdate(appointmentId, input, { new: true }).lean();
    if (updated && input.status && input.status !== current.status) {
      await this.activity.log(current.contactId, "appointment", `${input.status}|${updated.startsAt.toISOString()}|${updated.title}`, actor);
    }
    return updated;
  }

  async remove(appointmentId: string) {
    await this.appointments.deleteOne({ _id: appointmentId });
    return { ok: true };
  }

  forContact(contactId: string) {
    return this.appointments.find({ contactId: new Types.ObjectId(contactId) }).sort({ startsAt: -1 }).lean();
  }
}

@Controller("appointments")
export class AgendaController {
  constructor(private readonly agenda: AgendaService) {}

  @Get() list(@Query(new ZodPipe(rangeQuery)) q: z.infer<typeof rangeQuery>) {
    return this.agenda.list(q.from, q.to);
  }
  @Get("slots") slots(@Query(new ZodPipe(z.object({ days: z.coerce.number().int().min(1).max(31).optional() }))) q: { days?: number }) {
    return this.agenda.slots(q.days);
  }
  @Get("contact/:id") forContact(@Param("id", new ZodPipe(id)) contactId: string) {
    return this.agenda.forContact(contactId);
  }
  @Post() create(@CurrentUser() me: AuthUser, @Body(new ZodPipe(createInput)) body: z.infer<typeof createInput>) {
    return this.agenda.create(body, me);
  }
  @Patch(":id") update(
    @CurrentUser() me: AuthUser,
    @Param("id", new ZodPipe(id)) appointmentId: string,
    @Body(new ZodPipe(updateInput)) body: z.infer<typeof updateInput>,
  ) {
    return this.agenda.update(appointmentId, body, me);
  }
  @Delete(":id") remove(@Param("id", new ZodPipe(id)) appointmentId: string) {
    return this.agenda.remove(appointmentId);
  }
}
