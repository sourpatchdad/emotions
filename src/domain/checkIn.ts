import { familyOf, sensationKey } from './vocabulary';

/**
 * One thing a person noted: a feeling, a broad feeling, or something in the body. Ids come from
 * `src/domain/vocabulary`. Check-ins from earlier versions carry all three on one entry, because
 * the wheel used to ask for a feeling and a body signal together. They are kept as they were.
 */
export type EntryRecord = {
  /** The family, such as "joy". */
  coreId: string | null;
  /** The feeling, such as "joy.excited". Null when the person kept to the broad word. */
  nuanceId: string | null;
  /** The sensation, such as "body.racing-heart" or, in older check-ins, "joy.excited.racing-heart". */
  symptomId: string | null;
};

/** Whether the person began from a feeling or from the body. */
export type Direction = 'inside-out' | 'outside-in';

/** A saved check-in. It lives only on this device. */
export type CheckIn = {
  id: string;
  /** ISO 8601 timestamp in UTC. */
  createdAt: string;
  /** True when it is about the whole day. `createdAt` is then midday, which only places it on its day. */
  allDay?: boolean;
  /** Marked by the person to come back to or talk about. */
  starred?: boolean;
  direction: Direction;
  entries: EntryRecord[];
  who: string | null;
  /** The note. */
  what: string | null;
  where: string | null;
};

export type NewCheckIn = Omit<CheckIn, 'id' | 'createdAt'> & { createdAt?: string };

/** What to change on a saved check-in. Anything left out stays as it is; null clears it. */
export type CheckInUpdate = Partial<Pick<CheckIn, 'who' | 'what' | 'where' | 'starred' | 'entries'>> & {
  when?: { createdAt: string; allDay: boolean };
};

export const MAX_FEELINGS = 5;
export const MAX_SENSATIONS = 6;
export const MAX_NOTE = 2000;

export class CheckInValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CheckInValidationError';
  }
}

/** The id that names a feeling entry: the precise word, or the broad one. */
export const feelingId = (e: EntryRecord): string | null => e.nuanceId ?? e.coreId;

/** An entry for a feeling or, given a family id, for the broad word. */
export function feelingEntry(id: string): EntryRecord {
  const family = familyOf(id);
  return { coreId: family?.id ?? id.split('.')[0], nuanceId: family?.id === id ? null : id, symptomId: null };
}

export const sensationEntry = (id: string): EntryRecord => ({ coreId: null, nuanceId: null, symptomId: id });

const unique = (ids: (string | null)[]): string[] => [...new Set(ids.filter((id): id is string => id != null))];

/** Every feeling in a check-in, once each, in the order they were picked. */
export const feelingsOf = (c: Pick<CheckIn, 'entries'>): string[] => unique(c.entries.map(feelingId));

/** Every sensation in a check-in as it was saved, once each. */
export function sensationsOf(c: Pick<CheckIn, 'entries'>): string[] {
  const seen = new Set<string>();
  return unique(c.entries.map((e) => e.symptomId)).filter((id) => {
    const key = sensationKey(id);
    return !seen.has(key) && seen.add(key);
  });
}

/** Takes one feeling out and leaves what was noticed in the body. */
export function withoutFeeling(entries: readonly EntryRecord[], id: string): EntryRecord[] {
  return entries.flatMap((e) => {
    if (feelingId(e) !== id) return [e];
    return e.symptomId ? [sensationEntry(e.symptomId)] : [];
  });
}

/** Takes one sensation out and leaves the feelings. */
export function withoutSensation(entries: readonly EntryRecord[], id: string): EntryRecord[] {
  const key = sensationKey(id);
  return entries.flatMap((e) => {
    if (!e.symptomId || sensationKey(e.symptomId) !== key) return [e];
    return feelingId(e) ? [{ ...e, symptomId: null }] : [];
  });
}

function cleanText(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string') throw new CheckInValidationError('A note has to be text.');
  return value.trim() || null;
}

function cleanId(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string' || value.trim() === '') throw new CheckInValidationError('An entry has an empty id.');
  return value.trim();
}

function cleanEntries(input: unknown): EntryRecord[] {
  if (!Array.isArray(input)) throw new CheckInValidationError('A check-in needs a list of entries.');
  const seen = new Set<string>();
  const entries = input.flatMap((raw: Partial<EntryRecord> | null) => {
    const e = { coreId: cleanId(raw?.coreId), nuanceId: cleanId(raw?.nuanceId), symptomId: cleanId(raw?.symptomId) };
    if (!e.coreId && !e.nuanceId && !e.symptomId) throw new CheckInValidationError('An entry is empty.');
    const key = `${e.coreId}|${e.nuanceId}|${e.symptomId}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [e];
  });
  if (feelingsOf({ entries }).length > MAX_FEELINGS) {
    throw new CheckInValidationError(`A check-in holds up to ${MAX_FEELINGS} feelings.`);
  }
  if (sensationsOf({ entries }).length > MAX_SENSATIONS) {
    throw new CheckInValidationError(`A check-in holds up to ${MAX_SENSATIONS} sensations.`);
  }
  return entries;
}

function cleanTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new CheckInValidationError(`Invalid createdAt "${String(value)}".`);
  return date.toISOString();
}

/** Nothing to keep: no feeling, no sensation and no note. A name or a place alone says nothing yet. */
export const isEmpty = (c: { entries: readonly EntryRecord[]; what?: string | null }): boolean =>
  c.entries.length === 0 && !c.what?.trim();

function complete(checkIn: CheckIn): CheckIn {
  if (isEmpty(checkIn)) throw new CheckInValidationError('A check-in needs a feeling, a sensation or a note.');
  return checkIn;
}

/** Checks a new check-in and puts it in the shape it is stored in. Throws CheckInValidationError. */
export function normalizeCheckIn(input: NewCheckIn, id: string, now: Date): CheckIn {
  if (input.direction !== 'inside-out' && input.direction !== 'outside-in') {
    throw new CheckInValidationError(`Unknown direction "${String(input.direction)}".`);
  }
  return complete({
    id,
    createdAt: input.createdAt != null ? cleanTime(input.createdAt) : now.toISOString(),
    ...(input.allDay === true ? { allDay: true } : {}),
    ...(input.starred === true ? { starred: true } : {}),
    direction: input.direction,
    entries: cleanEntries(input.entries),
    who: cleanText(input.who),
    what: cleanText(input.what),
    where: cleanText(input.where),
  });
}

/** A saved check-in with changes laid over it. Throws CheckInValidationError if nothing would be left. */
export function applyUpdate(saved: CheckIn, changes: CheckInUpdate): CheckIn {
  const next: CheckIn = { ...saved };
  if (changes.who !== undefined) next.who = cleanText(changes.who);
  if (changes.what !== undefined) next.what = cleanText(changes.what);
  if (changes.where !== undefined) next.where = cleanText(changes.where);
  if (changes.entries !== undefined) next.entries = cleanEntries(changes.entries);
  if (changes.when) {
    next.createdAt = cleanTime(changes.when.createdAt);
    delete next.allDay;
    if (changes.when.allDay) next.allDay = true;
  }
  if (changes.starred !== undefined) {
    delete next.starred;
    if (changes.starred) next.starred = true;
  }
  return complete(next);
}

/**
 * Whether a change would replace something newer: a field it touches is no longer what the person had
 * in front of them, and does not already say the same. Also when what is newer leaves it with nothing.
 */
export function replacesNewer(saved: CheckIn, seen: CheckIn, changes: CheckInUpdate): boolean {
  let next: CheckIn;
  try {
    next = applyUpdate(saved, changes);
  } catch {
    applyUpdate(seen, changes); // Throws when the change is no good by itself.
    return true;
  }
  const parts: [touched: boolean, of: (c: CheckIn) => string | null][] = [
    [changes.who !== undefined, (c) => c.who],
    [changes.what !== undefined, (c) => c.what],
    [changes.where !== undefined, (c) => c.where],
    [!!changes.when, (c) => `${c.createdAt} ${!!c.allDay}`],
    [changes.entries !== undefined, (c) => JSON.stringify(c.entries)],
  ];
  return parts.some(([touched, of]) => touched && of(saved) !== of(seen) && of(saved) !== of(next));
}

/** Newest first. Two at the same moment keep one fixed order. */
export function byNewest(a: CheckIn, b: CheckIn): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}
