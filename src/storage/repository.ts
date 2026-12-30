import * as Crypto from 'expo-crypto';

import type { Direction } from '../domain/types';
import {
  MAX_ENTRIES_PER_CHECK_IN,
  type CheckIn,
  type CheckInUpdate,
  type EntryRecord,
  type NewCheckIn,
} from './types';

/** A value the repository binds into a statement. */
export type BindValue = string | number | null;

/**
 * The few database methods the repository uses. expo-sqlite's SQLiteDatabase satisfies it,
 * and so does the in-memory store in ./memoryDb (web preview and tests).
 */
export interface CheckInDb {
  runAsync(sql: string, params: BindValue[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: BindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

const SELECT_JOINED = `SELECT c.id AS id, c.created_at AS created_at, c.direction AS direction,
  c.who AS who, c.what AS what, c.place AS place, c.all_day AS all_day, c.starred AS starred,
  e.position AS position, e.core_id AS core_id, e.nuance_id AS nuance_id, e.symptom_id AS symptom_id
FROM check_ins c
LEFT JOIN check_in_entries e ON e.check_in_id = c.id`;

const ORDER = 'ORDER BY c.created_at DESC, c.id DESC, e.position ASC';

/** Every statement the repository runs. The in-memory store implements exactly these. */
export const SQL = {
  insertCheckIn:
    'INSERT INTO check_ins (id, created_at, direction, who, what, place, all_day, starred) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  insertEntry:
    'INSERT INTO check_in_entries (id, check_in_id, position, core_id, nuance_id, symptom_id) VALUES (?, ?, ?, ?, ?, ?)',
  selectRange: `${SELECT_JOINED}\nWHERE c.created_at >= ? AND c.created_at < ?\n${ORDER}`,
  selectAll: `${SELECT_JOINED}\n${ORDER}`,
  updateContext: 'UPDATE check_ins SET who = ?, what = ?, place = ? WHERE id = ?',
  updateWhen: 'UPDATE check_ins SET created_at = ?, all_day = ? WHERE id = ?',
  updateStar: 'UPDATE check_ins SET starred = ? WHERE id = ?',
  deleteEntries: 'DELETE FROM check_in_entries WHERE check_in_id = ?',
  deleteCheckIn: 'DELETE FROM check_ins WHERE id = ?',
} as const;

/** One row of SQL.selectRange / SQL.selectAll. Entry columns are null for a check-in without entries. */
export type JoinedRow = {
  id: string;
  created_at: string;
  direction: string;
  who: string | null;
  what: string | null;
  place: string | null;
  all_day: number;
  starred: number;
  position: number | null;
  core_id: string | null;
  nuance_id: string | null;
  symptom_id: string | null;
};

/** Thrown when an update names a check-in that is no longer on the device. */
export class CheckInNotFoundError extends Error {
  constructor(id: string) {
    super(`No check-in with id "${id}".`);
    this.name = 'CheckInNotFoundError';
  }
}

export class CheckInValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CheckInValidationError';
  }
}

const DIRECTIONS: readonly Direction[] = ['inside-out', 'outside-in'];

function cleanText(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function cleanId(value: unknown, field: string, index: number): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new CheckInValidationError(`Entry ${index + 1} is missing ${field}.`);
  }
  return value.trim();
}

function normalizeEntries(input: unknown): EntryRecord[] {
  const entries = Array.isArray(input) ? (input as EntryRecord[]) : [];
  if (entries.length < 1 || entries.length > MAX_ENTRIES_PER_CHECK_IN) {
    throw new CheckInValidationError(
      `A check-in needs 1 to ${MAX_ENTRIES_PER_CHECK_IN} feelings; got ${entries.length}.`,
    );
  }
  return entries.map((entry, i) => ({
    coreId: cleanId(entry.coreId, 'coreId', i),
    nuanceId: cleanId(entry.nuanceId, 'nuanceId', i),
    symptomId: cleanId(entry.symptomId, 'symptomId', i),
  }));
}

function normalizeTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new CheckInValidationError(`Invalid createdAt "${String(value)}".`);
  return date.toISOString();
}

/** Validates and normalizes a new check-in. Throws CheckInValidationError. */
export function normalizeCheckIn(input: NewCheckIn, id: string, now: Date): CheckIn {
  const entries = normalizeEntries(input.entries);
  if (!DIRECTIONS.includes(input.direction)) {
    throw new CheckInValidationError(`Unknown direction "${String(input.direction)}".`);
  }
  return {
    id,
    createdAt: input.createdAt != null ? normalizeTime(input.createdAt) : now.toISOString(),
    ...(input.allDay === true ? { allDay: true } : {}),
    ...(input.starred === true ? { starred: true } : {}),
    direction: input.direction,
    entries,
    who: cleanText(input.who),
    what: cleanText(input.what),
    where: cleanText(input.where),
  };
}

export type SaveOptions = {
  /** Id generator; defaults to Crypto.randomUUID. */
  newId?: () => string;
  /** Clock used when input.createdAt is absent. */
  now?: () => Date;
};

/** Writes one check-in and its entries. Call it inside a transaction. */
async function insertCheckIn(db: CheckInDb, checkIn: CheckIn, newId: () => string): Promise<void> {
  await db.runAsync(SQL.insertCheckIn, [
    checkIn.id,
    checkIn.createdAt,
    checkIn.direction,
    checkIn.who,
    checkIn.what,
    checkIn.where,
    checkIn.allDay ? 1 : 0,
    checkIn.starred ? 1 : 0,
  ]);
  await insertEntries(db, checkIn.id, checkIn.entries, newId);
}

async function insertEntries(
  db: CheckInDb,
  checkInId: string,
  entries: readonly EntryRecord[],
  newId: () => string,
): Promise<void> {
  for (const [i, entry] of entries.entries()) {
    await db.runAsync(SQL.insertEntry, [newId(), checkInId, i, entry.coreId, entry.nuanceId, entry.symptomId]);
  }
}

/** Saves one check-in and its entries in a single transaction and returns the stored record. */
export async function saveCheckIn(
  db: CheckInDb,
  input: NewCheckIn,
  options: SaveOptions = {},
): Promise<CheckIn> {
  const newId = options.newId ?? Crypto.randomUUID;
  const checkIn = normalizeCheckIn(input, newId(), (options.now ?? (() => new Date()))());
  await db.withTransactionAsync(() => insertCheckIn(db, checkIn, newId));
  return checkIn;
}

/**
 * Adds the check-ins from a saved copy that are not on the device yet, all or none, and
 * returns how many it added. A check-in already here keeps its own words.
 */
export async function restoreCheckIns(
  db: CheckInDb,
  checkIns: readonly CheckIn[],
  newId: () => string = Crypto.randomUUID,
): Promise<number> {
  const here = new Set((await listAll(db)).map((c) => c.id));
  const missing = checkIns.filter((c) => !here.has(c.id));
  if (missing.length === 0) return 0;
  await db.withTransactionAsync(async () => {
    for (const checkIn of missing) await insertCheckIn(db, checkIn, newId);
  });
  return missing.length;
}

/** Groups joined rows (already ordered newest first, entries by position) into check-ins. */
export function rowsToCheckIns(rows: JoinedRow[]): CheckIn[] {
  const result: CheckIn[] = [];
  const byId = new Map<string, CheckIn>();
  for (const row of rows) {
    let checkIn = byId.get(row.id);
    if (!checkIn) {
      checkIn = {
        id: row.id,
        createdAt: row.created_at,
        ...(row.all_day ? { allDay: true } : {}),
        ...(row.starred ? { starred: true } : {}),
        direction: row.direction as Direction,
        entries: [],
        who: row.who,
        what: row.what,
        where: row.place,
      };
      byId.set(row.id, checkIn);
      result.push(checkIn);
    }
    if (row.core_id != null && row.nuance_id != null && row.symptom_id != null) {
      checkIn.entries.push({
        coreId: row.core_id,
        nuanceId: row.nuance_id,
        symptomId: row.symptom_id,
      });
    }
  }
  return result;
}

/**
 * Check-ins with fromIso <= createdAt < toIso, newest first.
 * Pass ISO strings from Date.toISOString() so the text comparison matches time order.
 */
export async function listCheckIns(db: CheckInDb, fromIso: string, toIso: string): Promise<CheckIn[]> {
  const rows = await db.getAllAsync<JoinedRow>(SQL.selectRange, [fromIso, toIso]);
  return rowsToCheckIns(rows);
}

/** Every check-in on the device, newest first. */
export async function listAll(db: CheckInDb): Promise<CheckIn[]> {
  const rows = await db.getAllAsync<JoinedRow>(SQL.selectAll, []);
  return rowsToCheckIns(rows);
}

/** Deletes a check-in. Its entries go with it through ON DELETE CASCADE. */
export async function deleteCheckIn(db: CheckInDb, id: string): Promise<void> {
  await db.runAsync(SQL.deleteCheckIn, [id]);
}

/** What an update stored, ready to lay over the check-in it changed. */
export type StoredUpdate = Pick<CheckIn, 'who' | 'what' | 'where'> &
  Partial<Pick<CheckIn, 'createdAt' | 'allDay' | 'starred' | 'entries'>>;

/**
 * Changes one saved check-in, all or nothing, and returns the stored values. Who, what and
 * where are replaced; the time, the star and the feelings change only when given.
 * Throws CheckInNotFoundError when no row matched.
 */
export async function updateCheckIn(
  db: CheckInDb,
  id: string,
  input: Partial<CheckInUpdate>,
  newId: () => string = Crypto.randomUUID,
): Promise<StoredUpdate> {
  const stored: StoredUpdate = {
    who: cleanText(input.who),
    what: cleanText(input.what),
    where: cleanText(input.where),
    ...(input.when ? { createdAt: normalizeTime(input.when.createdAt), allDay: input.when.allDay } : {}),
    ...(input.starred !== undefined ? { starred: input.starred } : {}),
    ...(input.entries ? { entries: normalizeEntries(input.entries) } : {}),
  };
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(SQL.updateContext, [stored.who, stored.what, stored.where, id]);
    const changes = (result as { changes?: unknown } | null | undefined)?.changes;
    if (typeof changes === 'number' && changes === 0) throw new CheckInNotFoundError(id);
    if (stored.createdAt) await db.runAsync(SQL.updateWhen, [stored.createdAt, stored.allDay ? 1 : 0, id]);
    if (stored.starred !== undefined) await db.runAsync(SQL.updateStar, [stored.starred ? 1 : 0, id]);
    if (stored.entries) {
      await db.runAsync(SQL.deleteEntries, [id]);
      await insertEntries(db, id, stored.entries, newId);
    }
  });
  return stored;
}
