// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post } from "@nestjs/common";
import { InjectModel, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { z } from "zod";
import { assertAdmin, AuthUser, CurrentUser } from "../auth/auth";
import { objectIdPattern, ZodPipe } from "../common/zod.pipe";

/** Ready-made chat message. `{nome}` / `{name}` is replaced by the contact's first name on screen. */
@Schema({ collection: "quick_replies", timestamps: true })
export class QuickReply {
  @Prop({ type: String, required: true, trim: true }) title: string;
  @Prop({ type: String, required: true }) text: string;
}
export const QuickReplySchema = SchemaFactory.createForClass(QuickReply);

const input = z.object({ title: z.string().trim().min(1).max(60), text: z.string().trim().min(1).max(2000) });
const id = z.string().regex(objectIdPattern, "invalid id");

@Controller("quick-replies")
export class QuickRepliesController {
  constructor(@InjectModel(QuickReply.name) private readonly replies: Model<QuickReply>) {}

  @Get() list() {
    return this.replies.find().sort({ title: 1 }).lean();
  }

  @Post() create(@CurrentUser() me: AuthUser, @Body(new ZodPipe(input)) body: z.infer<typeof input>) {
    assertAdmin(me);
    return this.replies.create(body);
  }

  @Patch(":id") async update(
    @CurrentUser() me: AuthUser,
    @Param("id", new ZodPipe(id)) replyId: string,
    @Body(new ZodPipe(input.partial())) body: Partial<z.infer<typeof input>>,
  ) {
    assertAdmin(me);
    const reply = await this.replies.findByIdAndUpdate(replyId, body, { new: true }).lean();
    if (!reply) throw new NotFoundException("Quick reply not found.");
    return reply;
  }

  @Delete(":id") async remove(@CurrentUser() me: AuthUser, @Param("id", new ZodPipe(id)) replyId: string) {
    assertAdmin(me);
    await this.replies.deleteOne({ _id: replyId });
    return { ok: true };
  }
}
