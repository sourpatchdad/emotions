import { openBrowserUnsaved } from '../src/storage/unsaved/browser';
import { pageStorage } from './helpers/pageStorage';

/** The locks of one browser. Closing a tab lets go of everything it held. */
function browserLocks() {
  const held = new Map<string, object>();
  const waiting: (() => void)[] = [];
  const next = () => waiting.splice(0).forEach((go) => go());
  const forTab = (tab: object) =>
    ({
      async request(name: string, a: unknown, b?: unknown) {
        const [options, work] = (b ? [a, b] : [{}, a]) as [{ signal?: AbortSignal }, () => Promise<unknown>];
        while (held.has(name)) {
          await new Promise<void>((resolve, reject) => {
            waiting.push(resolve);
            options.signal?.addEventListener('abort', () => reject(new Error('AbortError')));
          });
        }
        held.set(name, tab);
        try {
          return await work();
        } finally {
          held.delete(name);
          next();
        }
      },
      query: async () => ({ held: [...held.keys()].map((name) => ({ name })) }),
    }) as unknown as LockManager;
  const close = (tab: object) => {
    for (const [name, by] of held) if (by === tab) held.delete(name);
    next();
  };
  return { forTab, close };
}

const at = (minute: number, value: string) => JSON.stringify({ at: new Date(2026, 5, 1, 9, minute).toISOString(), value });
const yes = () => true;
let ids = 0;
const newId = () => `tab-${++ids}`;
const soon = () => new Promise((resolve) => setTimeout(resolve, 0));

function browser(withLocks = true) {
  const local = pageStorage();
  const { forTab, close } = browserLocks();
  const heard: ((key: string) => void)[] = [];
  const watched = Object.assign(Object.create(local), {
    items: local.items,
    removeItem: (key: string) => {
      const was = local.items.has(key);
      local.removeItem(key);
      if (was) heard.forEach((hear) => hear(key));
    },
  }) as Storage;
  return {
    local,
    open(session = pageStorage()) {
      const tab = {};
      const unsaved = openBrowserUnsaved({ local: watched, session, locks: withLocks ? forTab(tab) : undefined, newId, wait: 20, onRemoved: (hear) => void heard.push(hear) });
      return { unsaved, session, close: () => close(tab) };
    },
  };
}

it('keeps the drafts of two open tabs apart, through a reload of each', async () => {
  const { open } = browser();
  const [a, b] = [open(), open()];
  await soon();
  a.unsaved.keep('new', at(1, 'A'));
  b.unsaved.keep('new', at(2, 'B'));
  expect(await a.unsaved.find('new', yes)).toBeNull();
  a.close();
  b.close();
  expect(open(a.session).unsaved.read('new')).toBe(at(1, 'A'));
  expect(open(b.session).unsaved.read('new')).toBe(at(2, 'B'));
});

it('gives what a closed tab left to the next one, the newest first and each only once', async () => {
  const { open, local } = browser();
  const [a, b, still] = [open(), open(), open()];
  await soon();
  a.unsaved.keep('new', at(1, 'A'));
  b.unsaved.keep('new', at(2, 'B'));
  still.unsaved.keep('new', at(3, 'Open'));
  a.close();
  b.close();
  const [c, d] = [open(), open()];
  expect((await Promise.all([c.unsaved.find('new', yes), d.unsaved.find('new', yes)])).sort()).toEqual([at(1, 'A'), at(2, 'B')]);
  expect(await open().unsaved.find('new', yes)).toBeNull();
  expect(local.length).toBe(3);
});

it('leaves it for later when the person has started something', async () => {
  const { open } = browser();
  const a = open();
  await soon();
  a.unsaved.keep('new', at(1, 'A'));
  a.close();
  expect(await open().unsaved.find('new', () => false)).toBeNull();
  expect(await open().unsaved.find('new', yes)).toBe(at(1, 'A'));
});

it('gives a duplicated tab a copy of its own', async () => {
  const { open } = browser();
  const a = open();
  await soon();
  a.unsaved.keep('new', at(1, 'A'));
  const copy = open(pageStorage({ ...Object.fromEntries(a.session.items) }));
  expect(copy.unsaved.read('new')).toBe(at(1, 'A'));
  copy.unsaved.keep('new', at(2, 'Changed in the copy'));
  await new Promise((resolve) => setTimeout(resolve, 60));
  expect(copy.session.items.get('feelings-wheel.tab')).not.toBe(a.session.items.get('feelings-wheel.tab'));
  a.close();
  copy.close();
  expect(open(a.session).unsaved.read('new')).toBe(at(1, 'A'));
  expect(open(copy.session).unsaved.read('new')).toBe(at(2, 'Changed in the copy'));
});

it('forgets the changes to a deleted check-in in every tab', async () => {
  const { open, local } = browser();
  const [a, b] = [open(), open()];
  await soon();
  a.unsaved.keep('x', at(1, 'A'));
  b.unsaved.keep('x', at(1, 'B'));
  b.unsaved.keep('new', at(1, 'New'));
  a.unsaved.forget('x');
  expect([...local.items.values()]).toEqual([at(1, 'New')]);
});

it('loses no draft where the browser cannot say which tabs are open', async () => {
  const { open } = browser(false);
  const [a, b] = [open(), open()];
  await soon();
  a.unsaved.keep('new', at(1, 'A'));
  expect(await b.unsaved.find('new', yes)).toBe(at(1, 'A'));
  b.unsaved.keep('new', '');
  expect(open(a.session).unsaved.read('new')).toBe(at(1, 'A'));
});

it('works without any storage', async () => {
  const unsaved = openBrowserUnsaved({ local: null, session: null, locks: undefined, newId });
  await soon();
  unsaved.keep('new', at(1, 'A'));
  expect(unsaved.read('new')).toBe(at(1, 'A'));
  expect(await unsaved.find('other', yes)).toBeNull();
});
