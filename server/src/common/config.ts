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

/** Values copied from `.env.example`, or too short to be safe. */
export function isWeakSecret(value: string, min: number): boolean {
  return value.length < min || /change-?me|another-long-random|example|password|123456/i.test(value);
}

/**
 * Production refuses to start with missing, short or example secrets: a guessable JWT_SECRET lets
 * anyone sign in as admin, and a guessable WAHA key lets anyone take over the WhatsApp number.
 */
export function assertProductionConfig(): void {
  if (!config.mongoUri) return; // demo mode: secrets are generated per run
  const rules: [string, string, number][] = [
    ["JWT_SECRET", config.jwtSecret, 32],
    ["ADMIN_PASSWORD", config.adminPassword, 10],
  ];
  if (config.wahaUrl) {
    rules.push(["WAHA_API_KEY", config.wahaApiKey, 16], ["WEBHOOK_SECRET", config.webhookSecret, 16]);
  }
  const bad = rules.filter(([, value, min]) => isWeakSecret(value, min)).map(([name, , min]) => `${name} (min. ${min})`);
  if (bad.length) {
    throw new Error(`Weak or missing secrets: ${bad.join(", ")}. Generate one with: openssl rand -hex 32`);
  }
}
