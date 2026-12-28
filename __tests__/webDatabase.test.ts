import { browserStore } from '../src/db/database.web';
import { createMemoryDb } from '../src/db/memoryDb';
import { deleteCheckIn, listAll, saveCheckIn } from '../src/db/repository';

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

it('starts empty when stored data is unreadable', async () => {
  globalThis.localStorage!.setItem('feelings-wheel.check-ins.v1', '{not json');
  expect(await listAll(createMemoryDb(browserStore))).toEqual([]);
});

it('keeps nothing from a check-in that failed to save', async () => {
  const db = createMemoryDb(browserStore);
  await expect(
    saveCheckIn(db, { ...input, entries: [entry, { ...entry }, { ...entry }, { ...entry }] }),
  ).rejects.toThrow();
  expect(await listAll(createMemoryDb(browserStore))).toEqual([]);
});
