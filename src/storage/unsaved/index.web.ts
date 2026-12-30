import { randomUUID } from 'expo-crypto';
import { openBrowserUnsaved } from './browser';

/** Reading either one can throw where a browser blocks storage. */
function area(name: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return globalThis[name] ?? null;
  } catch {
    return null;
  }
}

export const unsaved = openBrowserUnsaved({
  local: area('localStorage'),
  session: area('sessionStorage'),
  locks: globalThis.navigator?.locks,
  newId: randomUUID,
  onRemoved: (heard) => globalThis.addEventListener?.('storage', (e) => e.key && e.newValue === null && heard(e.key)),
});
