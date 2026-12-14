// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { describe, expect, it } from "vitest";
import { zonedToInstant } from "../common/timezone";
import { freeSlots } from "./slots";

const hours = { openDays: [1, 2, 3, 4, 5], opensAt: "08:00", closesAt: "12:00", slotMinutes: 60 };
const tz = "America/Sao_Paulo";

describe("free slots", () => {
  it("reads opening hours in the business time zone, not UTC", () => {
    // Monday 2026-08-03, 07:00 in São Paulo = 10:00 UTC.
    const now = new Date("2026-08-03T10:00:00Z");
    const slots = freeSlots(hours, [], tz, now, 1);
    expect(slots.map((s) => s.startsAt.toISOString())).toEqual([
      "2026-08-03T11:00:00.000Z", // 08:00 local
      "2026-08-03T12:00:00.000Z",
      "2026-08-03T13:00:00.000Z",
      "2026-08-03T14:00:00.000Z", // 11:00 local
    ]);
  });

  it("at 22:00 local the UTC day has already turned, but 'today' is still the local day", () => {
    // Friday 2026-08-07 22:00 in São Paulo = Saturday 01:00 UTC. Next open day is Monday.
    const now = new Date("2026-08-08T01:00:00Z");
    const slots = freeSlots(hours, [], tz, now, 4);
    expect(slots[0].startsAt.toISOString()).toBe("2026-08-10T11:00:00.000Z");
  });

  it("skips busy times and the past", () => {
    const now = zonedToInstant("2026-08-03", "09:30", tz);
    const busy = [{ startsAt: zonedToInstant("2026-08-03", "10:00", tz), endsAt: zonedToInstant("2026-08-03", "11:00", tz) }];
    const slots = freeSlots(hours, busy, tz, now, 1);
    expect(slots.map((s) => s.startsAt.toISOString())).toEqual(["2026-08-03T14:00:00.000Z"]); // only 11:00 local
  });
});
