import { applyFilter, isFiltered, onlyTyped, type Filter } from '../src/domain/filter';
import { made } from './helpers/screen';

const on = (day: number, hour = 9) => new Date(2026, 5, day, hour);
const feeling = (id: string) => ({ coreId: id.split('.')[0], nuanceId: id.includes('.') ? id : null, symptomId: null });
const body = (id: string) => ({ coreId: null, nuanceId: null, symptomId: id });

const all = [
  made('walk', on(10, 19), { entries: [feeling('joy.grateful')], who: 'Mom', where: 'Home', what: 'Llamé a Mamá', starred: true }),
  made('work', on(9), { entries: [feeling('fear.anxious'), feeling('joy.proud'), body('body.tight-chest')], who: 'Sam, Lee', where: 'Work' }),
  made('old', on(8, 14), { entries: [{ coreId: 'fear', nuanceId: 'fear.worried', symptomId: 'fear.worried.clenched-jaw' }] }),
  made('broad', on(7), { entries: [feeling('joy')], allDay: true }),
  made('note', on(6, 22), { entries: [], what: 'Nothing to name' }),
];
const ids = (f: Filter, lang: 'en' | 'es' = 'en') => applyFilter(all, f, lang).map((c) => c.id);

it('lets everything through when nothing is set', () => {
  expect(ids({})).toHaveLength(5);
  expect(isFiltered({ query: '', starred: false, who: undefined })).toBe(false);
  expect(isFiltered({ starred: true })).toBe(true);
});

it.each<[string, Filter, string[]]>([
  ['a feeling', { feeling: 'joy.grateful' }, ['walk']],
  ['a whole family', { feeling: 'joy' }, ['walk', 'work', 'broad']],
  ['only the broad word', { feeling: 'joy', broadOnly: true }, ['broad']],
  ['two feelings together', { feeling: 'joy.proud', alsoFeeling: 'fear.anxious' }, ['work']],
  ['a sensation', { sensation: 'body.tight-chest' }, ['work']],
  ['a sensation saved under an earlier id', { sensation: 'body.tight-jaw' }, ['old']],
  ['one of two people', { who: 'lee' }, ['work']],
  ['a place', { where: 'home' }, ['walk']],
  ['starred', { starred: true }, ['walk']],
  ['days, both ends included', { from: '2026-06-07', to: '2026-06-09' }, ['work', 'old', 'broad']],
  ['a part of the day', { part: 'afternoon' }, ['old']],
  ['the whole day', { part: 'allDay' }, ['broad']],
  ['everything at once', { feeling: 'joy', from: '2026-06-08', starred: true, query: 'mam' }, ['walk']],
])('narrows to %s', (_, filter, expected) => {
  expect(ids(filter)).toEqual(expected);
});

describe('search', () => {
  it('finds notes, people, places, feelings and sensations, whatever the accents', () => {
    expect(ids({ query: 'mama' })).toEqual(['walk']);
    expect(ids({ query: 'SAM' })).toEqual(['work']);
    expect(ids({ query: 'tight chest' })).toEqual(['work']);
    expect(ids({ query: 'anx work' })).toEqual(['work']);
  });
  it('looks through the names in the language on screen', () => {
    expect(ids({ query: 'gratitud' }, 'es')).toEqual(['walk']);
    expect(ids({ query: 'gratitud' }, 'en')).toEqual([]);
  });
  it('finds nothing for a word that is not there', () => expect(ids({ query: 'zebra' })).toEqual([]));
});

it('narrows 10,000 check-ins to the right ones', () => {
  const many = Array.from({ length: 10_000 }, (_, i) => made(String(i), new Date(2026, 0, 1, 0, i), { who: i % 100 === 0 ? 'Sam' : 'Lee' }));
  expect(applyFilter(many, { query: 'sam', feeling: 'joy' }, 'en')).toHaveLength(100);
});

it('tells typing from anything tapped, so only typing may show a moment later', () => {
  const was: Filter = { query: 'sa', feeling: 'joy' };
  expect(onlyTyped({ ...was, query: 'sam' }, was)).toBe(true);
  expect(onlyTyped({ query: undefined, feeling: 'joy' }, was)).toBe(true);
  expect(onlyTyped({ ...was, starred: true }, was)).toBe(false);
  expect(onlyTyped({ query: 'sa' }, was)).toBe(false);
  expect(onlyTyped({}, { feeling: 'joy.grateful' })).toBe(false);
});
