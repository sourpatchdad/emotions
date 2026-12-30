import { feelingsOf, type CheckIn } from '../../domain/checkIn';
import { dayKeyOfIso } from '../../domain/dates';
import { FAMILIES, familyOf } from '../../domain/vocabulary';
import type { Band } from '../../ui/art/bands';
import { familyColor } from './wheelColors';

export type DayFelt = { count: number; bands: Band[] };

/** The families named in some check-ins, in the wheel's order, each with how often. It never reads as a ranking. */
export function bandsOf(checkIns: readonly CheckIn[]): Band[] {
  const times = new Map<string, number>();
  for (const id of checkIns.flatMap(feelingsOf)) {
    const family = familyOf(id)?.id;
    if (family) times.set(family, (times.get(family) ?? 0) + 1);
  }
  return FAMILIES.flatMap((f) => {
    const share = times.get(f.id);
    const color = familyColor(f.id);
    return share && color ? [{ color, share }] : [];
  });
}

export function feltByDay(checkIns: readonly CheckIn[]): Map<string, DayFelt> {
  const days = new Map<string, CheckIn[]>();
  for (const c of checkIns) {
    const key = dayKeyOfIso(c.createdAt);
    days.set(key, [...(days.get(key) ?? []), c]);
  }
  return new Map([...days].map(([key, all]) => [key, { count: all.length, bands: bandsOf(all) }]));
}
