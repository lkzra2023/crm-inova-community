// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { Body, Controller, Delete, Get, Injectable, NotFoundException, Param, Patch, Post, Query } from "@nestjs/common";
import { InjectModel, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { z } from "zod";
import { objectIdPattern, ZodPipe } from "../common/zod.pipe";
import { ActivityService } from "../activity/activity";
import { AuthUser, CurrentUser } from "../auth/auth";

@Schema({ collection: "tasks", timestamps: true })
export class Task {
  @Prop({ type: String, required: true, trim: true }) title: string;
  @Prop({ type: Date }) dueAt?: Date;
  @Prop({ type: Boolean, default: false, index: true }) done: boolean;
  @Prop({ type: Date }) doneAt?: Date;
  @Prop({ type: Types.ObjectId, ref: "Contact", index: true }) contactId?: Types.ObjectId;
}
export const TaskSchema = SchemaFactory.createForClass(Task);

const id = z.string().regex(objectIdPattern, "invalid id");
const taskInput = z.object({
  title: z.string().trim().min(1).max(200),
  dueAt: z.coerce.date().optional().nullable(),
  contactId: id.optional().nullable(),
  done: z.boolean().optional(),
});
type TaskInput = z.infer<typeof taskInput>;

@Injectable()
export class TasksService {
  constructor(
    @InjectModel(Task.name) private readonly tasks: Model<Task>,
    private readonly activity: ActivityService,
  ) {}

  /** Open tasks first (oldest due date on top), then the last 50 done. */
  async list(contactId?: string) {
    const scope = contactId ? { contactId: new Types.ObjectId(contactId) } : {};
    const [open, done] = await Promise.all([
      this.tasks.find({ ...scope, done: false }).sort({ dueAt: 1, createdAt: 1 }).populate("contactId", "name").lean(),
      this.tasks.find({ ...scope, done: true }).sort({ doneAt: -1 }).limit(50).populate("contactId", "name").lean(),
    ]);
    return { open, done };
  }

  create(input: TaskInput) {
    return this.tasks.create({
      title: input.title,
      dueAt: input.dueAt ?? undefined,
      contactId: input.contactId ? new Types.ObjectId(input.contactId) : undefined,
    });
  }

  async update(taskId: string, input: Partial<TaskInput>, actor?: AuthUser) {
    const $set: Record<string, unknown> = {};
    const $unset: Record<string, 1> = {};
    if (input.title !== undefined) $set.title = input.title;
    if (input.dueAt !== undefined) {
      if (input.dueAt) $set.dueAt = input.dueAt;
      else $unset.dueAt = 1;
    }
    if (input.done !== undefined) {
      $set.done = input.done;
      if (input.done) $set.doneAt = new Date();
      else $unset.doneAt = 1;
    }
    const task = await this.tasks.findByIdAndUpdate(taskId, { $set, $unset }, { new: true }).lean();
    if (!task) throw new NotFoundException("Task not found.");
    if (input.done === true && task.contactId) await this.activity.log(task.contactId, "task", task.title, actor);
    return task;
  }

  async remove(taskId: string) {
    await this.tasks.deleteOne({ _id: taskId });
    return { ok: true };
  }
}

@Controller("tasks")
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get() list(@Query(new ZodPipe(z.object({ contactId: id.optional() }))) q: { contactId?: string }) {
    return this.tasks.list(q.contactId);
  }
  @Post() create(@Body(new ZodPipe(taskInput)) body: TaskInput) {
    return this.tasks.create(body);
  }
  @Patch(":id") update(
    @CurrentUser() me: AuthUser,
    @Param("id", new ZodPipe(id)) taskId: string,
    @Body(new ZodPipe(taskInput.partial())) body: Partial<TaskInput>,
  ) {
    return this.tasks.update(taskId, body, me);
  }
  @Delete(":id") remove(@Param("id", new ZodPipe(id)) taskId: string) {
    return this.tasks.remove(taskId);
  }
}
