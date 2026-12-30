import { parseBackup, serializeBackup } from '../src/features/backup/backupFile';
import { normalizeCheckIn } from '../src/domain/checkIn';
import { clampWhen, startWhen, toDate, whenOf } from '../src/domain/when';

const NOW = new Date(2026, 2, 10, 8, 20);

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

it('survives a saved copy', () => {
  const saved = normalizeCheckIn(
    { createdAt: '2026-03-03T18:00:00.000Z', allDay: true, direction: 'inside-out', entries: [], who: null, what: 'Slow day', where: null },
    'a',
    NOW,
  );
  expect(saved.allDay).toBe(true);
  expect(parseBackup(serializeBackup([saved], NOW))).toEqual([saved]);
});
