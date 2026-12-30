import type { Unsaved } from './contract';

const PREFIX = 'unsaved.';
/** Where a page that is leaving puts its id, for a reload to find. */
const TAB = 'feelings-wheel.tab';
/** The id this tab had last, for when the browser ended it without a word. Only a hint: a copied tab has it too. */
const LAST = 'feelings-wheel.last-tab';

type Options = {
  local: Storage | null;
  session: Storage | null;
  /** Says which tabs are still open. Browsers offer it only on https and on localhost. */
  locks: LockManager | undefined;
  newId: () => string;
  /** Calls back with each key another tab removed. */
  onRemoved?: (heard: (key: string) => void) => void;
  /** Calls `left` when the page goes away, and `back` when the browser shows it again. */
  onLeave?: (left: () => void, back: () => void) => void;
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
export function openBrowserUnsaved({ local, session, locks, newId, onRemoved, onLeave }: Options): Unsaved {
  // The id is in sessionStorage only between leaving and coming back. A tab that is duplicated copies
  // sessionStorage while the first one is open, so it finds nothing there and gets an id of its own.
  const tab = attempt(() => session?.getItem(TAB), null) || newId();
  const forgetTab = () => attempt(() => session?.removeItem(TAB), undefined);
  forgetTab();
  const last = attempt(() => session?.getItem(LAST), null);
  attempt(() => session?.setItem(LAST, tab), undefined);
  onLeave?.(() => attempt(() => session?.setItem(TAB, tab), undefined), forgetTab);

  // Held until the page is gone. After a reload it is granted once the old page lets go.
  void locks?.request(PREFIX + tab, () => new Promise<void>(() => undefined)).catch(() => undefined);

  const keyOf = (name: string) => `${PREFIX}${tab}.${name}`;
  const keys = () => (local ? Array.from({ length: local.length }, (_, i) => local.key(i) ?? '').filter((k) => k.startsWith(PREFIX)) : []);
  /** An id has no dot in it, so the first one ends it. */
  const parts = (key: string) => {
    const rest = key.slice(PREFIX.length);
    const dot = rest.indexOf('.');
    return { key, tab: rest.slice(0, dot), name: rest.slice(dot + 1) };
  };

  /** What this tab holds, also when it cannot be written. */
  const mine = new Map<string, string>();
  const write = (name: string, text: string) =>
    attempt(() => (text ? local?.setItem(keyOf(name), text) : local?.removeItem(keyOf(name))), undefined);

  // Without locks a tab that is still open can look gone. It then puts back what was taken from it,
  // so the same text may show in two tabs, and is lost in none.
  if (!locks) {
    onRemoved?.((key) => {
      const taken = parts(key);
      const text = key.startsWith(PREFIX) && taken.tab === tab ? mine.get(taken.name) : '';
      if (text) write(taken.name, text);
    });
  }

  return {
    read(name) {
      const text = mine.get(name) ?? attempt(() => local?.getItem(keyOf(name)), null);
      if (text) mine.set(name, text);
      return text || null;
    },
    keep(name, text) {
      mine.set(name, text);
      write(name, text);
    },
    async find(name, wanted) {
      const take = async () => {
        const now = await locks?.query();
        const open = new Set([...(now?.held ?? []), ...(now?.pending ?? [])].map((l) => l.name));
        const left = keys()
          .map(parts)
          .filter((k) => k.name === name && k.tab !== tab && !open.has(PREFIX + k.tab))
          .map((k) => ({ ...k, text: local?.getItem(k.key) ?? '' }))
          .sort((a, b) => Number(b.tab === last) - Number(a.tab === last) || writtenAt(b.text) - writtenAt(a.text))[0];
        if (!left?.text || !wanted()) return null;
        // Kept here before it is let go there.
        local?.setItem(keyOf(name), left.text);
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
