import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { byNewest, type CheckIn, type CheckInUpdate, type NewCheckIn } from '../domain/checkIn';
import { openStore as openDeviceStore } from './openStore';
import { CheckInChangedError, CheckInNotFoundError, type CheckInStore } from './store';
import { unsaved } from './unsaved';

export type CheckInsState = {
  /** True once the first load finished, or failed. */
  ready: boolean;
  /** Why check-ins cannot be read or kept right now. */
  error: Error | null;
  /** Every saved check-in, newest first. */
  checkIns: CheckIn[];
  save(input: NewCheckIn): Promise<CheckIn>;
  /** Given `seen`, never replaces something newer. See `CheckInStore`. */
  update(id: string, changes: CheckInUpdate, seen?: CheckIn): Promise<CheckIn>;
  remove(id: string): Promise<void>;
  /** Reads every check-in from storage again, including any another tab saved. */
  reload(): Promise<CheckIn[]>;
  /** Adds the check-ins from a backup that are not here yet. Resolves to how many it added. */
  restore(copy: readonly CheckIn[]): Promise<number>;
};

const CheckInsContext = createContext<CheckInsState | null>(null);

type ProviderProps = {
  children: React.ReactNode;
  /** Another store, for tests. */
  openStore?: () => Promise<CheckInStore>;
};

/** Opens this device's store once, loads every check-in, and shares them through context. */
export function CheckInsProvider({ children, openStore = openDeviceStore }: ProviderProps) {
  const store = useRef<CheckInStore | null>(null);
  const pending = useRef(Promise.resolve());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const stopWatching = useRef<(() => void) | null>(null);

  // One at a time: on a phone a save shares its connection with every read. A store that failed to
  // open is tried again by the next request.
  const enqueue = useCallback(
    <T,>(operation: (s: CheckInStore) => Promise<T>) => {
      const result = pending.current.then(async () => {
        if (!store.current) {
          try {
            const opened = await openStore();
            setCheckIns(await opened.list());
            store.current = opened;
            stopWatching.current = opened.watch?.(() => void enqueue(async (s) => setCheckIns(await s.list())).catch(() => undefined)) ?? null;
            setError(null);
          } catch (e) {
            setError(e instanceof Error ? e : new Error(String(e)));
            throw e;
          } finally {
            setReady(true);
          }
        }
        return operation(store.current);
      });
      pending.current = result.then(() => undefined, () => undefined);
      return result;
    },
    [openStore],
  );

  useEffect(() => {
    enqueue(async () => undefined).catch(() => undefined); // Kept in `error`.
    return () => stopWatching.current?.();
  }, [enqueue]);

  const value = useMemo<CheckInsState>(
    () => ({
      ready,
      error,
      checkIns,
      save: (input) =>
        enqueue(async (s) => {
          const saved = await s.save(input);
          setCheckIns((all) => [...all, saved].sort(byNewest));
          return saved;
        }),
      update: (id, changes, seen) =>
        enqueue(async (s) => {
          const saved = await s.update(id, changes, seen).catch(async (e: unknown) => {
            // The list is behind another tab. It catches up, so the page can show what is newer.
            if (e instanceof CheckInChangedError || e instanceof CheckInNotFoundError) setCheckIns(await s.list());
            throw e;
          });
          // A new time can move it.
          setCheckIns((all) => all.map((c) => (c.id === id ? saved : c)).sort(byNewest));
          return saved;
        }),
      remove: (id) =>
        enqueue(async (s) => {
          await s.remove(id);
          unsaved.forget(id);
          setCheckIns((all) => all.filter((c) => c.id !== id));
        }),
      reload: () =>
        enqueue(async (s) => {
          // A saved copy is made from this. What cannot be taken in now is no reason to refuse one.
          await s.catchUp?.().catch(() => undefined);
          const all = await s.list();
          setCheckIns(all);
          return all;
        }),
      restore: (copy) =>
        enqueue(async (s) => {
          const added = await s.restore(copy);
          // They are stored by now. A list that cannot be read again must not say that they are not.
          if (added > 0) await s.list().then(setCheckIns, () => undefined);
          return added;
        }),
    }),
    [ready, error, checkIns, enqueue],
  );

  return <CheckInsContext.Provider value={value}>{children}</CheckInsContext.Provider>;
}

/** Saved check-ins and the actions on them. Must be used inside CheckInsProvider. */
export function useCheckIns(): CheckInsState {
  const value = useContext(CheckInsContext);
  if (!value) throw new Error('useCheckIns must be used inside CheckInsProvider.');
  return value;
}
