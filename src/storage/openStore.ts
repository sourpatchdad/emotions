import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import { MIGRATIONS } from './sqlite/migrations';
import { createSqliteStore } from './sqlite/sqliteStore';
import type { CheckInStore } from './store';

export const DATABASE_NAME = 'feelings.db';

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(MIGRATIONS[version]);
      // PRAGMA takes no bound parameters; the number is ours.
      await txn.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

/** Opens feelings.db on the phone and brings its tables up to date. Metro uses openStore.web.ts on the web. */
export async function openStore(): Promise<CheckInStore> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
  return createSqliteStore(db, Crypto.randomUUID);
}
