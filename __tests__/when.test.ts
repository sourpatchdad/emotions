import { recentContext } from '../src/components/checkin/recentContext';
import { clampWhen, latestMinutes, moveDay, moveTime, startWhen, toDate } from '../src/components/checkin/when';
import type { CheckIn } from '../src/db/types';

const NOW = new Date(2026, 2, 10, 15, 20);

describe('when', () => {
  it('starts at the last half hour today and at midday on a past day', () => {
    expect(startWhen(null, NOW)).toEqual({ day: '2026-03-10', minutes: 15 * 60 });
    expect(startWhen('2026-03-01', NOW)).toEqual({ day: '2026-03-01', minutes: 12 * 60 });
  });

  it('never lands in the future', () => {
    const late = { day: '2026-03-09', minutes: 23 * 60 };
    expect(moveDay(late, 1, NOW)).toEqual({ day: '2026-03-10', minutes: 15 * 60 });
    expect(moveDay(startWhen(null, NOW), 1, NOW).day).toBe('2026-03-10');
    expect(clampWhen({ day: '2027-01-01', minutes: 0 }, NOW).day).toBe('2026-03-10');
    expect(toDate(startWhen(null, NOW)).getTime()).toBeLessThanOrEqual(NOW.getTime());
  });

  it('holds at both ends of a day', () => {
    expect(moveTime({ day: '2026-03-01', minutes: 0 }, -1, NOW).minutes).toBe(0);
    expect(moveTime({ day: '2026-03-01', minutes: 23 * 60 + 30 }, 1, NOW).minutes).toBe(23 * 60 + 30);
    expect(latestMinutes('2026-03-10', new Date(2026, 2, 10, 0, 5))).toBe(0);
  });

  it('crosses months and keeps the clock time across a clock change', () => {
    expect(moveDay({ day: '2026-03-01', minutes: 60 }, -1, NOW).day).toBe('2026-02-28');
    const spring = toDate({ day: '2026-03-08', minutes: 9 * 60 });
    expect([spring.getDate(), spring.getHours(), spring.getMinutes()]).toEqual([8, 9, 0]);
  });

  // The tests run in US Central time (jest.global-setup.js), where 2:00 to 3:00 on
  // March 8, 2026 never happened.
  it('steps over the hour a clock change skips, in both directions', () => {
    const now = new Date(2026, 2, 8, 3, 10);
    const three = { day: '2026-03-08', minutes: 3 * 60 };
    const half = { day: '2026-03-08', minutes: 90 };
    expect(startWhen(null, now)).toEqual(three);
    expect(moveTime(three, -1, now)).toEqual(half);
    expect(moveTime(half, 1, now)).toEqual(three);
    expect(moveDay({ day: '2026-03-07', minutes: 150 }, 1, now)).toEqual(half);
    expect(toDate(moveTime(three, -1, now)).getTime()).toBeLessThan(now.getTime());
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
