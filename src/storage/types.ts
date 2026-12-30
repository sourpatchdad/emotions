import type { Direction } from '../domain/types';

/** One feeling picked on the wheel: ids are stable paths into src/data/emotions.ts. */
export type EntryRecord = {
  /** e.g. "joy" */
  coreId: string;
  /** e.g. "joy.excited" */
  nuanceId: string;
  /** e.g. "joy.excited.racing-heart" */
  symptomId: string;
};

/** A saved check-in: up to 3 entries plus optional context. Lives only on the device. */
export type CheckIn = {
  id: string;
  /** ISO 8601 timestamp in UTC. */
  createdAt: string;
  /** True when it is about the whole day. `createdAt` is then midday, which only places it on its day. */
  allDay?: boolean;
  /** Marked by the person to come back to or talk about. */
  starred?: boolean;
  /** Which direction the first entry was picked in. */
  direction: Direction;
  entries: EntryRecord[];
  who: string | null;
  what: string | null;
  where: string | null;
};

export type NewCheckIn = Omit<CheckIn, 'id' | 'createdAt'> & { createdAt?: string };

/** What a person can change on a saved check-in. Blank text is stored as null. */
export type CheckInUpdate = {
  who: string | null;
  what: string | null;
  where: string | null;
  /** A new time. Left out, the check-in keeps the one it has. */
  when?: { createdAt: string; allDay: boolean };
  /** Left out, the star stays as it is. */
  starred?: boolean;
  /** The full new list of feelings. Left out, they stay as they are. */
  entries?: EntryRecord[];
};

export const MAX_ENTRIES_PER_CHECK_IN = 3;
