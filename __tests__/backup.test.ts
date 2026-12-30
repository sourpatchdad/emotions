jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

import { BackupFormatError, parseBackup, serializeBackup } from '../src/features/backup/backupFile';
import { createMemoryDb } from '../src/storage/memoryDb';
import { listAll, restoreCheckIns, saveCheckIn, updateCheckIn } from '../src/storage/repository';
import type { NewCheckIn } from '../src/storage/types';

const NOW = new Date('2026-03-04T12:00:00.000Z');
const input: NewCheckIn = {
  direction: 'outside-in',
  entries: [
    { coreId: 'joy', nuanceId: 'joy.grateful', symptomId: 'joy.grateful.warm-chest' },
    { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'fear.anxious.shallow-breath' },
  ],
  who: 'Sam',
  what: 'Una nota con acentos: ma\u00f1ana',
  where: null,
};

async function history() {
  const db = createMemoryDb();
  await saveCheckIn(db, { ...input, createdAt: '2026-03-01T09:00:00.000Z' });
  await saveCheckIn(db, { ...input, createdAt: '2026-03-02T09:00:00.000Z', who: null });
  return db;
}

it('brings every check-in back exactly as it was', async () => {
  const all = await listAll(await history());
  const empty = createMemoryDb();
  expect(await restoreCheckIns(empty, parseBackup(serializeBackup(all, NOW)))).toBe(2);
  expect(await listAll(empty)).toEqual(all);
});

it('adds only what is missing and leaves the rest as it is', async () => {
  const db = await history();
  const copy = parseBackup(serializeBackup(await listAll(db), NOW));
  await updateCheckIn(db, copy[0].id, { who: 'Edited later' });
  const newer = await saveCheckIn(db, input);
  const extra = { ...copy[1], id: 'from-elsewhere' };
  expect(await restoreCheckIns(db, [...copy, extra])).toBe(1);
  const after = await listAll(db);
  expect(after).toHaveLength(4);
  expect(after.find((c) => c.id === copy[0].id)?.who).toBe('Edited later');
  expect(after.some((c) => c.id === newer.id)).toBe(true);
  expect(await restoreCheckIns(db, [...copy, extra])).toBe(0);
});

it('adds nothing when one check-in cannot be written', async () => {
  const copy = await listAll(await history());
  const db = createMemoryDb();
  await expect(restoreCheckIns(db, [copy[0], copy[1], copy[1]])).rejects.toThrow();
  expect(await listAll(db)).toEqual([]);
});

it('reads a check-in listed twice once', async () => {
  const [one] = await listAll(await history());
  expect(parseBackup(serializeBackup([one, one], NOW))).toEqual([one]);
});

const wrap = (checkIns: unknown, extra = {}) =>
  JSON.stringify({ app: 'feelings-wheel', version: 1, checkIns, ...extra });

it.each([
  ['text that is not JSON', 'hello'],
  ['an empty file', ''],
  ['JSON null', 'null'],
  ['another app', wrap([], { app: 'other' })],
  ['a newer format', wrap([], { version: 2 })],
  ['no list', wrap(undefined)],
  ['an empty slot', wrap([null])],
  ['a missing id', wrap([{ ...input, createdAt: NOW.toISOString() }])],
  ['a missing time', wrap([{ ...input, id: 'a' }])],
  ['a bad time', wrap([{ ...input, id: 'a', createdAt: 'yesterday' }])],
  ['no feelings', wrap([{ ...input, id: 'a', createdAt: NOW.toISOString(), entries: [] }])],
  ['an empty feeling', wrap([{ ...input, id: 'a', createdAt: NOW.toISOString(), entries: [null] }])],
  ['a note that is not text', wrap([{ ...input, id: 'a', createdAt: NOW.toISOString(), who: 5 }])],
])('refuses %s', (_name, text) => {
  expect(() => parseBackup(text)).toThrow(BackupFormatError);
});
