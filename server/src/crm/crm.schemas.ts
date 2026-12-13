import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Types } from "mongoose";

/** A column of the pipeline board. Order is the position on the board. */
@Schema({ collection: "stages", timestamps: true })
export class Stage {
  @Prop({ type: String, required: true, trim: true }) name: string;
  @Prop({ type: String, default: "#534ab7" }) color: string;
  @Prop({ type: Number, default: 0 }) order: number;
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
}
export const ContactSchema = SchemaFactory.createForClass(Contact);
ContactSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } });
ContactSchema.index({ name: "text" });
