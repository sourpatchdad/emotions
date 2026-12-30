import { createBackStack, type Layer } from '../src/ui/backStack';

/** A browser's history: entries, the one on show, and a `go` that answers later, as real ones do. */
function browser(entries: (number | null)[] = [null], at = 0) {
  const b = { entries, at, deaf: false, left: false, pushes: 0 };
  let moved = () => {};
  const go = (steps: number) => {
    if (b.deaf) return;
    setTimeout(() => {
      if (b.at + steps < 0) return void (b.left = true);
      b.at = Math.min(b.at + steps, b.entries.length - 1);
      moved();
    }, 5);
  };
  const stack = createBackStack({
    depth: () => b.entries[b.at] ?? null,
    push: (depth) => {
      b.pushes++;
      b.entries = [...b.entries.slice(0, b.at + 1), depth];
      b.at++;
    },
    replace: (depth) => void (b.entries[b.at] = depth),
    go,
  });
  moved = stack.moved;
  stack.start();
  jest.runAllTimers();
  const settle = () => jest.runAllTimers();
  return { b, stack, settle, press: (steps = -1) => (go(steps), settle()), tap: go };
}

/** Something open, that closes when asked unless it is told to stay. */
function open(stack: ReturnType<typeof browser>['stack'], log: string[], name: string, level: Layer['level'] = 'page', stays = () => false) {
  const close = stack.add({
    level,
    leave: () => {
      log.push(name);
      if (!stays()) close();
    },
  });
  return close;
}

describe('the browser Back button', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('leaves the app when nothing is open', () => {
    const { b, press } = browser();
    expect(b.pushes).toBe(0);
    press();
    expect(b.left).toBe(true);
  });

  it('closes the page on top, then the one under it, then leaves', () => {
    const { b, stack, settle, press } = browser();
    const log: string[] = [];
    open(stack, log, 'entry');
    settle();
    open(stack, log, 'words');
    settle();
    press();
    expect(log).toEqual(['words']);
    press();
    expect(log).toEqual(['words', 'entry']);
    expect(b.left).toBe(false);
    press();
    expect(b.left).toBe(true);
  });

  it('takes its entry away when a page is closed by its own button', () => {
    const { b, stack, settle, press } = browser();
    const close = open(stack, [], 'settings');
    settle();
    expect(b.at).toBe(1);
    close();
    settle();
    expect(b.at).toBe(0);
    press();
    expect(b.left).toBe(true);
  });

  it('leaves history alone when one page takes the place of another', () => {
    const { b, stack, settle } = browser();
    const close = open(stack, [], 'finder');
    settle();
    close();
    open(stack, [], 'note');
    settle();
    expect([b.at, b.pushes]).toEqual([1, 1]);
  });

  it('keeps a page that wants to stay, asks again next time, and does not make new entries for it', () => {
    const { b, stack, settle, press } = browser();
    const log: string[] = [];
    let unsaved = true;
    open(stack, log, 'tab', 'tab');
    open(stack, log, 'entry', 'page', () => unsaved);
    settle();
    press();
    press();
    expect(log).toEqual(['entry', 'entry']);
    expect([b.at, b.pushes]).toEqual([2, 2]);
    unsaved = false;
    press();
    press();
    expect(log).toEqual(['entry', 'entry', 'entry', 'tab']);
    press();
    expect(b.left).toBe(true);
  });

  it('goes down several at once, and stops at one that stays', () => {
    const { b, stack, settle, press } = browser();
    const log: string[] = [];
    open(stack, log, 'tab', 'tab');
    open(stack, log, 'entry', 'page', () => true);
    open(stack, log, 'words');
    settle();
    press(-3);
    expect(log).toEqual(['words', 'entry']);
    expect(b.at).toBe(2);
  });

  it('answers a second press that comes before the first is done', () => {
    const { b, stack, settle, tap } = browser();
    const log: string[] = [];
    open(stack, log, 'entry');
    open(stack, log, 'words');
    settle();
    tap(-1);
    jest.advanceTimersByTime(20);
    tap(-1);
    settle();
    expect(log).toEqual(['words', 'entry']);
    expect([b.at, b.left]).toEqual([0, false]);
  });

  it('closes a page before the screen under it, whichever came first', () => {
    const { stack, settle, press } = browser();
    const log: string[] = [];
    open(stack, log, 'entry');
    open(stack, log, 'family', 'screen');
    open(stack, log, 'tab', 'tab');
    settle();
    press();
    press();
    press();
    expect(log).toEqual(['entry', 'family', 'tab']);
  });

  it('comes back from Forward, which has nothing to open', () => {
    const { b, stack, settle, press } = browser();
    open(stack, [], 'entry');
    settle();
    press();
    press(1);
    expect(b.at).toBe(0);
    press();
    expect(b.left).toBe(true);
  });

  it('starts again from its first entry after a reload, so Back does not have to be pressed for nothing', () => {
    const { b, press } = browser([null, 1, 2], 2);
    expect(b.at).toBe(0);
    press();
    expect(b.left).toBe(true);
  });

  it('counts from here when the browser has lost the entries', () => {
    const { b, stack, settle, press } = browser([2], 0);
    b.deaf = true;
    settle();
    b.deaf = false;
    const log: string[] = [];
    b.entries = [0];
    open(stack, log, 'entry');
    settle();
    press();
    expect(log).toEqual(['entry']);
    press();
    expect(b.left).toBe(true);
  });
});
