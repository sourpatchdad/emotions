// The log behind the Moments screen: check-ins looked up by feeling. Counts only, never a score.
import type { CheckIn } from '../../db/types';
import { EMOTIONS } from '../../data/emotions';
import { dayKeyOfIso } from '../history/dates';

export type MomentFilter = {
  /** A core emotion id, or null for all of them. */
  coreId: string | null;
  /** One of its nuanced feelings, or null for all of them. */
  nuanceId: string | null;
  /** Only check-ins with something written under What happened. */
  notesOnly: boolean;
};

/** The check-ins of one month, newest first. `key` is "YYYY-MM". */
export type MomentMonth = { key: string; data: CheckIn[] };

export function hasNote(checkIn: CheckIn): boolean {
  return !!checkIn.what?.trim();
}

/** The check-ins that match, in the order given. One that names a feeling twice is one moment. */
export function momentsOf(checkIns: readonly CheckIn[], { coreId, nuanceId, notesOnly }: MomentFilter): CheckIn[] {
  return checkIns.filter(
    (c) =>
      (!notesOnly || hasNote(c)) &&
      (!coreId || c.entries.some((e) => e.coreId === coreId && (!nuanceId || e.nuanceId === nuanceId))),
  );
}

/** Splits check-ins, newest first, into local months. */
export function byMonth(checkIns: readonly CheckIn[]): MomentMonth[] {
  const months: MomentMonth[] = [];
  for (const c of checkIns) {
    const key = dayKeyOfIso(c.createdAt).slice(0, 7);
    const last = months[months.length - 1];
    if (last?.key === key) last.data.push(c);
    else months.push({ key, data: [c] });
  }
  return months;
}

/** How many check-ins name each core emotion. */
export function coreMoments(checkIns: readonly CheckIn[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of checkIns) {
    for (const id of new Set(c.entries.map((e) => e.coreId))) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** The nuanced feelings of `coreId` that were named, in the wheel's order, never ranked. */
export function nuanceMoments(checkIns: readonly CheckIn[], coreId: string): { id: string; count: number }[] {
  const nuances = EMOTIONS.find((e) => e.id === coreId)?.children ?? [];
  return nuances
    .map((n) => ({ id: n.id, count: checkIns.filter((c) => c.entries.some((e) => e.nuanceId === n.id)).length }))
    .filter((n) => n.count > 0);
}
