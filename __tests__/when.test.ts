import { recentContext } from '../src/components/checkin/recentContext';
import { clampWhen, latestMinutes, partHasCome, partOf, startWhen, toDate } from '../src/components/checkin/when';
import { momentOf } from '../src/components/ui/TimeMark';
import type { CheckIn } from '../src/db/types';

const NOW = new Date(2026, 2, 10, 15, 20);

describe('when', () => {
  it('starts at this minute today and at midday on a past day', () => {
    expect(startWhen(null, NOW)).toEqual({ day: '2026-03-10', minutes: 15 * 60 + 20 });
    expect(startWhen('2026-03-01', NOW)).toEqual({ day: '2026-03-01', minutes: 12 * 60 });
  });

  it('never lands in the future', () => {
    expect(clampWhen({ day: '2026-03-10', minutes: 23 * 60 }, NOW)).toEqual({ day: '2026-03-10', minutes: 15 * 60 + 20 });
    expect(clampWhen({ day: '2027-01-01', minutes: 0 }, NOW).day).toBe('2026-03-10');
    expect(toDate(startWhen(null, NOW)).getTime()).toBeLessThanOrEqual(NOW.getTime());
  });

  it('holds at both ends of a day', () => {
    expect(clampWhen({ day: '2026-03-01', minutes: -1 }, NOW).minutes).toBe(0);
    expect(clampWhen({ day: '2026-03-01', minutes: 24 * 60 }, NOW).minutes).toBe(23 * 60 + 59);
    expect(latestMinutes('2026-03-10', new Date(2026, 2, 10, 0, 5))).toBe(5);
  });

  it('knows the parts of a day, and which have come', () => {
    expect([0, 719, 720, 1019, 1020, 1439].map(partOf)).toEqual([
      'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening',
    ]);
    expect(partHasCome('afternoon', '2026-03-10', NOW)).toBe(true);
    expect(partHasCome('evening', '2026-03-10', NOW)).toBe(false);
    expect(partHasCome('evening', '2026-03-09', NOW)).toBe(true);
  });

  // The tests run in US Central time (jest.global-setup.js), where 2:00 to 3:00 on
  // March 8, 2026 never happened.
  it('never offers an hour a clock change skips', () => {
    const now = new Date(2026, 2, 8, 3, 10);
    expect(clampWhen({ day: '2026-03-08', minutes: 150 }, now)).toEqual({ day: '2026-03-08', minutes: 119 });
    expect(clampWhen({ day: '2026-03-08', minutes: 150 }, now, 1)).toEqual({ day: '2026-03-08', minutes: 180 });
    const nine = toDate({ day: '2026-03-08', minutes: 9 * 60 });
    expect([nine.getDate(), nine.getHours(), nine.getMinutes()]).toEqual([8, 9, 0]);
  });
});

describe('momentOf', () => {
  it('follows the sky', () => {
    expect([2, 8, 13, 20].map((h) => momentOf(h * 60))).toEqual(['moon', 'sunrise', 'sun', 'moon']);
    expect(momentOf(12 * 60, true)).toBe('day');
  });
});

describe('recentContext', () => {
  const at = (who: string | null, where: string | null = null) => ({ who, where }) as CheckIn;

  it('lists each person and place once, newest first, at most four', () => {
    const list = [at('Sam', 'Home'), at('mom '), at(null), at('Mom'), at('sam', 'home'), at('A'), at('B'), at('C')];
    expect(recentContext(list)).toEqual({ who: ['Sam', 'mom', 'A', 'B'], where: ['Home'] });
  });

  it('leaves out long notes', () => {
    expect(recentContext([at('Everyone from the office and then some')]).who).toEqual([]);
  });
});
