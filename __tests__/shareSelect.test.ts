import type { CheckIn } from '../src/domain/checkIn';
import { feelingsOf, sensationsOf } from '../src/domain/checkIn';
import { daysOf, narrow, tallyFeelings } from '../src/features/sharing/select';
import { broad, checkIn, feels, senses } from './helpers/shared';

const at = (id: string, day: number, more: Partial<CheckIn>) => checkIn(id, new Date(2026, 11, day, 23, 30), more);
const LIST = [
  at('d', 21, { entries: [senses('body.tight-jaw')] }),
  at('c', 20, { entries: [feels('fear.worried')] }),
  at('b', 10, {
    starred: true,
    entries: [feels('joy.excited'), { coreId: 'anger', nuanceId: 'anger.frustrated', symptomId: 'anger.frustrated.clenched-jaw' }],
  }),
  at('a', 1, { entries: [broad('joy')] }),
];
const ids = (list: CheckIn[]) => list.map((c) => c.id);
const none = { starred: false, families: [] };

it('knows the days of each period', () => {
  const known = { today: '2026-12-29', weekStart: 0 as const, lastShared: '2026-12-14', chosen: { from: '2026-12-02', to: '2026-12-05' } };
  expect(daysOf('week', known)).toEqual({ from: '2026-12-27' });
  expect(daysOf('week', { ...known, weekStart: 1 })).toEqual({ from: '2026-12-28' });
  expect(daysOf('month', known)).toEqual({ from: '2026-12-01' });
  expect(daysOf('sinceLast', known)).toEqual({ from: '2026-12-14' });
  expect(daysOf('all', known)).toEqual({});
  expect(daysOf('dates', known)).toEqual({ from: '2026-12-02', to: '2026-12-05' });
});

it('keeps both ends of a period, by local day', () => {
  expect(ids(narrow(LIST, { from: '2026-12-01', to: '2026-12-10', ...none }, 'en'))).toEqual(['b', 'a']);
  expect(narrow(LIST, { from: '2026-12-11', to: '2026-12-19', ...none }, 'en')).toEqual([]);
  expect(ids(narrow(LIST, none, 'en'))).toEqual(['d', 'c', 'b', 'a']);
});

it('leaves a feeling that was not chosen out of what is shared, and keeps the body', () => {
  const joy = narrow(LIST, { starred: false, families: ['joy'] }, 'en');
  expect(ids(joy)).toEqual(['b', 'a']);
  expect(feelingsOf(joy[0])).toEqual(['joy.excited']);
  expect(sensationsOf(joy[0])).toEqual(['anger.frustrated.clenched-jaw']);
  expect(ids(narrow(LIST, { starred: false, families: ['joy', 'fear'] }, 'en'))).toEqual(['c', 'b', 'a']);
  expect(ids(narrow(LIST, { starred: true, families: [] }, 'en'))).toEqual(['b']);
  expect(narrow(LIST, { starred: true, families: ['fear'] }, 'en')).toEqual([]);
});

it('counts the check-ins each feeling is in', () => {
  expect(tallyFeelings([...LIST, at('e', 22, { entries: [feels('fear.worried')] })])[0]).toEqual({ id: 'fear.worried', count: 2 });
});
