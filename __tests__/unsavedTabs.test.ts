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
      let left = () => {};
      let back = () => {};
      const unsaved = openBrowserUnsaved({
        local: watched,
        session,
        locks: withLocks ? forTab(tab) : undefined,
        newId,
        onRemoved: (hear) => void heard.push(hear),
        onLeave: (go, come) => ([left, back] = [go, come]),
      });
      /** `leave` is the page going away, and `close` the end of it. A reload can start in between. */
      return { unsaved, session, leave: () => left(), back: () => back(), close: () => (left(), close(tab)), crash: () => close(tab) };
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

it.each([['with locks', true], ['without locks', false]])('keeps a duplicated tab apart from the first one, %s', async (_case, locks) => {
  const { open } = browser(locks);
  const a = open();
  await soon();
  a.unsaved.keep('new', at(1, 'A'));
  const copy = open(pageStorage({ ...Object.fromEntries(a.session.items) }));
  copy.unsaved.keep('new', at(2, 'In the copy'));
  expect(a.unsaved.read('new')).toBe(at(1, 'A'));
  a.close();
  copy.close();
  expect(open(a.session).unsaved.read('new')).toBe(at(1, 'A'));
  expect(open(copy.session).unsaved.read('new')).toBe(at(2, 'In the copy'));
});

it('leaves one draft when a reload starts before the old page is gone', async () => {
  const { open, local } = browser();
  const a = open();
  await soon();
  a.unsaved.keep('new', at(1, 'A'));
  a.leave();
  const again = open(a.session);
  expect(again.unsaved.read('new')).toBe(at(1, 'A'));
  // The old page still has the lock, and the new one waits for it. Nobody else may take the draft.
  expect(await open().unsaved.find('new', yes)).toBeNull();
  a.crash();
  await soon();
  expect(await open().unsaved.find('new', yes)).toBeNull();
  again.unsaved.keep('new', '');
  expect(local.length).toBe(0);
});

it('gives up its id again when the browser brings the page back', () => {
  const a = browser().open();
  a.leave();
  expect(a.session.items.has('feelings-wheel.tab')).toBe(true);
  a.back();
  expect(a.session.items.has('feelings-wheel.tab')).toBe(false);
});

it('gives each of two tabs the browser ended its own draft back, and a copied tab neither', async () => {
  const { open } = browser();
  const [a, b] = [open(), open()];
  await soon();
  a.unsaved.keep('new', at(1, 'A'));
  b.unsaved.keep('new', at(2, 'B'));
  const copy = open(pageStorage({ ...Object.fromEntries(a.session.items) }));
  expect(await copy.unsaved.find('new', yes)).toBeNull();
  a.crash();
  b.crash();
  expect(await open(a.session).unsaved.find('new', yes)).toBe(at(1, 'A'));
  expect(await open(b.session).unsaved.find('new', yes)).toBe(at(2, 'B'));
});

it('finds what a tab left that never said goodbye', async () => {
  const { open } = browser();
  const a = open();
  await soon();
  a.unsaved.keep('new', at(1, 'A'));
  a.crash();
  expect(await open().unsaved.find('new', yes)).toBe(at(1, 'A'));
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

it.each(['new', 'some-check-in'])('loses nothing where the browser cannot say which tabs are open: %s', async (name) => {
  const { open } = browser(false);
  const [a, b] = [open(), open()];
  await soon();
  a.unsaved.keep(name, at(1, 'A'));
  expect(await b.unsaved.find(name, yes)).toBe(at(1, 'A'));
  b.unsaved.keep(name, '');
  a.close();
  expect(open(a.session).unsaved.read(name)).toBe(at(1, 'A'));
});

it('works without any storage', async () => {
  const unsaved = openBrowserUnsaved({ local: null, session: null, locks: undefined, newId });
  await soon();
  unsaved.keep('new', at(1, 'A'));
  expect(unsaved.read('new')).toBe(at(1, 'A'));
  expect(await unsaved.find('other', yes)).toBeNull();
});

describe('in a browser on plain http', () => {
  const was = globalThis.crypto;
  afterEach(() => void Object.defineProperty(globalThis, 'crypto', { value: was, configurable: true }));

  it('starts, and makes ids that never repeat', () => {
    // There a browser offers random numbers and no randomUUID.
    Object.defineProperty(globalThis, 'crypto', { value: { getRandomValues: was.getRandomValues.bind(was) }, configurable: true });
    jest.isolateModules(() => {
      jest.doMock('expo-crypto', () => ({
        getRandomValues: (into: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(into),
        randomUUID: () => globalThis.crypto.randomUUID(),
      }));
      const { unsaved } = jest.requireActual('../src/storage/unsaved/index.web');
      unsaved.keep('new', 'x');
      expect(unsaved.read('new')).toBe('x');
      const { newId: make } = jest.requireActual('../src/storage/newId');
      const made = Array.from({ length: 200 }, make);
      expect(new Set(made).size).toBe(200);
      for (const id of made) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    });
  });
});
