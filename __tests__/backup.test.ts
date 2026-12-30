import { BackupFormatError, parseBackup, serializeBackup } from '../src/features/backup/backupFile';
import type { NewCheckIn } from '../src/domain/checkIn';
import { createSqliteStore } from '../src/storage/sqlite/sqliteStore';
import { sqliteDb } from './helpers/sqlite';

const NOW = new Date('2026-03-04T12:00:00.000Z');
const input: NewCheckIn = {
  direction: 'outside-in',
  entries: [
    { coreId: 'joy', nuanceId: 'joy.grateful', symptomId: null },
    { coreId: 'joy', nuanceId: null, symptomId: null },
    { coreId: null, nuanceId: null, symptomId: 'joy.grateful.warm-chest' },
  ],
  who: 'Sam',
  what: 'Una nota con acentos: ma\u00f1ana',
  where: null,
};

let n = 0;
const emptyStore = () => createSqliteStore(sqliteDb().db, () => `id-${++n}`);

async function history() {
  const store = emptyStore();
  await store.save({ ...input, createdAt: '2026-03-01T09:00:00.000Z' });
  await store.save({ ...input, createdAt: '2026-03-02T09:00:00.000Z', entries: [], who: null });
  return store;
}

it('brings every check-in back exactly as it was', async () => {
  const all = await (await history()).list();
  const empty = emptyStore();
  expect(await empty.restore(parseBackup(serializeBackup(all, NOW)))).toBe(2);
  expect(await empty.list()).toEqual(all);
});

it('adds only what is missing and leaves the rest as it is', async () => {
  const store = await history();
  const copy = parseBackup(serializeBackup(await store.list(), NOW));
  await store.update(copy[0].id, { who: 'Edited later' });
  const newer = await store.save(input);
  const extra = { ...copy[1], id: 'from-elsewhere' };
  expect(await store.restore([...copy, extra])).toBe(1);
  const after = await store.list();
  expect(after).toHaveLength(4);
  expect(after.find((c) => c.id === copy[0].id)?.who).toBe('Edited later');
  expect(after.some((c) => c.id === newer.id)).toBe(true);
  expect(await store.restore([...copy, extra])).toBe(0);
});

it('reads a check-in listed twice once', async () => {
  const [one] = await (await history()).list();
  expect(parseBackup(serializeBackup([one, one], NOW))).toEqual([one]);
});

const wrap = (checkIns: unknown, extra = {}) =>
  JSON.stringify({ app: 'feelings-wheel', version: 2, checkIns, ...extra });

it('reads a copy from the first version, where every entry had a feeling and a body signal', () => {
  const old = {
    id: 'a',
    createdAt: NOW.toISOString(),
    direction: 'inside-out',
    entries: [{ coreId: 'joy', nuanceId: 'joy.grateful', symptomId: 'joy.grateful.warm-chest' }],
    who: null,
    what: null,
    where: null,
  };
  expect(parseBackup(wrap([old], { version: 1 }))).toEqual([old]);
});

it('reads a file an editor saved with a mark at its start', () => {
  expect(parseBackup(`\uFEFF${wrap([])}`)).toEqual([]);
});

const refusal = (text: string): BackupFormatError => {
  try {
    parseBackup(text);
  } catch (cause) {
    if (cause instanceof BackupFormatError) return cause;
    throw cause;
  }
  throw new Error('It was read.');
};

it('tells a copy from a newer version apart from a damaged one', () => {
  expect(refusal(wrap([], { version: 3 })).newer).toBe(true);
  expect(refusal('hello').newer).toBe(false);
});

it.each([
  ['text that is not JSON', 'hello'],
  ['half a file', wrap([]).slice(0, 20)],
  ['an empty file', ''],
  ['JSON null', 'null'],
  ['another app', wrap([], { app: 'other' })],
  ['no list', wrap(undefined)],
  ['an empty slot', wrap([null])],
  ['a missing id', wrap([{ ...input, createdAt: NOW.toISOString() }])],
  ['a missing time', wrap([{ ...input, id: 'a' }])],
  ['a bad time', wrap([{ ...input, id: 'a', createdAt: 'yesterday' }])],
  ['nothing noted at all', wrap([{ ...input, id: 'a', createdAt: NOW.toISOString(), entries: [], what: null }])],
  ['an empty feeling', wrap([{ ...input, id: 'a', createdAt: NOW.toISOString(), entries: [null] }])],
  ['a note that is not text', wrap([{ ...input, id: 'a', createdAt: NOW.toISOString(), who: 5 }])],
])('refuses %s', (_name, text) => {
  expect(refusal(text).newer).toBe(false);
});
