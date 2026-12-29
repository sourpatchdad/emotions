// What goes into a share: the check-ins of some days, narrowed to some feelings.
import { signalOf } from '../data/bodyAreas';
import type { CheckIn } from '../db/types';
import { dayKeyOfIso } from '../components/history/dates';

/** The check-ins from `from` to `to`, both days included. */
export function between(checkIns: readonly CheckIn[], from: string, to: string): CheckIn[] {
  return checkIns.filter((c) => {
    const day = dayKeyOfIso(c.createdAt);
    return day >= from && day <= to;
  });
}

/**
 * Narrows check-ins to the starred ones, to some core emotions, or both. A feeling that was not
 * chosen is left out of the check-ins that remain, so nothing is shared by surprise.
 */
export function narrow(checkIns: readonly CheckIn[], cores: readonly string[], starredOnly: boolean): CheckIn[] {
  return checkIns
    .filter((c) => !starredOnly || c.starred)
    .map((c) => (cores.length === 0 ? c : { ...c, entries: c.entries.filter((e) => cores.includes(e.coreId)) }))
    .filter((c) => c.entries.length > 0);
}

export type Tally = { id: string; count: number };
const MOST = 6;

function tally(ids: readonly { key: string; id: string }[]): Tally[] {
  const found = new Map<string, Tally>();
  for (const { key, id } of ids) {
    const was = found.get(key);
    if (was) was.count += 1;
    else found.set(key, { id, count: 1 });
  }
  return [...found.values()].sort((a, b) => b.count - a.count).slice(0, MOST);
}

/** The feelings and body signals named most, for the top of a summary. */
export function tallies(checkIns: readonly CheckIn[]): { feelings: Tally[]; signals: Tally[] } {
  const entries = checkIns.flatMap((c) => c.entries);
  return {
    feelings: tally(entries.map((e) => ({ key: e.nuanceId, id: e.nuanceId }))),
    signals: tally(entries.map((e) => ({ key: signalOf(e.symptomId), id: e.symptomId }))),
  };
}
