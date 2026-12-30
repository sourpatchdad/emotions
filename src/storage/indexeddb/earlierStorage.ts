import type { CheckIn } from '../../domain/checkIn';
import { toCheckIn, type CheckInRow, type EntryRow } from '../sqlite/sqliteStore';
import { StorageUnreadableError } from '../store';

/** Where web versions before IndexedDB kept every check-in, as one JSON text in localStorage. */
export const EARLIER_KEY = 'feelings-wheel.check-ins.v1';

type Tables = { checkIns: CheckInRow[]; entries: (EntryRow & { check_in_id: string; position: number })[] };

function parse(raw: string): Tables {
  let tables: Partial<Tables> | null;
  try {
    tables = JSON.parse(raw) as Partial<Tables> | null;
  } catch (e) {
    throw new StorageUnreadableError(e);
  }
  const { checkIns, entries } = tables ?? {};
  const readable =
    Array.isArray(checkIns) &&
    Array.isArray(entries) &&
    checkIns.every((c) => typeof c?.id === 'string' && !Number.isNaN(Date.parse(c.created_at)));
  if (!readable) throw new StorageUnreadableError();
  // A word that lost its check-in belongs to nothing.
  return { checkIns, entries: entries.filter((e) => typeof e?.check_in_id === 'string') };
}

/**
 * The check-ins an earlier version left here, or null when it left nothing at all. Throws
 * StorageUnreadableError rather than call them empty.
 */
export function readEarlier(storage: Storage): CheckIn[] | null {
  const raw = storage.getItem(EARLIER_KEY);
  if (!raw) return null;
  const { checkIns, entries } = parse(raw);
  const byCheckIn = new Map<string, Tables['entries']>();
  for (const e of [...entries].sort((a, b) => a.position - b.position)) {
    byCheckIn.set(e.check_in_id, [...(byCheckIn.get(e.check_in_id) ?? []), e]);
  }
  return checkIns.map((c) => toCheckIn(c, byCheckIn.get(c.id) ?? []));
}

/**
 * The old text stays as a second copy of what was moved. Once a person changes or deletes a
 * check-in its old words leave that copy too, so deleting really deletes.
 */
export function forgetEarlier(storage: Storage | null, id: string): void {
  try {
    const raw = storage?.getItem(EARLIER_KEY);
    if (!storage || !raw?.includes(id)) return;
    const { checkIns, entries } = parse(raw);
    storage.setItem(
      EARLIER_KEY,
      JSON.stringify({ checkIns: checkIns.filter((c) => c.id !== id), entries: entries.filter((e) => e.check_in_id !== id) }),
    );
  } catch {
    // The new store already has the change. An old copy that cannot be read is left alone.
  }
}
