import * as Crypto from 'expo-crypto';
import { openIndexedDbStore } from './indexeddb/indexedDbStore';
import type { CheckInStore } from './store';

let askedToKeep = false;

/**
 * Asks the browser not to clear this site's storage on its own when space runs low. Asked once a
 * visit, after something is saved. The browser may say no.
 */
function askToKeep() {
  if (askedToKeep) return;
  askedToKeep = true;
  globalThis.navigator?.storage?.persist?.().catch(() => undefined);
}

/** Opens this browser's own storage. Nothing in it is sent anywhere. */
export function openStore(): Promise<CheckInStore> {
  // Reading either one can throw when the browser blocks this site's data.
  let factory: IDBFactory | undefined;
  let earlier: Storage | null = null;
  try {
    factory = globalThis.indexedDB;
    earlier = globalThis.localStorage ?? null;
  } catch {
    // Opening without a factory reports the problem.
  }
  return openIndexedDbStore({
    factory,
    earlier,
    channel: typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('feelings-wheel.check-ins'),
    newId: Crypto.randomUUID,
    saved: askToKeep,
  });
}
