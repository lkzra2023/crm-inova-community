// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { Controller, Get, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { MongooseModule } from "@nestjs/mongoose";
import { config } from "./common/config";
import { Activity, ActivitySchema, ActivityService } from "./activity/activity";
import { DashboardController } from "./dashboard/dashboard";
import { QuickRepliesController, QuickReply, QuickReplySchema } from "./quick-replies/quick-replies";
import { AgendaController, AgendaService, Appointment, AppointmentSchema } from "./agenda/agenda";
import { AuthController, AuthGuard, Public, User, UserSchema } from "./auth/auth";
import { CrmController, CrmService } from "./crm/crm";
import { Contact, ContactSchema, Stage, StageSchema } from "./crm/crm.schemas";
import { Settings, SettingsController, SettingsSchema, SettingsService } from "./settings/settings";
import { Task, TasksController, TaskSchema, TasksService } from "./tasks/tasks";
import {
  Conversation,
  ConversationSchema,
  Message,
  MessageSchema,
  WahaClient,
  WhatsappController,
  WhatsappService,
} from "./whatsapp/whatsapp";

@Controller("health")
class HealthController {
  @Public()
  @Get()
  health() {
    return { ok: true, demo: config.demoMode };
  }
}

/** The whole app is one module: it is small on purpose. */
@Module({})
export class AppModule {
  static register(mongoUri: string, jwtSecret: string) {
    return {
      module: AppModule,
      imports: [
        MongooseModule.forRoot(mongoUri),
        MongooseModule.forFeature([
          { name: User.name, schema: UserSchema },
          { name: Stage.name, schema: StageSchema },
          { name: Contact.name, schema: ContactSchema },
          { name: Appointment.name, schema: AppointmentSchema },
          { name: Task.name, schema: TaskSchema },
          { name: Settings.name, schema: SettingsSchema },
          { name: Conversation.name, schema: ConversationSchema },
          { name: Message.name, schema: MessageSchema },
          { name: Activity.name, schema: ActivitySchema },
          { name: QuickReply.name, schema: QuickReplySchema },
        ]),
        JwtModule.register({ global: true, secret: jwtSecret, signOptions: { expiresIn: "7d" } }),
      ],
      controllers: [
        HealthController,
        AuthController,
        CrmController,
        AgendaController,
        TasksController,
        SettingsController,
        WhatsappController,
        QuickRepliesController,
        DashboardController,
      ],
      providers: [
        { provide: APP_GUARD, useClass: AuthGuard },
        ActivityService,
        CrmService,
        AgendaService,
        TasksService,
        SettingsService,
        WahaClient,
        WhatsappService,
      ],
    };
  }
}
