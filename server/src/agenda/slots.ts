// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { addDays, localDateKey, wallClock, zonedToInstant } from "../common/timezone";

export interface OpeningHours {
  openDays: number[];
  opensAt: string;
  closesAt: string;
  slotMinutes: number;
}

/**
 * Free slots in the next `days` days, in the business time zone: opening
 * hours split into `slotMinutes` pieces, minus the busy intervals and minus
 * what has already passed.
 */
export function freeSlots(
  hours: OpeningHours,
  busy: { startsAt: Date; endsAt: Date }[],
  timeZone: string,
  now: Date,
  days = 7,
): { startsAt: Date; endsAt: Date }[] {
  const out: { startsAt: Date; endsAt: Date }[] = [];
  const today = localDateKey(now, timeZone);
  const step = hours.slotMinutes * 60_000;
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    const weekday = wallClock(zonedToInstant(day, "12:00", timeZone), timeZone).weekday;
    if (!hours.openDays.includes(weekday)) continue;
    const open = zonedToInstant(day, hours.opensAt, timeZone).getTime();
    const close = zonedToInstant(day, hours.closesAt, timeZone).getTime();
    for (let t = open; t + step <= close; t += step) {
      if (t < now.getTime()) continue;
      const end = t + step;
      const taken = busy.some((b) => b.startsAt.getTime() < end && b.endsAt.getTime() > t);
      if (!taken) out.push({ startsAt: new Date(t), endsAt: new Date(end) });
    }
  }
  return out;
}
