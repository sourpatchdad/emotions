import { MAX_FEELINGS, MAX_SENSATIONS, feelingEntry, sensationEntry, type Direction, type EntryRecord } from '../../domain/checkIn';
import { familyOf, findFamily, sensationKey } from '../../domain/vocabulary';

/**
 * What is picked so far. A feeling and a sensation are picked apart from each other: neither adds,
 * changes or removes the other.
 */
export type Picks = {
  /** Feeling ids, or a family id where the broad word is enough. */
  feelings: string[];
  sensations: string[];
  /** The family opened up on the wheel. */
  open: string | null;
  /** What came first. */
  direction: Direction;
};

export const NO_PICKS: Picks = { feelings: [], sensations: [], open: null, direction: 'inside-out' };

const nothing = (p: Picks) => p.feelings.length === 0 && p.sensations.length === 0;

export const openFamily = (p: Picks, id: string): Picks => ({ ...p, open: p.open === id ? null : id });
export const closeFamily = (p: Picks): Picks => ({ ...p, open: null });

/** Picks a feeling, or lets go of it. Null when there is no room for another. */
export function toggleFeeling(p: Picks, id: string): Picks | null {
  if (p.feelings.includes(id)) return { ...p, feelings: p.feelings.filter((f) => f !== id), open: null };
  // A closer word takes the place of the broad one it belongs to.
  const broad = familyOf(id)?.id;
  const kept = p.feelings.filter((f) => f !== broad);
  if (kept.length >= MAX_FEELINGS) return null;
  return { ...p, feelings: [...kept, id], open: null, direction: nothing(p) ? 'inside-out' : p.direction };
}

/** Picks a sensation, or lets go of it. Null when there is no room for another. */
export function toggleSensation(p: Picks, id: string): Picks | null {
  if (p.sensations.includes(id)) return { ...p, sensations: p.sensations.filter((s) => s !== id) };
  if (p.sensations.length >= MAX_SENSATIONS) return null;
  return { ...p, sensations: [...p.sensations, id], direction: nothing(p) && !p.open ? 'outside-in' : p.direction };
}

/** The opened family counts as the broad feeling until a closer word is picked from it. */
export function waiting(p: Picks): string | null {
  if (!p.open || p.feelings.length >= MAX_FEELINGS) return null;
  return p.feelings.some((f) => familyOf(f)?.id === p.open) ? null : p.open;
}

/** Keeps the broad word and closes its family. */
export function keepBroad(p: Picks): Picks {
  const broad = waiting(p);
  return { ...p, open: null, feelings: broad ? [...p.feelings, broad] : p.feelings };
}

export const entriesFrom = (p: Picks): EntryRecord[] => [
  ...keepBroad(p).feelings.map(feelingEntry),
  ...p.sensations.map(sensationEntry),
];

/** The picks behind entries, to go on choosing from them. */
export function picksFrom(feelings: readonly string[], sensations: readonly string[]): Picks {
  return { ...NO_PICKS, feelings: [...feelings], sensations: [...sensations] };
}

export const isBroad = (id: string): boolean => findFamily(id) !== undefined;
export const sameSensation = (a: string, b: string): boolean => sensationKey(a) === sensationKey(b);
