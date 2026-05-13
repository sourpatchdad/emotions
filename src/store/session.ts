import { useState } from 'react';
import type { Session, SessionEntry } from '../types';

export function useSessionDraft(): {
  entries: SessionEntry[];
  addEntry: (entry: SessionEntry) => void;
  clear: () => void;
} {
  const [entries, setEntries] = useState<SessionEntry[]>([]);
  return {
    entries,
    addEntry: (entry) => setEntries((prev) => [...prev, entry]),
    clear: () => setEntries([]),
  };
}

export function buildSession(
  id: string,
  entries: SessionEntry[],
  meta: { who_was_there: string; what_happened: string; where: string }
): Session {
  return {
    id,
    created_at: new Date().toISOString(),
    entries,
    sync_status: 'pending',
    ...meta,
  };
}
