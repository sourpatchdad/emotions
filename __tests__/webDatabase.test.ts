import { browserStore } from '../src/storage/database.web';
import { createMemoryDb } from '../src/storage/memoryDb';
import { deleteCheckIn, listAll, saveCheckIn } from '../src/storage/repository';

const KEY = 'feelings-wheel.check-ins.v1';
const entry = { coreId: 'joy', nuanceId: 'joy.grateful', symptomId: 'joy.grateful.warm-chest' };
const input = { direction: 'inside-out' as const, entries: [entry], who: 'Sam', what: null, where: null };

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

beforeEach(() => {
  (globalThis as { localStorage?: unknown }).localStorage = fakeStorage();
});

afterAll(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

it('keeps check-ins between visits in the browser', async () => {
  const first = createMemoryDb(browserStore);
  let n = 0;
  const saved = await saveCheckIn(first, input, { newId: () => `id-${++n}` });
  const reopened = createMemoryDb(browserStore);
  const all = await listAll(reopened);
  expect(all.map((c) => c.id)).toEqual([saved.id]);
  expect(all[0].who).toBe('Sam');
  await deleteCheckIn(reopened, saved.id);
  expect(await listAll(createMemoryDb(browserStore))).toEqual([]);
});

it('says so when stored data is unreadable, and never writes over it', async () => {
  const db = createMemoryDb(browserStore);
  await saveCheckIn(db, input, { newId: () => Math.random().toString() });
  const damaged = globalThis.localStorage!.getItem(KEY)!.slice(0, -9);
  globalThis.localStorage!.setItem(KEY, damaged);
  expect(() => createMemoryDb(browserStore)).toThrow();
  await expect(saveCheckIn(db, input, { newId: () => Math.random().toString() })).rejects.toThrow();
  expect(globalThis.localStorage!.getItem(KEY)).toBe(damaged);
});

// What browsers hold today. If this fails, an update would lose people's history: read the old
// shape as well as the new one, and leave this text as it is.
it('opens check-ins saved by the versions people already have', async () => {
  globalThis.localStorage!.setItem(
    KEY,
    '{"checkIns":[{"id":"a","created_at":"2026-12-01T14:00:00.000Z","direction":"inside-out","who":"Sam","what":"A walk","place":"Home"},' +
      '{"id":"b","created_at":"2026-12-29T18:00:00.000Z","direction":"outside-in","who":null,"what":null,"place":null,"all_day":1},' +
      '{"id":"c","created_at":"2026-11-02T18:00:00.000Z","direction":"inside-out","who":null,"what":null,"place":null,"all_day":0,"starred":1}],' +
      '"entries":[{"id":"a0","check_in_id":"a","position":0,"core_id":"joy","nuance_id":"joy.grateful","symptom_id":"joy.grateful.warm-chest"},' +
      '{"id":"b0","check_in_id":"b","position":0,"core_id":"fear","nuance_id":"fear.anxious","symptom_id":"fear.anxious.stomach-knot"},' +
      '{"id":"c0","check_in_id":"c","position":0,"core_id":"joy","nuance_id":"joy.grateful","symptom_id":"joy.grateful.warm-chest"}]}',
  );
  expect(await listAll(createMemoryDb(browserStore))).toEqual([
    {
      id: 'b', createdAt: '2026-12-29T18:00:00.000Z', allDay: true, direction: 'outside-in', who: null, what: null, where: null,
      entries: [{ coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'fear.anxious.stomach-knot' }],
    },
    {
      id: 'a', createdAt: '2026-12-01T14:00:00.000Z', direction: 'inside-out', who: 'Sam', what: 'A walk', where: 'Home',
      entries: [{ coreId: 'joy', nuanceId: 'joy.grateful', symptomId: 'joy.grateful.warm-chest' }],
    },
    {
      id: 'c', createdAt: '2026-11-02T18:00:00.000Z', starred: true, direction: 'inside-out', who: null, what: null, where: null,
      entries: [{ coreId: 'joy', nuanceId: 'joy.grateful', symptomId: 'joy.grateful.warm-chest' }],
    },
  ]);
});

it('keeps nothing from a check-in that failed to save', async () => {
  const db = createMemoryDb(browserStore);
  await expect(
    saveCheckIn(db, { ...input, entries: [entry, { ...entry }, { ...entry }, { ...entry }] }),
  ).rejects.toThrow();
  expect(await listAll(createMemoryDb(browserStore))).toEqual([]);
});

it('keeps what two open tabs save, instead of the last one winning', async () => {
  let n = 0;
  const newId = () => `tab-${++n}`;
  const one = createMemoryDb(browserStore);
  const two = createMemoryDb(browserStore);
  const a = await saveCheckIn(one, input, { newId });
  const b = await saveCheckIn(two, input, { newId });
  const c = await saveCheckIn(one, input, { newId });
  const ids = (await listAll(createMemoryDb(browserStore))).map((x) => x.id);
  expect(ids.sort()).toEqual([a.id, b.id, c.id].sort());
});

it('refuses a check-in the browser has no room for, and keeps the ones before it', async () => {
  let n = 0;
  const newId = () => `full-${++n}`;
  const db = createMemoryDb(browserStore);
  const kept = await saveCheckIn(db, input, { newId });
  const setItem = jest.spyOn(globalThis.localStorage!, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });
  await expect(saveCheckIn(db, input, { newId })).rejects.toThrow();
  await expect(deleteCheckIn(db, kept.id)).rejects.toThrow();
  setItem.mockRestore();
  expect((await listAll(db)).map((x) => x.id)).toEqual([kept.id]);
  expect((await listAll(createMemoryDb(browserStore))).map((x) => x.id)).toEqual([kept.id]);
});
