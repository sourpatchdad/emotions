import type { CheckIn } from '../src/storage/types';
import { coreCounts, monthGroups, mostNamed } from '../src/features/journal/monthSummary';

function checkIn(id: string, nuances: string[]): CheckIn {
  return {
    id,
    createdAt: '2026-03-03T10:00:00.000Z',
    direction: 'inside-out',
    entries: nuances.map((n) => ({ coreId: n.split('.')[0], nuanceId: n, symptomId: `${n}.x` })),
    who: null,
    what: null,
    where: null,
  };
}

describe('monthGroups', () => {
  it('keeps only days in the month, newest day first', () => {
    const byDay = new Map<string, CheckIn[]>([
      ['2026-03-02', [checkIn('a', ['joy.calm'])]],
      ['2026-02-28', [checkIn('b', ['joy.calm'])]],
      ['2026-03-15', [checkIn('c', ['joy.calm']), checkIn('d', ['joy.calm'])]],
      ['2025-03-20', [checkIn('e', ['joy.calm'])]],
    ]);
    const groups = monthGroups(byDay, { year: 2026, month: 2 });
    expect(groups.map((g) => g.key)).toEqual(['2026-03-15', '2026-03-02']);
    expect(groups[0].checkIns.map((c) => c.id)).toEqual(['c', 'd']);
  });

  it('returns nothing for an empty month', () => {
    expect(monthGroups(new Map(), { year: 2026, month: 0 })).toEqual([]);
  });
});

describe('mostNamed', () => {
  it('counts every feeling named, most first, at most three', () => {
    const list = [
      checkIn('1', ['fear.anxious', 'joy.grateful']),
      checkIn('2', ['joy.grateful']),
      checkIn('3', ['sad.tired', 'fear.anxious']),
      checkIn('4', ['joy.grateful', 'anger.annoyed']),
      checkIn('5', ['sad.tired']),
    ];
    expect(mostNamed(list)).toEqual([
      { nuanceId: 'joy.grateful', count: 3 },
      { nuanceId: 'fear.anxious', count: 2 },
      { nuanceId: 'sad.tired', count: 2 },
    ]);
  });

  it('breaks ties by first appearance in the newest-first list', () => {
    const list = [checkIn('1', ['sad.tired']), checkIn('2', ['joy.calm'])];
    expect(mostNamed(list).map((n) => n.nuanceId)).toEqual(['sad.tired', 'joy.calm']);
  });
});

describe('coreCounts', () => {
  it("counts each core emotion in the wheel's order, not by size", () => {
    const list = [
      checkIn('1', ['sadness.lonely', 'fear.anxious']),
      checkIn('2', ['sadness.lonely', 'joy.calm']),
      checkIn('3', ['sadness.tired']),
    ];
    expect(coreCounts(list)).toEqual([
      { coreId: 'joy', count: 1, checkIns: 1 },
      { coreId: 'fear', count: 1, checkIns: 1 },
      { coreId: 'sadness', count: 3, checkIns: 3 },
    ]);
  });

  it('counts a check-in once however many of its feelings share a core', () => {
    expect(coreCounts([checkIn('1', ['joy.calm', 'joy.playful'])])).toEqual([{ coreId: 'joy', count: 2, checkIns: 1 }]);
  });

  it('returns nothing without check-ins', () => {
    expect(coreCounts([])).toEqual([]);
  });
});
