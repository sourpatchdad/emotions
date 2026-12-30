import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import { migrate } from './sqlite/migrate';
import { createSqliteStore } from './sqlite/sqliteStore';
import type { CheckInStore } from './store';

export const DATABASE_NAME = 'feelings.db';

/** Opens feelings.db on the phone and brings its tables up to date. Metro uses openStore.web.ts on the web. */
export async function openStore(): Promise<CheckInStore> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
  return createSqliteStore(db, Crypto.randomUUID);
}
