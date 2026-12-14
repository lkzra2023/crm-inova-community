// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Types } from "mongoose";

/**
 * A column of the pipeline board. `order` is its position.
 * `kind` tells what reaching it means: `won` and `lost` close the deal (lost asks for a reason).
 */
@Schema({ collection: "stages", timestamps: true })
export class Stage {
  @Prop({ type: String, required: true, trim: true }) name: string;
  @Prop({ type: String, default: "#534ab7" }) color: string;
  @Prop({ type: Number, default: 0 }) order: number;
  @Prop({ type: String, default: "open", enum: ["open", "won", "lost"] }) kind: "open" | "won" | "lost";
}
export const StageSchema = SchemaFactory.createForClass(Stage);

@Schema({ collection: "contacts", timestamps: true })
export class Contact {
  @Prop({ type: String, required: true, trim: true }) name: string;
  /** Digits only, with country code (e.g. 5511999998888). Optional, unique when present. */
  @Prop({ type: String, trim: true }) phone?: string;
  @Prop({ type: String, trim: true, lowercase: true }) email?: string;
  @Prop({ type: String, default: "" }) notes: string;
  @Prop({ type: [String], default: [] }) tags: string[];
  @Prop({ type: Types.ObjectId, ref: "Stage", index: true }) stageId?: Types.ObjectId;
  @Prop({ type: Date }) stageEnteredAt?: Date;
  /** Expected value of the deal, in the business currency. */
  @Prop({ type: Number, min: 0 }) value?: number;
  /** Why the deal was lost (set when moved to a `lost` stage). */
  @Prop({ type: String }) lostReason?: string;
  /** Team member responsible for this contact. */
  @Prop({ type: Types.ObjectId, ref: "User", index: true }) ownerId?: Types.ObjectId;
}
export const ContactSchema = SchemaFactory.createForClass(Contact);
ContactSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } });
