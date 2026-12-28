import type { Direction } from '../types';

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
  /** Which direction the first entry was picked in. */
  direction: Direction;
  entries: EntryRecord[];
  who: string | null;
  what: string | null;
  where: string | null;
};

export type NewCheckIn = Omit<CheckIn, 'id' | 'createdAt'> & { createdAt?: string };

/** The parts of a saved check-in a person can edit later. Blank text is stored as null. */
export type CheckInContextUpdate = {
  who: string | null;
  what: string | null;
  where: string | null;
};

export const MAX_ENTRIES_PER_CHECK_IN = 3;
