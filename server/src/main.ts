// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import "reflect-metadata";
import { randomBytes } from "node:crypto";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { assertProductionConfig, config } from "./common/config";
import { seed } from "./seed";

async function bootstrap() {
  const logger = new Logger("Bootstrap");
  assertProductionConfig();

  let mongoUri = config.mongoUri;
  let jwtSecret = config.jwtSecret;
  let adminPassword = config.adminPassword;
  const demo = !mongoUri;
  config.demoMode = demo;
  if (demo) {
    // Demo mode: no database configured. Data lives in memory and is lost when the server stops.
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const mongod = await MongoMemoryServer.create();
    mongoUri = mongod.getUri("crm");
    jwtSecret = jwtSecret || randomBytes(32).toString("hex");
    adminPassword = adminPassword || "demo1234";
    logger.warn(`DEMO MODE (in-memory database). Sign in with ${config.adminEmail} / ${adminPassword}`);
  }

  const app = await NestFactory.create(AppModule.register(mongoUri, jwtSecret));
  app.setGlobalPrefix("api");
  // Behind Caddy and nginx (private network): the client IP is the first public address they saw,
  // never a value the browser made up. Used by the login attempt limit.
  app.getHttpAdapter().getInstance().set("trust proxy", "loopback, linklocal, uniquelocal");
  app.enableShutdownHooks();
  await seed(app, { email: config.adminEmail, password: adminPassword, demo, lang: process.env.DEFAULT_LANGUAGE ?? "pt" });
  await app.listen(config.port);
  logger.log(`Server listening on port ${config.port}`);
}

void bootstrap();
