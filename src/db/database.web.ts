import { createMemoryDb } from './memoryDb';
import type { CheckInDb } from './repository';

export const DATABASE_NAME = 'feelings.db';

/**
 * Web preview only. Metro picks this file over database.ts on web, so the dev preview never
 * bundles expo-sqlite (its web build needs wasm and extra Metro and header setup). Check-ins
 * live in memory and are gone on reload. The phone builds use SQLite through database.ts.
 */
export async function openCheckInDatabase(): Promise<CheckInDb> {
  return createMemoryDb();
}
