// Which check-ins a share starts from, and how the person narrows them.
import { feelingsOf, withoutFeeling, type CheckIn } from '../../domain/checkIn';
import { keyToDate, dayKey, weekRange } from '../../domain/dates';
import { applyFilter, matches } from '../../domain/filter';
import { familyOf, type Language } from '../../domain/vocabulary';

export const PERIODS = ['week', 'month', 'sinceLast', 'all', 'dates'] as const;
export type Period = (typeof PERIODS)[number];
type Days = { from?: string; to?: string };

type Known = { today: string; weekStart: 0 | 1; lastShared: string | null; chosen: Days };

/** The days a period covers, both ends included. */
export function daysOf(period: Period, { today, weekStart, lastShared, chosen }: Known): Days {
  if (period === 'week') return { from: dayKey(weekRange(keyToDate(today), weekStart).start) };
  if (period === 'month') return { from: `${today.slice(0, 7)}-01` };
  if (period === 'sinceLast') return { from: lastShared ?? undefined };
  return period === 'dates' ? chosen : {};
}

export type Narrowing = Days & { starred: boolean; families: readonly string[] };

/**
 * The check-ins of some days, only starred ones or only those with some feelings. A feeling that
 * was not chosen is taken out of the check-ins that remain, so nothing goes by surprise.
 */
export function narrow(all: readonly CheckIn[], { families, ...days }: Narrowing, lang: Language): CheckIn[] {
  const found = applyFilter(all, days, lang);
  if (families.length === 0) return found;
  return found
    .filter((c) => families.some((feeling) => matches(c, { feeling }, lang)))
    .map((c) => {
      const others = feelingsOf(c).filter((id) => !families.includes(familyOf(id)?.id ?? ''));
      return others.length === 0 ? c : { ...c, entries: others.reduce(withoutFeeling, c.entries) };
    });
}

/** Every feeling recorded and in how many check-ins, most first. */
export function tallyFeelings(checkIns: readonly CheckIn[]): { id: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const id of checkIns.flatMap(feelingsOf)) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
}
