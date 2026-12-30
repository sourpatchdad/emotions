// When a check-in happened, for logging one after the fact. A day and a time of day, both
// local; null means now. Nothing here can land in the future.
import type { CheckIn } from './checkIn';
import { dayKey, keyToDate } from './dates';

/** Minutes after local midnight on a local day. `allDay` sets the time aside but remembers it. */
export type When = { day: string; minutes: number; allDay?: boolean };

const LAST = 24 * 60 - 1;

/** A time that was kept as JSON, or null when it is not one. */
export function readWhen(value: unknown): When | null {
  const v = value as Partial<When> | null | undefined;
  if (typeof v?.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.day)) return null;
  if (typeof v.minutes !== 'number' || !(v.minutes >= 0 && v.minutes <= LAST)) return null;
  return { day: v.day, minutes: v.minutes, ...(v.allDay ? { allDay: true } : {}) };
}

/** The time a rough part of the day stands for. */
export const PARTS = { morning: 9 * 60, afternoon: 14 * 60, evening: 20 * 60 } as const;
export type Part = keyof typeof PARTS;

const STARTS: Record<Part, number> = { morning: 0, afternoon: 12 * 60, evening: 17 * 60 };

export function partOf(minutes: number): Part {
  return minutes < STARTS.afternoon ? 'morning' : minutes < STARTS.evening ? 'afternoon' : 'evening';
}

export function minutesOf(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/** The latest minute a check-in can have on `day`, given the time now. */
export function latestMinutes(day: string, now: Date): number {
  return day < dayKey(now) ? LAST : minutesOf(now);
}

/** Clocks that jump ahead skip an hour, and a time inside it would land after the jump. */
function exists(when: When): boolean {
  const d = clockDate(when);
  return d.getHours() * 60 + d.getMinutes() === when.minutes;
}

/** The nearest time the clock really showed that day, looking first the way it was moving. */
function settle(when: When, direction: 1 | -1, latest: number): When {
  for (const step of [direction, -direction]) {
    for (let minutes = when.minutes; minutes >= 0 && minutes <= latest; minutes += step) {
      if (exists({ ...when, minutes })) return { ...when, minutes };
    }
  }
  return when;
}

/** Brings a choice back to now or earlier. */
export function clampWhen(when: When, now: Date, direction: 1 | -1 = -1): When {
  const today = dayKey(now);
  const day = when.day > today ? today : when.day;
  const latest = latestMinutes(day, now);
  return settle({ ...when, day, minutes: Math.max(0, Math.min(when.minutes, latest)) }, direction, latest);
}

/** Where the choice starts: this minute today, or midday on a past day. */
export function startWhen(day: string | null, now: Date): When {
  const today = dayKey(now);
  return clampWhen({ day: day ?? today, minutes: day && day < today ? 12 * 60 : LAST }, now);
}

/** The day and time of a saved check-in, to change them. */
export function whenOf(c: Pick<CheckIn, 'createdAt' | 'allDay'>): When {
  const d = new Date(c.createdAt);
  return { day: dayKey(d), minutes: minutesOf(d), ...(c.allDay ? { allDay: true } : {}) };
}

/** The moment to store. A whole day is stored at midday, so it keeps its date in nearby time zones. */
export function toDate(when: When): Date {
  return clockDate(when.allDay ? { day: when.day, minutes: 12 * 60 } : when);
}

function clockDate(when: When): Date {
  const d = keyToDate(when.day);
  // Hours on the clock, not minutes since midnight: a day with a clock change is not 24 hours.
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(when.minutes / 60), when.minutes % 60);
}
