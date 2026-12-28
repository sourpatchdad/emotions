import { createMemoryDb, type MemoryStore, type MemoryTables } from './memoryDb';
import type { CheckInDb } from './repository';

export const DATABASE_NAME = 'feelings.db';

const KEY = 'feelings-wheel.check-ins.v1';

/**
 * The browser's own storage for this site. Like the phone's database, it never
 * leaves the device: nothing here is sent anywhere.
 */
export const browserStore: MemoryStore = {
  load() {
    try {
      const raw = globalThis.localStorage?.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as MemoryTables;
      return Array.isArray(parsed?.checkIns) && Array.isArray(parsed?.entries) ? parsed : null;
    } catch {
      return null;
    }
  },
  save(tables) {
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(tables));
    } catch {
      // Storage full or blocked (private browsing): keep working in memory.
    }
  },
};

/**
 * Web build. Metro picks this file over database.ts on web, so the web build never bundles
 * expo-sqlite (its web build needs wasm and extra Metro and header setup). Check-ins live in
 * memory and are kept in this browser's localStorage between visits. Phone builds use SQLite
 * through database.ts.
 */
export async function openCheckInDatabase(): Promise<CheckInDb> {
  return createMemoryDb(browserStore);
}
