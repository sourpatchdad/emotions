import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

// On web, Metro resolves this to database.web.ts, an in-memory store, so the dev preview runs
// without expo-sqlite. Nothing saved in the web preview survives a reload.
import { openCheckInDatabase } from './database';
import { deleteCheckIn, listAll, saveCheckIn, type CheckInDb } from './repository';
import type { CheckIn, NewCheckIn } from './types';

export type CheckInsState = {
  /** True once the database is open and the first load finished (or failed). */
  ready: boolean;
  error: Error | null;
  /** Every saved check-in, newest first. */
  checkIns: CheckIn[];
  save(input: NewCheckIn): Promise<CheckIn>;
  remove(id: string): Promise<void>;
};

const CheckInsContext = createContext<CheckInsState | null>(null);

function byNewest(a: CheckIn, b: CheckIn): number {
  if (a.createdAt === b.createdAt) return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  return a.createdAt < b.createdAt ? 1 : -1;
}

function toError(e: unknown): Error {
  return e instanceof Error ? e : new Error(String(e));
}

type ProviderProps = {
  children: React.ReactNode;
  /** Override the database opener (tests, previews). Defaults to feelings.db on the device. */
  openDatabase?: () => Promise<CheckInDb>;
};

/** Opens the on-device database once, loads every check-in, and shares them through context. */
export function CheckInsProvider({ children, openDatabase = openCheckInDatabase }: ProviderProps) {
  const dbRef = useRef<Promise<CheckInDb> | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);

  const getDb = useCallback(() => {
    if (!dbRef.current) dbRef.current = openDatabase();
    return dbRef.current;
  }, [openDatabase]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const db = await getDb();
        const all = await listAll(db);
        if (!cancelled) setCheckIns(all);
      } catch (e) {
        if (!cancelled) setError(toError(e));
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getDb]);

  const save = useCallback(
    async (input: NewCheckIn) => {
      const db = await getDb();
      const saved = await saveCheckIn(db, input);
      setCheckIns((prev) => [...prev, saved].sort(byNewest));
      return saved;
    },
    [getDb],
  );

  const remove = useCallback(
    async (id: string) => {
      const db = await getDb();
      await deleteCheckIn(db, id);
      setCheckIns((prev) => prev.filter((c) => c.id !== id));
    },
    [getDb],
  );

  const value = useMemo<CheckInsState>(
    () => ({ ready, error, checkIns, save, remove }),
    [ready, error, checkIns, save, remove],
  );

  return <CheckInsContext.Provider value={value}>{children}</CheckInsContext.Provider>;
}

/** Saved check-ins and the actions on them. Must be used inside CheckInsProvider. */
export function useCheckIns(): CheckInsState {
  const value = useContext(CheckInsContext);
  if (!value) throw new Error('useCheckIns must be used inside CheckInsProvider.');
  return value;
}

export type { CheckIn, EntryRecord, NewCheckIn } from './types';
export { MAX_ENTRIES_PER_CHECK_IN } from './types';
