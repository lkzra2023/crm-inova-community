// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { getLang } from "./i18n";

export interface SessionUser {
  sub: string;
  name: string;
  email: string;
  role: string;
}

const TOKEN = "crm-inova-community:session";
type Session = { token: string; user: SessionUser } | null;
let session: Session = JSON.parse(localStorage.getItem(TOKEN) ?? "null");
const listeners = new Set<() => void>();

export function setSession(next: Session) {
  session = next;
  if (next) localStorage.setItem(TOKEN, JSON.stringify(next));
  else localStorage.removeItem(TOKEN);
  listeners.forEach((l) => l());
}

export function useSession(): Session {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => session,
  );
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Calls the server API. A 401 ends the session (back to the login screen). */
export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && session) setSession(null);
    throw new ApiError(data?.message ?? res.statusText, res.status);
  }
  return data as T;
}

/** Loads `path` and exposes `reload()`. `path = null` skips the request. */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    api<T>("GET", path)
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [path, tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { data, error, reload, setData };
}

// ---------- Dates (always in the business time zone) ----------

let timeZone = "America/Sao_Paulo";
export function setTimeZone(tz: string) {
  timeZone = tz;
}
export function getTimeZone() {
  return timeZone;
}

const locale = () => (getLang() === "pt" ? "pt-BR" : "en-US");

let currency = "BRL";
export function setCurrency(code: string) {
  currency = code;
}
/** Deal value in the business currency; whole amounts without cents. */
export function fmtMoney(value?: number | null): string {
  if (value == null) return "";
  return new Intl.NumberFormat(locale(), { style: "currency", currency, maximumFractionDigits: value % 1 ? 2 : 0 }).format(value);
}

/** Whole days between an instant and now. */
export function daysSince(iso?: string | null): number {
  if (!iso) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
}

export function fmtDateTime(iso?: string | Date | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(locale(), { timeZone, dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}
export function fmtDate(iso?: string | Date | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(locale(), { timeZone, dateStyle: "short" }).format(new Date(iso));
}
export function fmtTime(iso: string | Date): string {
  return new Intl.DateTimeFormat(locale(), { timeZone, timeStyle: "short" }).format(new Date(iso));
}
export function fmtDay(iso: string | Date): string {
  return new Intl.DateTimeFormat(locale(), { timeZone, weekday: "long", day: "2-digit", month: "2-digit" }).format(new Date(iso));
}

/** "YYYY-MM-DD" of an instant in the business time zone (to group by day). */
export function dayKey(iso: string | Date): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  return p;
}

/** "YYYY-MM-DDTHH:mm" in the business time zone → absolute instant (for <input type="datetime-local">). */
export function localInputToIso(value: string): string {
  const [ymd, hm] = value.split("T");
  const [y, m, d] = ymd.split("-").map(Number);
  const [hh, mm] = hm.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const offset = (at: number) => {
    const p = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(new Date(at));
    const g = (t: string) => Number(p.find((x) => x.type === t)?.value);
    return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute")) - Math.floor(at / 60000) * 60000;
  };
  let at = guess - offset(guess);
  at = guess - offset(at);
  return new Date(at).toISOString();
}

/** Absolute instant → "YYYY-MM-DDTHH:mm" in the business time zone. */
export function isoToLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}
