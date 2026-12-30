jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

import { parseBackup, serializeBackup } from '../src/features/backup/backupFile';
import { clampWhen, startWhen, toDate, whenOf } from '../src/features/checkin/when';
import { createMemoryDb, type MemoryTables } from '../src/storage/memoryDb';
import { listAll, saveCheckIn } from '../src/storage/repository';
import type { NewCheckIn } from '../src/storage/types';

const NOW = new Date(2026, 2, 10, 8, 20);
const input: NewCheckIn = {
  createdAt: '2026-03-03T18:00:00.000Z',
  allDay: true,
  direction: 'inside-out',
  entries: [{ coreId: 'joy', nuanceId: 'joy.excited', symptomId: 'joy.excited.racing-heart' }],
  who: null,
  what: null,
  where: null,
};

it('keeps the whole day while the day moves, and stores it at midday', () => {
  const today = { ...startWhen(null, NOW), allDay: true };
  const yesterday = clampWhen({ ...today, day: '2026-03-09' }, NOW);
  expect(yesterday).toEqual({ day: '2026-03-09', minutes: 8 * 60 + 20, allDay: true });
  expect(toDate(yesterday)).toEqual(new Date(2026, 2, 9, 12));
  expect(clampWhen({ day: '2026-03-10', minutes: 12 * 60 }, NOW).minutes).toBe(8 * 60 + 20);
});

it('reads the time of a saved check-in to the minute', () => {
  const createdAt = new Date(2026, 2, 9, 14, 17).toISOString();
  expect(whenOf({ createdAt })).toEqual({ day: '2026-03-09', minutes: 14 * 60 + 17 });
  expect(whenOf({ createdAt, allDay: true }).allDay).toBe(true);
});

it('survives storage and a saved copy', async () => {
  const db = createMemoryDb();
  const saved = await saveCheckIn(db, input);
  expect(saved.allDay).toBe(true);
  expect(await listAll(db)).toEqual([saved]);
  expect(parseBackup(serializeBackup([saved], NOW))).toEqual([saved]);
});

it('reads check-ins a browser kept from before whole days existed', async () => {
  const first = createMemoryDb();
  await saveCheckIn(first, { ...input, allDay: false });
  const old = JSON.parse(JSON.stringify(first.tables)) as MemoryTables;
  old.checkIns.forEach((c) => delete c.all_day);
  const [checkIn] = await listAll(createMemoryDb({ load: () => old, save: () => true }));
  expect(checkIn).not.toHaveProperty('allDay');
});
