/** @jest-environment node */
// Both places check-ins are kept have to behave the same, and neither may lose what an earlier
// version saved. SQLite here is Node's own; IndexedDB is fake-indexeddb.
import { IDBDatabase, IDBFactory } from 'fake-indexeddb';
import type { CheckIn, NewCheckIn } from '../src/domain/checkIn';
import { MIGRATIONS } from '../src/storage/sqlite/migrations';
import { migrate, type MigrationDb } from '../src/storage/sqlite/migrate';
import { createSqliteStore } from '../src/storage/sqlite/sqliteStore';
import { EARLIER_KEY } from '../src/storage/indexeddb/earlierStorage';
import { DATABASE_NAME, openIndexedDbStore } from '../src/storage/indexeddb/indexedDbStore';
import { CheckInChangedError, CheckInNotFoundError, StorageBlockedError, StorageUnreadableError, type CheckInStore } from '../src/storage/store';
import { EARLIER_CHECK_INS, EARLIER_TABLES } from './helpers/earlier';
import { sqliteDb } from './helpers/sqlite';
import { pageStorage } from './helpers/pageStorage';

let n = 0;
const newId = () => `id-${++n}`;
const now = () => new Date('2026-06-01T12:00:00.000Z');

const feeling = { coreId: 'joy', nuanceId: 'joy.grateful', symptomId: null };
const broad = { coreId: 'fear', nuanceId: null, symptomId: null };
const body = { coreId: null, nuanceId: null, symptomId: 'body.tight-chest' };
const input: NewCheckIn = { direction: 'inside-out', entries: [feeling], who: null, what: null, where: null };

const browser = (factory = new IDBFactory(), earlier: Storage | null = null, extra = {}) =>
  openIndexedDbStore({ factory, earlier, channel: null, newId, now, ...extra });

describe.each<[string, () => Promise<CheckInStore>]>([
  ['SQLite on a phone', async () => createSqliteStore(sqliteDb().db, newId, now)],
  ['IndexedDB in a browser', () => browser()],
])('%s', (_name, open) => {
  let store: CheckInStore;
  beforeEach(async () => {
    store = await open();
  });

  it.each<[string, Partial<NewCheckIn>]>([
    ['a feeling with no body sensation', { entries: [feeling] }],
    ['a broad feeling', { entries: [broad] }],
    ['a sensation with no feeling', { entries: [body], direction: 'outside-in' }],
    ['a note with neither', { entries: [], what: 'Something is off and I cannot say what.' }],
    ['several of each, a star and a whole day', { entries: [feeling, broad, body], allDay: true, starred: true, who: 'Sam', where: 'Work' }],
    ['a pair from an earlier version', { entries: EARLIER_CHECK_INS[1].entries }],
  ])('keeps %s exactly', async (_case, part) => {
    const saved = await store.save({ ...input, ...part, createdAt: '2026-05-05T10:00:00.000Z' });
    expect(saved).toMatchObject({ ...input, ...part, createdAt: '2026-05-05T10:00:00.000Z' });
    expect(await store.list()).toEqual([saved]);
  });

  it('refuses a check-in with nothing in it, and keeps nothing', async () => {
    await expect(store.save({ ...input, entries: [], what: '  ' })).rejects.toThrow('needs a feeling');
    expect(await store.list()).toEqual([]);
  });

  it('does not replace what is newer than the person saw, and still changes other parts', async () => {
    const seen = await store.save({ ...input, what: 'First', who: 'Sam' });
    await store.update(seen.id, { what: 'Newer' });
    await expect(store.update(seen.id, { what: 'Late', who: 'Lee' }, seen)).rejects.toBeInstanceOf(CheckInChangedError);
    expect((await store.list())[0]).toMatchObject({ what: 'Newer', who: 'Sam' });
    expect(await store.update(seen.id, { what: 'Newer' }, seen)).toMatchObject({ what: 'Newer' });
    expect(await store.update(seen.id, { who: 'Lee', entries: [broad] }, seen)).toMatchObject({ what: 'Newer', who: 'Lee', entries: [broad] });
    await expect(store.update(seen.id, { entries: [body] }, seen)).rejects.toBeInstanceOf(CheckInChangedError);
    const again = await store.update(seen.id, { when: { createdAt: '2026-05-05T10:00:00.000Z', allDay: false } }, seen);
    await expect(store.update(seen.id, { when: { createdAt: '2026-05-06T10:00:00.000Z', allDay: false } }, seen)).rejects.toBeInstanceOf(CheckInChangedError);
    expect(await store.update(seen.id, { what: 'Mine now' }, again)).toMatchObject({ what: 'Mine now' });
  });

  it('lists the newest first', async () => {
    for (const day of ['02', '04', '03']) await store.save({ ...input, createdAt: `2026-05-${day}T10:00:00.000Z` });
    expect((await store.list()).map((c) => c.createdAt.slice(8, 10))).toEqual(['04', '03', '02']);
  });

  it('changes only what it is asked to', async () => {
    const saved = await store.save({ ...input, what: 'Before', who: 'Sam', starred: true });
    const changed = await store.update(saved.id, { what: 'After' });
    expect(changed).toEqual({ ...saved, what: 'After' });
    expect(await store.list()).toEqual([changed]);
    const moved = await store.update(saved.id, { when: { createdAt: '2026-05-01T12:00:00.000Z', allDay: true }, starred: false, who: null, entries: [body] });
    expect(moved).toEqual({ id: saved.id, createdAt: '2026-05-01T12:00:00.000Z', allDay: true, direction: 'inside-out', entries: [body], who: null, what: 'After', where: null });
    expect(await store.list()).toEqual([moved]);
  });

  it('does not let a change empty a check-in', async () => {
    const saved = await store.save(input);
    await expect(store.update(saved.id, { entries: [] })).rejects.toThrow('needs a feeling');
    expect(await store.list()).toEqual([saved]);
  });

  it('says when the check-in to change is gone', async () => {
    await expect(store.update('nowhere', { what: 'x' })).rejects.toBeInstanceOf(CheckInNotFoundError);
  });

  it('removes one and leaves the rest', async () => {
    const a = await store.save(input);
    const b = await store.save({ ...input, entries: [feeling, body] });
    await store.remove(a.id);
    await store.remove(a.id);
    expect(await store.list()).toEqual([b]);
  });

  it('restores only what is missing, and keeps later edits', async () => {
    const a = await store.save(input);
    await store.update(a.id, { what: 'Edited later' });
    const copy = [{ ...a, what: 'Old words' }, ...(EARLIER_CHECK_INS as CheckIn[])];
    expect(await store.restore(copy)).toBe(3);
    expect(await store.restore(copy)).toBe(0);
    const all = await store.list();
    expect(all.find((c) => c.id === a.id)?.what).toBe('Edited later');
    expect(all.filter((c) => c.id.startsWith('old-'))).toEqual(EARLIER_CHECK_INS);
  });
});

describe('a phone with check-ins from an earlier version', () => {
  function earlierPhone() {
    const { raw, db, migrate } = sqliteDb(3);
    for (const c of EARLIER_TABLES.checkIns) {
      raw.prepare('INSERT INTO check_ins (id, created_at, direction, who, what, place, all_day, starred) VALUES (?,?,?,?,?,?,?,?)')
        .run(c.id, c.created_at, c.direction, c.who, c.what, c.place, c.all_day ?? 0, c.starred ?? 0);
    }
    for (const e of EARLIER_TABLES.entries) {
      raw.prepare('INSERT INTO check_in_entries (id, check_in_id, position, core_id, nuance_id, symptom_id) VALUES (?,?,?,?,?,?)')
        .run(e.id, e.check_in_id, e.position, e.core_id, e.nuance_id, e.symptom_id);
    }
    return { raw, db, migrate };
  }

  it('keeps every one through the change that makes feelings and sensations optional', async () => {
    const { db, migrate } = earlierPhone();
    migrate(3, MIGRATIONS.length);
    const store = createSqliteStore(db, newId, now);
    expect(await store.list()).toEqual(EARLIER_CHECK_INS);
    await store.save({ ...input, entries: [body] });
    expect(await store.list()).toHaveLength(4);
    await store.remove('old-1');
    expect(await db.getAllAsync('SELECT id FROM check_in_entries WHERE check_in_id = ?', ['old-1'])).toEqual([]);
  });

  it('brings a phone up to date the way the app does, and only once', async () => {
    const { raw, db } = earlierPhone();
    raw.exec('PRAGMA user_version = 3');
    const phone: MigrationDb = {
      getFirstAsync: async <T>(sql: string) => (raw.prepare(sql).get() as T) ?? null,
      async withExclusiveTransactionAsync(task) {
        raw.exec('BEGIN EXCLUSIVE');
        await task({ execAsync: async (sql) => raw.exec(sql) });
        raw.exec('COMMIT');
      },
    };
    await migrate(phone);
    await migrate(phone);
    expect(raw.prepare('PRAGMA user_version').get()).toEqual({ user_version: MIGRATIONS.length });
    expect(await createSqliteStore(db, newId, now).list()).toEqual(EARLIER_CHECK_INS);
  });

  it('is untouched when that change stops half way', () => {
    const { raw } = earlierPhone();
    const broken = MIGRATIONS[3].replace('DROP TABLE check_in_entries;', 'DROP TABLE check_in_entries; SELECT * FROM nothing_here;');
    expect(() => raw.exec(`BEGIN EXCLUSIVE; ${broken} COMMIT;`)).toThrow();
    raw.exec('ROLLBACK');
    expect(raw.prepare('SELECT count(*) AS n FROM check_in_entries').get()).toEqual({ n: 4 });
  });
});

describe('a browser with check-ins from an earlier version', () => {
  const before = () => pageStorage({ [EARLIER_KEY]: JSON.stringify(EARLIER_TABLES) });

  it('moves every one and leaves the old text as it was', async () => {
    const page = before();
    const store = await browser(undefined, page);
    expect(await store.list()).toEqual(EARLIER_CHECK_INS);
    expect(page.items.get(EARLIER_KEY)).toBe(JSON.stringify(EARLIER_TABLES));
  });

  it('moves them once, whether the app opens again or in two tabs at the same time', async () => {
    const factory = new IDBFactory();
    const page = before();
    const [one, two] = await Promise.all([browser(factory, page), browser(factory, page)]);
    expect(await one.list()).toEqual(EARLIER_CHECK_INS);
    expect(await two.list()).toEqual(EARLIER_CHECK_INS);
    expect(await (await browser(factory, page)).list()).toHaveLength(3);
  });

  it('does not bring back a check-in deleted since, and takes it out of the old text', async () => {
    const factory = new IDBFactory();
    const page = before();
    const store = await browser(factory, page);
    await store.remove('old-1');
    expect(page.items.get(EARLIER_KEY)).not.toContain('Slow lunch');
    page.setItem(EARLIER_KEY, JSON.stringify(EARLIER_TABLES)); // An old tab writes it all again.
    expect((await (await browser(factory, page)).list()).map((c) => c.id)).toEqual(['old-2', 'old-3']);
  });

  it('keeps an edit over the old words, and takes the old words out', async () => {
    const factory = new IDBFactory();
    const page = before();
    await (await browser(factory, page)).update('old-1', { what: 'New words' });
    expect(page.items.get(EARLIER_KEY)).not.toContain('Slow lunch');
    expect((await (await browser(factory, page)).list()).find((c) => c.id === 'old-1')?.what).toBe('New words');
  });

  it('picks up what an old tab saved after the move', async () => {
    const factory = new IDBFactory();
    const page = before();
    await browser(factory, page);
    const late = { ...EARLIER_TABLES.checkIns[2], id: 'late' };
    page.setItem(EARLIER_KEY, JSON.stringify({ checkIns: [...EARLIER_TABLES.checkIns, late], entries: EARLIER_TABLES.entries }));
    expect((await (await browser(factory, page)).list()).map((c) => c.id)).toContain('late');
  });

  it('takes in what an old tab saved since, when asked, without a restart', async () => {
    const factory = new IDBFactory();
    const page = before();
    const open = await browser(factory, page);
    const late = { ...EARLIER_TABLES.checkIns[2], id: 'late' };
    page.setItem(EARLIER_KEY, JSON.stringify({ checkIns: [...EARLIER_TABLES.checkIns, late], entries: EARLIER_TABLES.entries }));
    await open.catchUp!();
    expect((await open.list()).map((c) => c.id)).toContain('late');
    // Text that cannot be read takes nothing away.
    page.setItem(EARLIER_KEY, '{broken');
    await open.catchUp!();
    expect(await open.list()).toHaveLength(4);
  });

  const row = (id: string, over = {}) => ({ ...EARLIER_TABLES.checkIns.find((c) => c.id === id)!, ...over });
  const text = (checkIns: unknown[], entries: unknown[] = EARLIER_TABLES.entries) => JSON.stringify({ checkIns, entries });
  const idsIn = async (store: CheckInStore) => (await store.list()).map((c) => c.id).sort();
  const ALL = ['old-1', 'old-2', 'old-3'];

  it('takes up what an old tab changed after the move', async () => {
    const factory = new IDBFactory();
    const page = before();
    await browser(factory, page);
    page.setItem(EARLIER_KEY, text([row('old-1', { what: 'Long lunch' }), row('old-2'), row('old-3')]));
    expect((await (await browser(factory, page)).list()).find((c) => c.id === 'old-1')?.what).toBe('Long lunch');
  });

  it.each<[string, () => unknown[], string[]]>([
    ['only the first', () => [row('old-1')], ALL],
    ['only the second', () => [row('old-2')], ALL],
    ['all but one', () => [row('old-1'), row('old-3')], ALL],
    ['the first and a new one', () => [row('old-1'), row('old-3', { id: 'new' })], ['new', ...ALL]],
    ['only a new one', () => [row('old-3', { id: 'new' })], ['new', ...ALL]],
    ['nothing', () => [], ALL],
  ])('deletes nothing when the old text holds %s, through restarts, changes and two tabs at once', async (_case, rows, expected) => {
    const factory = new IDBFactory();
    const page = before();
    const open = await browser(factory, page);
    page.setItem(EARLIER_KEY, text(rows()));
    // A tab that was open all along catches up before its change.
    await open.update('old-2', { starred: true });
    expect(await idsIn(open)).toEqual(expected);
    const [one, two] = await Promise.all([browser(factory, page), browser(factory, page)]);
    expect(await idsIn(one)).toEqual(expected);
    expect(await idsIn(two)).toEqual(expected);
    page.setItem(EARLIER_KEY, JSON.stringify(EARLIER_TABLES)); // All of it is put back.
    expect(await idsIn(await browser(factory, page))).toEqual(expected);
    page.removeItem(EARLIER_KEY);
    expect(await idsIn(await browser(factory, page))).toEqual(expected);
  });

  it('keeps the feelings of a check-in whose old copy lost them', async () => {
    const factory = new IDBFactory();
    const page = before();
    await browser(factory, page);
    page.setItem(EARLIER_KEY, text([row('old-1', { what: 'Half restored' })], []));
    expect(await (await browser(factory, page)).list()).toEqual(EARLIER_CHECK_INS);
  });

  it('fills in a check-in that was moved from a damaged text once the whole text is back', async () => {
    const factory = new IDBFactory();
    const page = pageStorage({ [EARLIER_KEY]: text([row('old-1')], []) });
    await browser(factory, page);
    page.setItem(EARLIER_KEY, JSON.stringify(EARLIER_TABLES));
    expect(await (await browser(factory, page)).list()).toEqual(EARLIER_CHECK_INS);
  });

  it('does not go back to older words when an older text is put back', async () => {
    const factory = new IDBFactory();
    const page = before();
    await browser(factory, page);
    page.setItem(EARLIER_KEY, text([row('old-1', { what: 'Newer words' }), row('old-2'), row('old-3')]));
    await browser(factory, page);
    page.setItem(EARLIER_KEY, JSON.stringify(EARLIER_TABLES));
    for (let start = 0; start < 2; start++) {
      expect((await (await browser(factory, page)).list()).find((c) => c.id === 'old-1')?.what).toBe('Newer words');
    }
  });

  it('keeps everything when the old text is damaged after the move, and still takes in the next readable one', async () => {
    const factory = new IDBFactory();
    const page = before();
    const store = await browser(factory, page);
    page.setItem(EARLIER_KEY, '{"checkIns":[{"id"');
    await store.update('old-3', { what: 'Mine' });
    expect(await idsIn(await browser(factory, page))).toEqual(ALL);
    page.setItem(EARLIER_KEY, text([row('old-3', { id: 'new' })]));
    expect(await idsIn(await browser(factory, page))).toEqual(['new', ...ALL]);
  });

  it('keeps a deletion made here, however incomplete the old text that names it is', async () => {
    const factory = new IDBFactory();
    const page = before();
    await (await browser(factory, page)).remove('old-2');
    page.setItem(EARLIER_KEY, text([row('old-2')]));
    for (let start = 0; start < 2; start++) expect(await idsIn(await browser(factory, page))).toEqual(['old-1', 'old-3']);
  });

  it('keeps a deletion of one that came from a backup, when the old text names it later', async () => {
    const factory = new IDBFactory();
    const page = pageStorage({ [EARLIER_KEY]: text([row('old-2')]) });
    const store = await browser(factory, page);
    await store.restore([EARLIER_CHECK_INS[1] as CheckIn]);
    await store.remove('old-1');
    page.setItem(EARLIER_KEY, JSON.stringify(EARLIER_TABLES));
    expect(await idsIn(await browser(factory, page))).toEqual(['old-2', 'old-3']);
  });

  it('opens its own check-ins when an old text that held none becomes unreadable', async () => {
    const factory = new IDBFactory();
    const page = pageStorage({ [EARLIER_KEY]: text([]) });
    const { id } = await (await browser(factory, page)).save({ direction: 'inside-out', entries: EARLIER_CHECK_INS[1].entries, who: null, what: null, where: null });
    page.setItem(EARLIER_KEY, '{"checkIns":[{"id"');
    expect(await idsIn(await browser(factory, page))).toEqual([id]);
  });

  it('passes over a word in the old text that belongs to no check-in', async () => {
    const page = pageStorage({ [EARLIER_KEY]: JSON.stringify({ ...EARLIER_TABLES, entries: [null, ...EARLIER_TABLES.entries] }) });
    expect(await (await browser(undefined, page)).list()).toEqual(EARLIER_CHECK_INS);
  });

  it('moves everything once while two tabs open and a third changes a check-in', async () => {
    const factory = new IDBFactory();
    const page = before();
    const first = await browser(factory, page);
    page.setItem(EARLIER_KEY, text([row('old-1'), row('old-3', { id: 'new' })]));
    const [one, , changed] = await Promise.all([browser(factory, page), browser(factory, page), first.update('old-1', { what: 'Mid-move' })]);
    expect(changed.what).toBe('Mid-move');
    expect(await idsIn(one)).toEqual(['new', ...ALL]);
    expect((await one.list()).find((c) => c.id === 'old-1')?.what).toBe('Mid-move');
  });

  it('keeps what was changed here over what an old tab does to it later', async () => {
    const factory = new IDBFactory();
    const page = before();
    const store = await browser(factory, page);
    await store.update('old-1', { what: 'Mine' });
    await store.update('old-2', { starred: true });
    const checkIns = EARLIER_TABLES.checkIns.filter((c) => c.id !== 'old-2').map((c) => (c.id === 'old-1' ? { ...c, what: 'Theirs' } : c));
    page.setItem(EARLIER_KEY, JSON.stringify({ ...EARLIER_TABLES, checkIns }));
    const all = await (await browser(factory, page)).list();
    expect(all.map((c) => c.id)).toEqual(['old-2', 'old-1', 'old-3']);
    expect(all[1].what).toBe('Mine');
  });

  it('changes one thing here on top of the newest words from an old tab', async () => {
    const factory = new IDBFactory();
    const page = before();
    const store = await browser(factory, page);
    const checkIns = EARLIER_TABLES.checkIns.map((c) => (c.id === 'old-1' ? { ...c, what: 'Rewritten there' } : c));
    page.setItem(EARLIER_KEY, JSON.stringify({ ...EARLIER_TABLES, checkIns }));
    expect(await store.update('old-1', { starred: true })).toMatchObject({ what: 'Rewritten there', starred: true });
    expect((await (await browser(factory, page)).list()).find((c) => c.id === 'old-1')).toMatchObject({ what: 'Rewritten there', starred: true });
  });

  it('saves a change to a check-in that an old tab deleted meanwhile', async () => {
    const factory = new IDBFactory();
    const page = before();
    const store = await browser(factory, page);
    page.setItem(EARLIER_KEY, JSON.stringify({ ...EARLIER_TABLES, checkIns: EARLIER_TABLES.checkIns.slice(0, 1).concat(EARLIER_TABLES.checkIns.slice(2)) }));
    const gone = EARLIER_TABLES.checkIns[1].id;
    expect(await store.update(gone, { what: 'Typed meanwhile' })).toMatchObject({ id: gone, what: 'Typed meanwhile' });
    expect((await (await browser(factory, page)).list()).find((c) => c.id === gone)?.what).toBe('Typed meanwhile');
  });

  it('says so when a change here brought in something else from an old tab', async () => {
    const page = before();
    const store = await browser(new IDBFactory(), page);
    const changed = jest.fn();
    const stop = store.watch!(changed);
    await store.update('old-1', { starred: true });
    expect(changed).not.toHaveBeenCalled();
    const { checkIns, entries } = JSON.parse(page.items.get(EARLIER_KEY)!);
    page.setItem(EARLIER_KEY, JSON.stringify({ checkIns: checkIns.map((c: { id: string }) => (c.id === 'old-3' ? { ...c, what: 'Theirs' } : c)), entries }));
    await store.update('old-1', { starred: false });
    expect(changed).toHaveBeenCalledTimes(1);
    stop();
  });

  it('brings back from a saved copy only what is missing', async () => {
    const factory = new IDBFactory();
    const page = before();
    const store = await browser(factory, page);
    const copy = await store.list();
    await store.remove('old-2');
    page.setItem(EARLIER_KEY, text([row('old-1')]));
    expect(await store.restore(copy)).toBe(1);
    expect(await store.restore(copy)).toBe(0);
    expect(await idsIn(await browser(factory, page))).toEqual(ALL);
  });

  it('deletes nothing when the old text is simply gone', async () => {
    const factory = new IDBFactory();
    await browser(factory, before());
    expect(await (await browser(factory, pageStorage())).list()).toHaveLength(3);
  });

  it('says they are still there when the new storage cannot be opened', async () => {
    await expect(browser(null as unknown as IDBFactory, before())).rejects.toMatchObject({ name: 'StorageBlockedError', earlierHere: true });
  });

  it.each([['half a file', '{"checkIns":[{"id"'], ['another shape', '{"checkIns":{}}'], ['a check-in with no time', '{"checkIns":[{"id":"a"}],"entries":[]}']])(
    'stops at text it cannot read (%s) and never calls it empty',
    async (_case, text) => {
      const page = pageStorage({ [EARLIER_KEY]: text });
      await expect(browser(undefined, page)).rejects.toBeInstanceOf(StorageUnreadableError);
      expect(page.items.get(EARLIER_KEY)).toBe(text);
    },
  );
});

describe('a browser that gets in the way', () => {
  it('says storage is blocked when there is none', async () => {
    await expect(browser(null as unknown as IDBFactory)).rejects.toBeInstanceOf(StorageBlockedError);
    const refuses = { open: () => { throw new DOMException('denied', 'SecurityError'); } } as unknown as IDBFactory;
    await expect(browser(refuses)).rejects.toBeInstanceOf(StorageBlockedError);
  });

  it('opens again after the browser closed the connection', async () => {
    const factory = new IDBFactory();
    const store = await browser(factory);
    await store.save(input);
    const held = jest.spyOn(IDBDatabase.prototype, 'transaction').mockImplementationOnce(() => {
      throw new DOMException('closed', 'InvalidStateError');
    });
    await store.save(input);
    held.mockRestore();
    expect(await store.list()).toHaveLength(2);
  });

  it('keeps nothing and says so when a write fails', async () => {
    const factory = new IDBFactory();
    let id = 0;
    const store = await openIndexedDbStore({ factory, earlier: null, channel: null, newId: () => `same-${Math.min(1, id++)}`, now });
    await store.save(input);
    await store.save(input);
    await expect(store.save({ ...input, what: 'third' })).rejects.toThrow();
    expect(await store.list()).toHaveLength(2);
  });

  it('is told when another tab changes something', async () => {
    const factory = new IDBFactory();
    const listeners = new Set<() => void>();
    const channel = () => ({
      postMessage: () => listeners.forEach((l) => l()),
      addEventListener: (_: string, l: () => void) => listeners.add(l),
      removeEventListener: (_: string, l: () => void) => listeners.delete(l),
    });
    const mine = await browser(factory, null, { channel: channel() });
    const theirs = await browser(factory, null, { channel: channel() });
    const changed = jest.fn();
    const stop = mine.watch!(changed);
    await theirs.save(input);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(await mine.list()).toHaveLength(1);
    stop();
    await theirs.save(input);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('uses a database name that never changes', () => expect([DATABASE_NAME, EARLIER_KEY]).toEqual(['feelings-wheel', 'feelings-wheel.check-ins.v1']));
});
