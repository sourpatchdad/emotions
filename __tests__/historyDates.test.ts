import {
  dayKey,
  keyToDate,
  monthCells,
  shiftMonth,
  weekRange,
  weekStartFor,
} from '../src/components/history/dates';

describe('local calendar dates', () => {
  it.each([
    ['2024-01-31', 1, '2024-02-29'],
    ['2025-03-31', -1, '2025-02-28'],
    ['2025-12-15', 1, '2026-01-15'],
    ['2026-01-01', -1, '2025-12-01'],
  ] as const)('moves %s by %i month without spilling into another month', (key, delta, expected) => {
    expect(shiftMonth(key, delta)).toBe(expected);
  });

  it.each([
    ['en', '2026-03-08', '2026-03-08', '2026-03-14'],
    ['es', '2026-03-08', '2026-03-02', '2026-03-08'],
    ['en', '2026-11-01', '2026-11-01', '2026-11-07'],
    ['es', '2027-01-01', '2026-12-28', '2027-01-03'],
  ] as const)('uses the %s week containing %s', (lang, key, first, last) => {
    const { start, end } = weekRange(keyToDate(key), weekStartFor(lang));
    expect(dayKey(start)).toBe(first);
    expect(dayKey(end)).toBe(last);
    expect(start.getHours()).toBe(0);
    expect(end.getHours()).toBe(0);
  });

  it('includes the last day of a six-row month', () => {
    const cells = monthCells({ year: 2026, month: 7 }, 0);
    expect(cells).toHaveLength(42);
    expect(cells[5]).toBeNull();
    expect(cells[6]).toEqual(new Date(2026, 7, 1));
    expect(cells[36]).toEqual(new Date(2026, 7, 31));
    expect(cells[37]).toBeNull();
  });
});
