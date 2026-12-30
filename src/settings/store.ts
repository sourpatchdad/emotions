// On-device key-value settings for iOS and Android, backed by expo-sqlite's
// kv-store. Reads are synchronous so a saved preference applies before the
// first render. Any storage failure reads as "not set" rather than crashing.

type KeyValueStore = {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
};

let store: KeyValueStore | null | undefined;

function open(): KeyValueStore | null {
  if (store !== undefined) return store;
  try {
    // Loaded lazily so a missing native module degrades to defaults.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    store = (require('expo-sqlite/kv-store') as { default: KeyValueStore }).default;
  } catch {
    store = null;
  }
  return store;
}

export function readSetting(key: string): string | null {
  try {
    return open()?.getItemSync(key) ?? null;
  } catch {
    return null;
  }
}

export function writeSetting(key: string, value: string): boolean {
  try {
    const s = open();
    if (!s) return false;
    s.setItemSync(key, value);
    return true;
  } catch {
    return false;
  }
}
