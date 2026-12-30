import * as SQLite from 'expo-sqlite';

import type { CheckInDb } from './repository';

export const DATABASE_NAME = 'feelings.db';

/**
 * Schema migrations, applied in order. Index i moves the database from user_version i to i + 1.
 * Never edit a shipped migration; append a new one.
 * Rows store wheel ids only (e.g. "joy.excited"); labels are resolved at display time per language.
 */
export const MIGRATIONS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS check_ins (
    id TEXT PRIMARY KEY NOT NULL,
    created_at TEXT NOT NULL,
    direction TEXT NOT NULL,
    who TEXT,
    what TEXT,
    place TEXT
  );
  CREATE TABLE IF NOT EXISTS check_in_entries (
    id TEXT PRIMARY KEY NOT NULL,
    check_in_id TEXT NOT NULL REFERENCES check_ins(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    core_id TEXT NOT NULL,
    nuance_id TEXT NOT NULL,
    symptom_id TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_check_ins_created_at ON check_ins(created_at);
  CREATE INDEX IF NOT EXISTS idx_check_in_entries_check_in_id ON check_in_entries(check_in_id);`,
  `ALTER TABLE check_ins ADD COLUMN all_day INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE check_ins ADD COLUMN starred INTEGER NOT NULL DEFAULT 0;`,
];

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const next = version + 1;
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(MIGRATIONS[version]);
      // PRAGMA does not accept bound parameters; `next` is a trusted integer.
      await txn.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}

/** Opens feelings.db on the device, turns on WAL and foreign keys, and runs pending migrations. */
export async function openCheckInDatabase(): Promise<CheckInDb> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
  return db;
}
