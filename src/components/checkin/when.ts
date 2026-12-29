// When a check-in happened, for logging one after the fact. A day and a time of day, both
// local; null means now. Nothing here can land in the future.
import { dayKey, keyToDate, shiftDays } from '../history/dates';

/** Minutes after local midnight on a local day. */
export type When = { day: string; minutes: number };

/** Times move in half hours. Closer than that is more than memory holds. */
export const STEP = 30;
const LAST = 24 * 60 - STEP;

export const PARTS = { morning: 9 * 60, afternoon: 14 * 60, evening: 20 * 60 } as const;
export type Part = keyof typeof PARTS;

function minutesOf(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/** The latest half hour a check-in can have on `day`, given the time now. */
export function latestMinutes(day: string, now: Date): number {
  return day < dayKey(now) ? LAST : Math.floor(minutesOf(now) / STEP) * STEP;
}

/** Brings a choice back to now or earlier. */
export function clampWhen(when: When, now: Date): When {
  const today = dayKey(now);
  const day = when.day > today ? today : when.day;
  return { day, minutes: Math.max(0, Math.min(when.minutes, latestMinutes(day, now))) };
}

/** Where the choice starts: the last half hour today, or midday on a past day. */
export function startWhen(day: string | null, now: Date): When {
  const today = dayKey(now);
  return clampWhen({ day: day ?? today, minutes: day && day < today ? 12 * 60 : LAST }, now);
}

export function moveDay(when: When, delta: number, now: Date): When {
  return clampWhen({ ...when, day: shiftDays(when.day, delta) }, now);
}

export function moveTime(when: When, delta: number, now: Date): When {
  return clampWhen({ ...when, minutes: when.minutes + delta * STEP }, now);
}

export function toDate(when: When): Date {
  const d = keyToDate(when.day);
  // Hours on the clock, not minutes since midnight: a day with a clock change is not 24 hours.
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(when.minutes / 60), when.minutes % 60);
}
