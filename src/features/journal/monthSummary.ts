// Month view helpers for the History screen. Counts only: nothing here scores,
// ranks as better or worse, or compares one period with another.
import type { CheckIn } from '../../storage/types';
import { EMOTIONS } from '../../domain/vocabulary/emotions';
import type { MonthRef } from './dates';

export type DayGroup = { key: string; checkIns: CheckIn[] };

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * The days of `month` that hold check-ins, newest day first. `byDay` maps local day keys
 * ("YYYY-MM-DD") to that day's check-ins, already newest first.
 */
export function monthGroups(byDay: ReadonlyMap<string, CheckIn[]>, month: MonthRef): DayGroup[] {
  const prefix = `${month.year}-${pad(month.month + 1)}-`;
  const groups: DayGroup[] = [];
  byDay.forEach((checkIns, key) => {
    if (key.startsWith(prefix)) groups.push({ key, checkIns });
  });
  // Day keys are zero padded, so text order is date order.
  return groups.sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
}

export type NamedCount = { nuanceId: string; count: number };

/**
 * The nuanced feelings named most often across `checkIns`, as plain counts. Ties keep the
 * order in which the feelings first appear in the list (newest first), so the line is stable.
 */
export function mostNamed(checkIns: readonly CheckIn[], limit = 3): NamedCount[] {
  const counts = new Map<string, number>();
  for (const c of checkIns) {
    for (const e of c.entries) counts.set(e.nuanceId, (counts.get(e.nuanceId) ?? 0) + 1);
  }
  const order = [...counts.keys()];
  return order
    .map((nuanceId, i) => ({ nuanceId, count: counts.get(nuanceId)!, i }))
    .sort((a, b) => b.count - a.count || a.i - b.i)
    .slice(0, limit)
    .map(({ nuanceId, count }) => ({ nuanceId, count }));
}

export type CoreCount = {
  coreId: string;
  /** Times the emotion was named; one check-in can name it more than once. */
  count: number;
  /** Check-ins that named it at least once. */
  checkIns: number;
};

/**
 * How often each core emotion was named across `checkIns`, in the wheel's own order. The
 * order never follows the counts, so a feeling keeps its place from day to day and month to
 * month and nothing reads as a ranking.
 */
export function coreCounts(checkIns: readonly CheckIn[]): CoreCount[] {
  const counts = new Map<string, CoreCount>();
  for (const c of checkIns) {
    const seen = new Set<string>();
    for (const { coreId } of c.entries) {
      const was = counts.get(coreId) ?? { coreId, count: 0, checkIns: 0 };
      counts.set(coreId, { coreId, count: was.count + 1, checkIns: was.checkIns + (seen.has(coreId) ? 0 : 1) });
      seen.add(coreId);
    }
  }
  return EMOTIONS.flatMap((e) => counts.get(e.id) ?? []);
}
