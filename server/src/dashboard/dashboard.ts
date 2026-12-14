// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { Controller, Get } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Appointment } from "../agenda/agenda";
import { config } from "../common/config";
import { addDays, localDateKey, zonedToInstant } from "../common/timezone";
import { Contact, Stage } from "../crm/crm.schemas";
import { Task } from "../tasks/tasks";

/** The numbers of the day for the home screen. "Today" and "this month" are the business's, not UTC. */
@Controller("dashboard")
export class DashboardController {
  constructor(
    @InjectModel(Contact.name) private readonly contacts: Model<Contact>,
    @InjectModel(Stage.name) private readonly stages: Model<Stage>,
    @InjectModel(Task.name) private readonly tasks: Model<Task>,
    @InjectModel(Appointment.name) private readonly appointments: Model<Appointment>,
  ) {}

  @Get()
  async summary() {
    const tz = config.timeZone;
    const now = new Date();
    const today = localDateKey(now, tz);
    const dayStart = zonedToInstant(today, "00:00", tz);
    const dayEnd = zonedToInstant(addDays(today, 1), "00:00", tz);
    const monthStart = zonedToInstant(`${today.slice(0, 8)}01`, "00:00", tz);
    const db = this.contacts.db;

    const stages = await this.stages.find().sort({ order: 1 }).lean();
    const perStage = await this.contacts.aggregate<{ _id: unknown; count: number; value: number }>([
      { $group: { _id: "$stageId", count: { $sum: 1 }, value: { $sum: { $ifNull: ["$value", 0] } } } },
    ]);
    const wonIds = stages.filter((s) => s.kind === "won").map((s) => s._id);
    const lostIds = stages.filter((s) => s.kind === "lost").map((s) => s._id);
    const closedThisMonth = async (ids: unknown[]) =>
      this.contacts.aggregate<{ count: number; value: number }>([
        { $match: { stageId: { $in: ids }, stageEnteredAt: { $gte: monthStart } } },
        { $group: { _id: null, count: { $sum: 1 }, value: { $sum: { $ifNull: ["$value", 0] } } } },
      ]);

    const [newToday, totalContacts, openTasks, lateTasks, todayAppointments, unread, won, lost] = await Promise.all([
      this.contacts.countDocuments({ createdAt: { $gte: dayStart, $lt: dayEnd } }),
      this.contacts.countDocuments(),
      this.tasks.countDocuments({ done: false }),
      this.tasks.countDocuments({ done: false, dueAt: { $lt: now } }),
      this.appointments
        .find({ startsAt: { $gte: dayStart, $lt: dayEnd }, status: { $ne: "cancelled" } })
        .sort({ startsAt: 1 })
        .populate("contactId", "name")
        .lean(),
      db.collection("conversations").countDocuments({ unread: { $gt: 0 } }),
      closedThisMonth(wonIds),
      closedThisMonth(lostIds),
    ]);

    return {
      newToday,
      totalContacts,
      openTasks,
      lateTasks,
      unreadConversations: unread,
      todayAppointments,
      wonThisMonth: { count: won[0]?.count ?? 0, value: won[0]?.value ?? 0 },
      lostThisMonth: lost[0]?.count ?? 0,
      pipeline: stages.map((s) => {
        const row = perStage.find((p) => String(p._id) === String(s._id));
        return { _id: s._id, name: s.name, color: s.color, kind: s.kind, count: row?.count ?? 0, value: row?.value ?? 0 };
      }),
    };
  }
}
