// Check-ins looked up by where they were felt. Counts only, in the wheel's own order.
import type { CheckIn, EntryRecord } from '../../db/types';
import { BODY_AREAS, areaOf, signalOf, type BodyAreaId } from '../../data/bodyAreas';
import { EMOTIONS } from '../../data/emotions';

export type BodyPick = { area: BodyAreaId; /** One signal in it, or null for all of them. */ signal: string | null };

/** `id` is a full symptom id, for its name. */
export type SignalCount = { signal: string; id: string; count: number };

export function feltAt(entry: EntryRecord, { area, signal }: BodyPick): boolean {
  return areaOf(entry.symptomId) === area && (!signal || signalOf(entry.symptomId) === signal);
}

/** How many check-ins were felt in each area. */
export function areaMoments(checkIns: readonly CheckIn[]): { id: BodyAreaId; count: number }[] {
  return BODY_AREAS.map(({ id }) => ({
    id,
    count: checkIns.filter((c) => c.entries.some((e) => areaOf(e.symptomId) === id)).length,
  })).filter((a) => a.count > 0);
}

/** The signals of one area that were named. */
export function signalMoments(checkIns: readonly CheckIn[], area: BodyAreaId): SignalCount[] {
  const found = new Map<string, SignalCount>();
  for (const c of checkIns) {
    const own = new Map(c.entries.filter((e) => areaOf(e.symptomId) === area).map((e) => [signalOf(e.symptomId), e]));
    own.forEach((e, signal) => {
      const was = found.get(signal);
      if (was) was.count += 1;
      else found.set(signal, { signal, id: e.symptomId, count: 1 });
    });
  }
  const order: readonly string[] = BODY_AREAS.find((a) => a.id === area)!.signals;
  return [...found.values()].sort((a, b) => order.indexOf(a.signal) - order.indexOf(b.signal));
}

/** The feelings named with what was picked. */
export function feelingsFelt(checkIns: readonly CheckIn[], pick: BodyPick): { id: string; coreId: string; count: number }[] {
  return EMOTIONS.flatMap((core) => core.children.map((n) => ({ id: n.id, coreId: core.id })))
    .map((n) => ({
      ...n,
      count: checkIns.filter((c) => c.entries.some((e) => e.nuanceId === n.id && feltAt(e, pick))).length,
    }))
    .filter((n) => n.count > 0);
}
