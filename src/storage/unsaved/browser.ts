import { NEW_CHECK_IN, type Unsaved } from './contract';

const PREFIX = 'unsaved.';
/** Where a tab keeps its own id. A reload keeps it, and a new tab has none. */
const TAB = 'feelings-wheel.tab';

type Options = {
  local: Storage | null;
  session: Storage | null;
  /** Says which tabs are still open. Browsers offer it only on https and on localhost. */
  locks: LockManager | undefined;
  newId: () => string;
  /** Calls back with each key another tab removed. */
  onRemoved?: (heard: (key: string) => void) => void;
  /** How long a tab that is reloading gets to let go, in milliseconds. */
  wait?: number;
};

function attempt<T>(work: () => T, otherwise: T): T {
  try {
    return work();
  } catch {
    return otherwise; // Storage is full or blocked. Saving a check-in is what tells the person so.
  }
}

const writtenAt = (text: string) => attempt(() => Date.parse(JSON.parse(text).at) || 0, 0);

/**
 * Every tab writes under its own id and holds a lock with that id for as long as it is open. A tab
 * whose lock is free is gone, however it went, and what it left goes to the next tab that asks.
 */
export function openBrowserUnsaved({ local, session, locks, newId, onRemoved, wait = 1500 }: Options): Unsaved {
  const keyOf = (tab: string, name: string) => `${PREFIX}${tab}.${name}`;
  const keys = () => (local ? Array.from({ length: local.length }, (_, i) => local.key(i) ?? '').filter((k) => k.startsWith(PREFIX)) : []);
  /** An id has no dot in it, so the first one ends it. */
  const parts = (key: string) => {
    const rest = key.slice(PREFIX.length);
    const dot = rest.indexOf('.');
    return { key, tab: rest.slice(0, dot), name: rest.slice(dot + 1) };
  };

  const kept = attempt(() => session?.getItem(TAB), null);
  let tab = kept || newId();
  /** What this tab holds, also while it cannot be written yet. */
  const mine = new Map<string, string>();
  let ready = false;

  const write = (name: string, text: string) =>
    attempt(() => (text ? local?.setItem(keyOf(tab, name), text) : local?.removeItem(keyOf(tab, name))), undefined);

  /** Holds the lock for `id` until the page is gone. Resolves to false when another tab has it. */
  function hold(id: string): Promise<boolean> {
    return new Promise((resolve) => {
      const give = new AbortController();
      const timer = setTimeout(() => give.abort(), wait);
      const done = (held: boolean) => {
        clearTimeout(timer);
        resolve(held);
      };
      locks!
        .request(PREFIX + id, { signal: give.signal }, () => {
          done(true);
          return new Promise<void>(() => undefined);
        })
        .catch(() => done(false));
    });
  }

  async function settle() {
    // A tab that was duplicated starts with the id of the first one, which is still open.
    if (locks && !(await hold(tab))) {
      const theirs = attempt(() => keys().map(parts).filter((k) => k.tab === tab), []);
      tab = newId();
      await hold(tab);
      for (const { key, name } of theirs) {
        const text = attempt(() => local?.getItem(key), null);
        if (text && !mine.has(name)) write(name, text);
      }
    }
    attempt(() => session?.setItem(TAB, tab), undefined);
    ready = true;
    mine.forEach((text, name) => write(name, text));
  }
  const settled = settle();

  // Without locks a tab that is still open can look gone. It then puts back what was taken from it,
  // so the same check-in may show in two tabs, and is lost in none.
  if (!locks) {
    onRemoved?.((key) => {
      const text = key === keyOf(tab, NEW_CHECK_IN) ? mine.get(NEW_CHECK_IN) : '';
      if (text) write(NEW_CHECK_IN, text);
    });
  }

  return {
    read(name) {
      const text = mine.get(name) ?? attempt(() => local?.getItem(keyOf(tab, name)), null);
      if (text) mine.set(name, text);
      return text || null;
    },
    keep(name, text) {
      mine.set(name, text);
      if (ready) write(name, text);
    },
    async find(name, wanted) {
      await settled;
      const take = async () => {
        const open = new Set(locks ? (await locks.query()).held?.map((l) => l.name) : []);
        const left = keys()
          .map(parts)
          .filter((k) => k.name === name && k.tab !== tab && !open.has(PREFIX + k.tab))
          .map((k) => ({ ...k, text: local?.getItem(k.key) ?? '' }))
          .sort((a, b) => writtenAt(b.text) - writtenAt(a.text))[0];
        if (!left?.text || !wanted()) return null;
        // Kept here before it is let go there.
        local?.setItem(keyOf(tab, name), left.text);
        mine.set(name, left.text);
        local?.removeItem(left.key);
        return left.text;
      };
      try {
        // One tab at a time, so two that open together do not both take it.
        return locks ? await locks.request('unsaved', take) : await take();
      } catch {
        return null;
      }
    },
    forget(name) {
      mine.delete(name);
      attempt(() => keys().map(parts).filter((k) => k.name === name).forEach((k) => local?.removeItem(k.key)), undefined);
    },
  };
}
