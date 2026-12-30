import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { unsaved } from '.';

const UNREADABLE = '?';

type Kept = { at: string; value: string };

function parse(raw: string | null): Kept | null {
  try {
    const kept = JSON.parse(raw || 'null');
    return typeof kept?.value === 'string' && typeof kept.at === 'string' ? kept : null;
  } catch {
    return null;
  }
}

/** What this tab, or the app on a phone, kept under a name, and when. */
export const readUnsaved = (name: string): Kept | null => parse(unsaved.read(name));

/**
 * Keeps `value` on this device while it is not saved, because a phone can close the app behind
 * another. Empty means there is nothing to keep. `onFound` gets what a closed tab left, when nothing was started here.
 */
export function useUnsaved(name: string | null, value: string, onFound: (kept: Kept) => void): void {
  const last = useRef<{ name: string | null; value: string }>({ name: null, value: '' });
  const now = useRef(value);
  now.current = value;

  useEffect(() => {
    if (!name) {
      // Its check-in is gone, deleted here or in another tab.
      if (last.current.name && last.current.value) unsaved.keep(last.current.name, '');
      last.current = { name: null, value: '' };
      return;
    }
    // What is there and could not be used is not kept any longer.
    if (last.current.name !== name) last.current = { name, value: readUnsaved(name)?.value ?? (unsaved.read(name) ? UNREADABLE : '') };
    const keep = () => {
      if (last.current.value === value) return;
      last.current = { name, value };
      unsaved.keep(name, value && JSON.stringify({ at: new Date().toISOString(), value } satisfies Kept));
    };
    // Saved or cleared: gone at once. Otherwise after a pause in the typing.
    if (!value) return keep();
    const timer = setTimeout(keep, 400);
    const leaving = AppState.addEventListener('change', keep);
    return () => {
      clearTimeout(timer);
      leaving.remove();
    };
  }, [name, value]);

  useEffect(() => {
    if (!name || now.current) return;
    let here = true;
    void unsaved.find(name, () => here && !now.current).then((raw) => {
      const kept = parse(raw);
      if (!kept || !here || now.current) return;
      last.current = { name, value: kept.value };
      onFound(kept);
    });
    return () => {
      here = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once for each check-in that opens
  }, [name]);
}
