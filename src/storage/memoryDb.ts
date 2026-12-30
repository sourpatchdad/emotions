import { SQL, type BindValue, type CheckInDb, type JoinedRow } from './repository';

type CheckInRow = {
  id: string;
  created_at: string;
  direction: string;
  who: string | null;
  what: string | null;
  place: string | null;
  /** Missing on rows a browser kept from before check-ins could cover a day. */
  all_day?: number;
  /** Missing on rows from before check-ins could be starred. */
  starred?: number;
};

type EntryRow = {
  id: string;
  check_in_id: string;
  position: number;
  core_id: string;
  nuance_id: string;
  symptom_id: string;
};

export type MemoryTables = { checkIns: CheckInRow[]; entries: EntryRow[] };

/** Somewhere to keep the tables between visits (the web preview uses localStorage). */
export type MemoryStore = {
  /** Null when nothing is kept. Throws when something is kept but cannot be read. */
  load(): MemoryTables | null;
  /** False when the tables could not be kept (storage full or blocked). */
  save(tables: MemoryTables): boolean;
};

export type MemoryDb = CheckInDb & {
  /** Raw tables, for tests. */
  readonly tables: { checkIns: CheckInRow[]; entries: EntryRow[] };
};

/**
 * An in-memory stand-in for the SQLite database. It understands only the statements in
 * repository.SQL and mirrors the schema's rules that matter: primary keys, the foreign key
 * from entries to check-ins, ON DELETE CASCADE, and transaction rollback on error.
 * Used by tests, and by the web preview with a store so check-ins survive a reload.
 */
export function createMemoryDb(store?: MemoryStore): MemoryDb {
  const initial = store?.load() ?? null;
  let checkIns: CheckInRow[] = initial?.checkIns ?? [];
  let entries: EntryRow[] = initial?.entries ?? [];
  let inTransaction = false;
  // Another tab may have saved since this one last read, so take in its rows before
  // reading or writing. Without this, the last tab to save would erase the other's work.
  const catchUp = () => {
    const latest = inTransaction ? null : store?.load();
    if (latest) ({ checkIns, entries } = latest);
  };
  // A change the store would not take is undone and reported, so the app never says "saved"
  // about a check-in that would be gone on the next visit.
  const persist = () => {
    if (store && !store.save({ checkIns, entries })) throw new Error('There was no room to keep this change.');
  };
  const undoOnError = async <T>(change: () => T | Promise<T>): Promise<T> => {
    const before = { checkIns, entries };
    try {
      return await change();
    } catch (error) {
      ({ checkIns, entries } = before);
      throw error;
    }
  };

  const str = (v: BindValue) => (v == null ? null : String(v));

  /** Runs one statement and returns how many rows it changed. */
  function run(sql: string, p: BindValue[]): number {
    switch (sql) {
      case SQL.insertCheckIn: {
        const id = String(p[0]);
        if (checkIns.some((c) => c.id === id)) throw new Error('UNIQUE constraint failed: check_ins.id');
        checkIns = [
          ...checkIns,
          { id, created_at: String(p[1]), direction: String(p[2]), who: str(p[3]), what: str(p[4]), place: str(p[5]), all_day: Number(p[6]), starred: Number(p[7]) },
        ];
        return 1;
      }
      case SQL.insertEntry: {
        const id = String(p[0]);
        const checkInId = String(p[1]);
        if (entries.some((e) => e.id === id)) throw new Error('UNIQUE constraint failed: check_in_entries.id');
        if (!checkIns.some((c) => c.id === checkInId)) throw new Error('FOREIGN KEY constraint failed');
        entries = [
          ...entries,
          {
            id,
            check_in_id: checkInId,
            position: Number(p[2]),
            core_id: String(p[3]),
            nuance_id: String(p[4]),
            symptom_id: String(p[5]),
          },
        ];
        return 1;
      }
      case SQL.updateContext: {
        const id = String(p[3]);
        let changes = 0;
        checkIns = checkIns.map((c) => {
          if (c.id !== id) return c;
          changes++;
          return { ...c, who: str(p[0]), what: str(p[1]), place: str(p[2]) };
        });
        return changes;
      }
      case SQL.updateWhen: {
        const id = String(p[2]);
        let changes = 0;
        checkIns = checkIns.map((c) => {
          if (c.id !== id) return c;
          changes++;
          return { ...c, created_at: String(p[0]), all_day: Number(p[1]) };
        });
        return changes;
      }
      case SQL.updateStar: {
        const id = String(p[1]);
        let changes = 0;
        checkIns = checkIns.map((c) => {
          if (c.id !== id) return c;
          changes++;
          return { ...c, starred: Number(p[0]) };
        });
        return changes;
      }
      case SQL.deleteEntries: {
        const id = String(p[0]);
        const before = entries.length;
        entries = entries.filter((e) => e.check_in_id !== id);
        return before - entries.length;
      }
      case SQL.deleteCheckIn: {
        const id = String(p[0]);
        const before = checkIns.length;
        checkIns = checkIns.filter((c) => c.id !== id);
        entries = entries.filter((e) => e.check_in_id !== id);
        return before - checkIns.length;
      }
      default:
        throw new Error(`memoryDb: unsupported statement: ${sql}`);
    }
  }

  function select(sql: string, p: BindValue[]): JoinedRow[] {
    let rows: CheckInRow[];
    if (sql === SQL.selectAll) {
      rows = checkIns;
    } else if (sql === SQL.selectRange) {
      const from = String(p[0]);
      const to = String(p[1]);
      rows = checkIns.filter((c) => c.created_at >= from && c.created_at < to);
    } else {
      throw new Error(`memoryDb: unsupported query: ${sql}`);
    }
    const sorted = [...rows].sort((a, b) =>
      a.created_at === b.created_at ? (a.id < b.id ? 1 : -1) : a.created_at < b.created_at ? 1 : -1,
    );
    const out: JoinedRow[] = [];
    for (const row of sorted) {
      const c = { ...row, all_day: row.all_day ?? 0, starred: row.starred ?? 0 };
      const own = entries.filter((e) => e.check_in_id === c.id).sort((a, b) => a.position - b.position);
      if (own.length === 0) {
        out.push({ ...c, position: null, core_id: null, nuance_id: null, symptom_id: null });
      }
      for (const e of own) {
        out.push({
          ...c,
          position: e.position,
          core_id: e.core_id,
          nuance_id: e.nuance_id,
          symptom_id: e.symptom_id,
        });
      }
    }
    return out;
  }

  return {
    get tables() {
      return { checkIns, entries };
    },
    async runAsync(sql, params) {
      catchUp();
      if (inTransaction) return { changes: run(sql, params) };
      return undoOnError(() => {
        const changes = run(sql, params);
        persist();
        return { changes };
      });
    },
    async getAllAsync<T>(sql: string, params: BindValue[]) {
      catchUp();
      return select(sql, params) as unknown as T[];
    },
    async withTransactionAsync(task) {
      catchUp();
      await undoOnError(async () => {
        inTransaction = true;
        try {
          await task();
        } finally {
          inTransaction = false;
        }
        persist();
      });
    },
  };
}
