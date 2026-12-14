// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { Injectable } from "@nestjs/common";
import { InjectModel, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import type { AuthUser } from "../auth/auth";

export type ActivityType = "created" | "stage" | "note" | "appointment" | "task" | "owner" | "value";

/** One line of a contact's history. Written by the services, never edited. */
@Schema({ collection: "activities", timestamps: true })
export class Activity {
  @Prop({ type: Types.ObjectId, ref: "Contact", required: true, index: true }) contactId: Types.ObjectId;
  @Prop({ type: String, required: true }) type: ActivityType;
  @Prop({ type: String, default: "" }) text: string;
  /** Who did it. Empty = the system (e.g. a WhatsApp message created the contact). */
  @Prop({ type: Types.ObjectId, ref: "User" }) userId?: Types.ObjectId;
  @Prop({ type: String }) userName?: string;
  @Prop({ type: Date, required: true }) at: Date;
}
export const ActivitySchema = SchemaFactory.createForClass(Activity);

@Injectable()
export class ActivityService {
  constructor(@InjectModel(Activity.name) private readonly activities: Model<Activity>) {}

  async log(contactId: Types.ObjectId | string, type: ActivityType, text: string, actor?: AuthUser) {
    await this.activities.create({
      contactId: new Types.ObjectId(String(contactId)),
      type,
      text,
      userId: actor ? new Types.ObjectId(actor.sub) : undefined,
      userName: actor?.name,
      at: new Date(),
    });
  }

  forContact(contactId: string, limit = 100) {
    return this.activities.find({ contactId: new Types.ObjectId(contactId) }).sort({ at: -1 }).limit(limit).lean();
  }
}
