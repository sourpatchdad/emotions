import { createMemoryDb, type MemoryStore, type MemoryTables } from './memoryDb';
import type { CheckInDb } from './repository';

export const DATABASE_NAME = 'feelings.db';

const KEY = 'feelings-wheel.check-ins.v1';

let askedToKeep = false;

/**
 * Asks the browser not to clear this site's storage on its own when space runs low. Asked
 * once a visit, after a save, when there is something to keep. The browser may say no.
 */
function askToKeep() {
  if (askedToKeep) return;
  askedToKeep = true;
  globalThis.navigator?.storage?.persist?.().catch(() => undefined);
}

/**
 * The browser's own storage for this site. Like the phone's database, it never
 * leaves the device: nothing here is sent anywhere.
 */
export const browserStore: MemoryStore = {
  load() {
    let raw: string | null | undefined;
    try {
      raw = globalThis.localStorage?.getItem(KEY);
    } catch {
      return null; // Storage is blocked, so there is nothing kept here to read.
    }
    if (!raw) return null;
    // Something is kept but cannot be read. Stop here: treating it as empty would let the next
    // save write over it. Left alone, it opens again once the app can read it.
    let parsed: MemoryTables | null = null;
    try {
      parsed = JSON.parse(raw) as MemoryTables;
    } catch {
      // Falls through to the error below.
    }
    if (!Array.isArray(parsed?.checkIns) || !Array.isArray(parsed?.entries)) {
      throw new Error('The check-ins kept in this browser cannot be read.');
    }
    return parsed;
  },
  save(tables) {
    try {
      if (!globalThis.localStorage) return false;
      globalThis.localStorage.setItem(KEY, JSON.stringify(tables));
      askToKeep();
      return true;
    } catch {
      // Storage full or blocked (private browsing).
      return false;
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
