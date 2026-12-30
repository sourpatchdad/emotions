import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../../src/storage/sqlite/migrations';
import type { SqlDb } from '../../src/storage/sqlite/sqliteStore';

/** Real SQLite, behind the few methods the app uses from expo-sqlite. */
export function sqliteDb(upTo = MIGRATIONS.length) {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const migrate = (from: number, to: number) => {
    for (const sql of MIGRATIONS.slice(from, to)) raw.exec(`BEGIN EXCLUSIVE; ${sql} COMMIT;`);
  };
  migrate(0, upTo);
  const db: SqlDb = {
    runAsync: async (sql, params) => raw.prepare(sql).run(...params),
    getAllAsync: async <T>(sql: string, params: (string | number | null)[]) => raw.prepare(sql).all(...params) as T[],
    async withTransactionAsync(task) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return { raw, db, migrate };
}
