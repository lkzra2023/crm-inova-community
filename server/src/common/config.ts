// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
/** Runtime configuration, read once from environment variables. See `.env.example`. */
export const config = {
  port: Number(process.env.PORT ?? 3000),
  /** Empty = start an in-memory MongoDB with demo data (great for trying it out, data is lost on exit). */
  mongoUri: process.env.MONGO_URI ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "",
  adminEmail: process.env.ADMIN_EMAIL ?? "admin@example.com",
  adminPassword: process.env.ADMIN_PASSWORD ?? "",
  /** IANA time zone of the business. Every date shown or used for the agenda is read in this zone. */
  timeZone: process.env.APP_TIMEZONE ?? "America/Sao_Paulo",
  wahaUrl: (process.env.WAHA_URL ?? "").replace(/\/$/, ""),
  wahaApiKey: process.env.WAHA_API_KEY ?? "",
  wahaSession: process.env.WAHA_SESSION ?? "default",
  /** Shared secret WAHA sends back on the webhook URL (`?token=`). */
  webhookSecret: process.env.WEBHOOK_SECRET ?? "",
  /** Public URL WAHA uses to reach this server's webhook. */
  /** True when running without a database (set at startup). */
  demoMode: false,
  publicServerUrl: (process.env.PUBLIC_SERVER_URL ?? "http://server:3000").replace(/\/$/, ""),
};

export function assertProductionConfig(): void {
  if (!config.mongoUri) return; // demo mode: secrets are generated per run
  const missing = (["jwtSecret", "adminPassword"] as const).filter((k) => !config[k]);
  if (missing.length) {
    throw new Error(`Missing required environment variables for production mode: ${missing.join(", ")}`);
  }
}
