// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { BadRequestException, Body, Controller, Get, Injectable, Patch } from "@nestjs/common";
import { InjectModel, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { z } from "zod";
import { config } from "../common/config";
import { ZodPipe } from "../common/zod.pipe";
import { assertAdmin, AuthUser, CurrentUser } from "../auth/auth";

/** One document: the business profile (name, color, opening hours). */
@Schema({ collection: "settings", timestamps: true })
export class Settings {
  @Prop({ type: String, default: "CRM Inova" }) companyName: string;
  @Prop({ type: String, default: "#534ab7" }) primaryColor: string;
  /** Days the business opens: 0 = Sunday … 6 = Saturday. */
  @Prop({ type: [Number], default: [1, 2, 3, 4, 5] }) openDays: number[];
  @Prop({ type: String, default: "08:00" }) opensAt: string;
  @Prop({ type: String, default: "18:00" }) closesAt: string;
  @Prop({ type: Number, default: 60 }) slotMinutes: number;
  /** ISO 4217 code used to show deal values. */
  @Prop({ type: String, default: "BRL" }) currency: string;
}
export const SettingsSchema = SchemaFactory.createForClass(Settings);

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "use HH:mm");
const settingsInput = z
  .object({
    companyName: z.string().trim().min(1).max(60),
    primaryColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    openDays: z.array(z.number().int().min(0).max(6)).max(7),
    opensAt: hhmm,
    closesAt: hhmm,
    slotMinutes: z.number().int().min(10).max(480),
    currency: z.enum(["BRL", "USD", "EUR"]),
  })
  .partial();

@Injectable()
export class SettingsService {
  constructor(@InjectModel(Settings.name) private readonly model: Model<Settings>) {}

  async get() {
    const doc = (await this.model.findOne().lean()) ?? (await this.model.create({})).toObject();
    return { ...doc, timeZone: config.timeZone };
  }

  async update(input: z.infer<typeof settingsInput>) {
    const current = await this.get();
    const opensAt = input.opensAt ?? current.opensAt;
    const closesAt = input.closesAt ?? current.closesAt;
    if (opensAt >= closesAt) throw new BadRequestException("closesAt: must be after opensAt");
    await this.model.updateOne({}, { $set: input });
    return this.get();
  }
}

@Controller("settings")
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get() get() {
    return this.settings.get();
  }
  @Patch() update(@CurrentUser() me: AuthUser, @Body(new ZodPipe(settingsInput)) body: z.infer<typeof settingsInput>) {
    assertAdmin(me);
    return this.settings.update(body);
  }
}
