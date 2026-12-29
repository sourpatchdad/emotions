import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

// On web, Metro resolves this to database.web.ts, an in-memory store kept in the browser's
// localStorage, so the web build runs without expo-sqlite and keeps check-ins between visits.
import { openCheckInDatabase } from './database';
import { deleteCheckIn, listAll, restoreCheckIns, saveCheckIn, updateCheckInContext, type CheckInDb } from './repository';
import type { CheckIn, CheckInContextUpdate, NewCheckIn } from './types';

export type CheckInsState = {
  /** True once the database is open and the first load finished (or failed). */
  ready: boolean;
  error: Error | null;
  /** Every saved check-in, newest first. */
  checkIns: CheckIn[];
  save(input: NewCheckIn): Promise<CheckIn>;
  /** Replaces who / what / where on a saved check-in. Blank text is stored as null. */
  update(id: string, context: CheckInContextUpdate): Promise<void>;
  remove(id: string): Promise<void>;
  /** Reads every check-in from storage again, including any another tab saved. */
  reload(): Promise<CheckIn[]>;
  /** Adds the check-ins from a saved copy that are not here yet. Resolves to how many it added. */
  restore(copy: readonly CheckIn[]): Promise<number>;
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
  const dbRef = useRef<CheckInDb | null>(null);
  const loaded = useRef(false);
  const pending = useRef(Promise.resolve());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);

  // A save transaction shares its connection with reads and deletes. Keep other
  // operations out of the transaction, even when the save rolls back.
  const enqueue = useCallback(
    <T,>(operation: (db: CheckInDb) => Promise<T>) => {
      const result = pending.current.then(async () => {
        if (!loaded.current) {
          try {
            dbRef.current ??= await openDatabase();
            const all = await listAll(dbRef.current);
            setCheckIns(all);
            loaded.current = true;
            setError(null);
          } catch (e) {
            setError(toError(e));
            throw e;
          } finally {
            setReady(true);
          }
        }
        return operation(dbRef.current!);
      });
      // Propagate the error to this caller while allowing the next request to retry.
      pending.current = result.then(() => undefined, () => undefined);
      return result;
    },
    [openDatabase],
  );

  useEffect(() => {
    void enqueue(async () => undefined);
  }, [enqueue]);

  const save = useCallback(
    (input: NewCheckIn) =>
      enqueue(async (db) => {
        const saved = await saveCheckIn(db, input);
        setCheckIns((prev) => [...prev, saved].sort(byNewest));
        return saved;
      }),
    [enqueue],
  );

  const update = useCallback(
    (id: string, context: CheckInContextUpdate) =>
      enqueue(async (db) => {
        const stored = await updateCheckInContext(db, id, context);
        // Only who / what / where change, so the newest-first order holds.
        setCheckIns((prev) => prev.map((c) => (c.id === id ? { ...c, ...stored } : c)));
      }),
    [enqueue],
  );

  const remove = useCallback(
    (id: string) =>
      enqueue(async (db) => {
        await deleteCheckIn(db, id);
        setCheckIns((prev) => prev.filter((c) => c.id !== id));
      }),
    [enqueue],
  );

  const reload = useCallback(
    () =>
      enqueue(async (db) => {
        const all = await listAll(db);
        setCheckIns(all);
        return all;
      }),
    [enqueue],
  );

  const restore = useCallback(
    (copy: readonly CheckIn[]) =>
      enqueue(async (db) => {
        const added = await restoreCheckIns(db, copy);
        if (added > 0) setCheckIns(await listAll(db));
        return added;
      }),
    [enqueue],
  );

  const value = useMemo<CheckInsState>(
    () => ({ ready, error, checkIns, save, update, remove, reload, restore }),
    [ready, error, checkIns, save, update, remove, reload, restore],
  );

  return <CheckInsContext.Provider value={value}>{children}</CheckInsContext.Provider>;
}

/** Saved check-ins and the actions on them. Must be used inside CheckInsProvider. */
export function useCheckIns(): CheckInsState {
  const value = useContext(CheckInsContext);
  if (!value) throw new Error('useCheckIns must be used inside CheckInsProvider.');
  return value;
}

export type { CheckIn, CheckInContextUpdate, EntryRecord, NewCheckIn } from './types';
export { MAX_ENTRIES_PER_CHECK_IN } from './types';
