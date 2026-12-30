import { MIGRATIONS } from './migrations';

/** The part of expo-sqlite this needs, so tests can run it on another SQLite. */
export type MigrationDb = {
  getFirstAsync<T>(sql: string): Promise<T | null>;
  withExclusiveTransactionAsync(task: (txn: { execAsync(sql: string): Promise<void> }) => Promise<void>): Promise<void>;
};

/** Brings the tables up to date, one step and one transaction at a time. A step that fails leaves the database as it was. */
export async function migrate(db: MigrationDb): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(MIGRATIONS[version]);
      // PRAGMA takes no bound parameters; the number is ours.
      await txn.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
