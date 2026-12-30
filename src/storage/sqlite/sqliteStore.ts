import { applyUpdate, byNewest, normalizeCheckIn, replacesNewer, type CheckIn, type Direction, type EntryRecord } from '../../domain/checkIn';
import { CheckInChangedError, CheckInNotFoundError, type CheckInStore } from '../store';

type BindValue = string | number | null;

/** The few database methods the store uses. expo-sqlite's SQLiteDatabase has them. */
export interface SqlDb {
  runAsync(sql: string, params: BindValue[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: BindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

/** One row of a check-in joined with one of its entries, as SQLite and earlier web versions hold them. */
export type CheckInRow = {
  id: string;
  created_at: string;
  direction: string;
  who: string | null;
  what: string | null;
  place: string | null;
  all_day?: number;
  starred?: number;
};
export type EntryRow = { core_id: string | null; nuance_id: string | null; symptom_id: string | null };

export function toCheckIn(row: CheckInRow, entries: readonly EntryRow[]): CheckIn {
  return {
    id: row.id,
    createdAt: row.created_at,
    ...(row.all_day ? { allDay: true } : {}),
    ...(row.starred ? { starred: true } : {}),
    direction: row.direction as Direction,
    entries: entries.map((e) => ({ coreId: e.core_id, nuanceId: e.nuance_id, symptomId: e.symptom_id })),
    who: row.who,
    what: row.what,
    where: row.place,
  };
}

const COLUMNS = 'id, created_at, direction, who, what, place, all_day, starred';

export function createSqliteStore(db: SqlDb, newId: () => string, now: () => Date = () => new Date()): CheckInStore {
  async function insertEntries(id: string, entries: readonly EntryRecord[]) {
    for (const [i, e] of entries.entries()) {
      await db.runAsync(
        'INSERT INTO check_in_entries (id, check_in_id, position, core_id, nuance_id, symptom_id) VALUES (?, ?, ?, ?, ?, ?)',
        [newId(), id, i, e.coreId, e.nuanceId, e.symptomId],
      );
    }
  }

  async function insert(c: CheckIn) {
    await db.runAsync(`INSERT INTO check_ins (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
      c.id, c.createdAt, c.direction, c.who, c.what, c.where, c.allDay ? 1 : 0, c.starred ? 1 : 0,
    ]);
    await insertEntries(c.id, c.entries);
  }

  async function read(id?: string): Promise<CheckIn[]> {
    const params = id === undefined ? [] : [id];
    const rows = await db.getAllAsync<CheckInRow>(
      `SELECT ${COLUMNS} FROM check_ins${id === undefined ? '' : ' WHERE id = ?'}`,
      params,
    );
    const entries = await db.getAllAsync<EntryRow & { check_in_id: string }>(
      `SELECT check_in_id, core_id, nuance_id, symptom_id FROM check_in_entries${id === undefined ? '' : ' WHERE check_in_id = ?'} ORDER BY position`,
      params,
    );
    const byCheckIn = new Map<string, EntryRow[]>();
    for (const e of entries) {
      const list = byCheckIn.get(e.check_in_id);
      if (list) list.push(e);
      else byCheckIn.set(e.check_in_id, [e]);
    }
    return rows.map((row) => toCheckIn(row, byCheckIn.get(row.id) ?? [])).sort(byNewest);
  }

  return {
    list: () => read(),
    async save(input) {
      const checkIn = normalizeCheckIn(input, newId(), now());
      await db.withTransactionAsync(() => insert(checkIn));
      return checkIn;
    },
    async update(id, changes, seen) {
      let next: CheckIn | undefined;
      await db.withTransactionAsync(async () => {
        const [saved] = await read(id);
        if (!saved) throw new CheckInNotFoundError(id);
        if (seen && replacesNewer(saved, seen, changes)) throw new CheckInChangedError(id);
        next = applyUpdate(saved, changes);
        await db.runAsync(
          'UPDATE check_ins SET created_at = ?, who = ?, what = ?, place = ?, all_day = ?, starred = ? WHERE id = ?',
          [next.createdAt, next.who, next.what, next.where, next.allDay ? 1 : 0, next.starred ? 1 : 0, id],
        );
        if (changes.entries) {
          await db.runAsync('DELETE FROM check_in_entries WHERE check_in_id = ?', [id]);
          await insertEntries(id, next.entries);
        }
      });
      return next!;
    },
    async remove(id) {
      await db.runAsync('DELETE FROM check_ins WHERE id = ?', [id]);
    },
    async restore(copy) {
      let added = 0;
      await db.withTransactionAsync(async () => {
        const here = new Set((await db.getAllAsync<{ id: string }>('SELECT id FROM check_ins', [])).map((r) => r.id));
        for (const c of copy) {
          if (here.has(c.id)) continue;
          here.add(c.id);
          await insert(c);
          added += 1;
        }
      });
      return added;
    },
  };
}
