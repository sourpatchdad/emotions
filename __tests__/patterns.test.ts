import { feelingEntry, sensationEntry, type CheckIn } from '../src/domain/checkIn';
import { matches } from '../src/domain/filter';
import { patternsOf, spanOf } from '../src/features/patterns/patterns';

const TODAY = '2026-06-15';
let made = 0;

/** A made-up check-in. `at` is local time, as the person's clock showed it. */
function checkIn(at: string, words: string[] = [], rest: Partial<CheckIn> = {}): CheckIn {
  return {
    id: String(++made),
    createdAt: new Date(at).toISOString(),
    direction: 'inside-out',
    entries: words.map((id) => (id.startsWith('body.') ? sensationEntry(id) : feelingEntry(id))),
    who: null,
    what: null,
    where: null,
    ...rest,
  };
}
const today = (words: string[] = [], rest: Partial<CheckIn> = {}) => checkIn(`${TODAY}T10:00`, words, rest);
const brief = (words: { id: string; count: number }[]) => words.map((w) => [w.id, w.count]);

describe('ranges', () => {
  it.each([
    ['7', '2026-06-09', '2026-06-08'],
    ['30', '2026-05-17', '2026-05-16'],
    ['90', '2026-03-18', '2026-03-17'],
  ] as const)('starts the last %s days at local midnight', (range, first, before) => {
    const all = [checkIn(`${TODAY}T23:59:59`), checkIn(`${first}T00:00`), checkIn(`${before}T23:59:59`)];
    expect(spanOf(range, TODAY)).toEqual({ from: first, to: TODAY });
    expect(patternsOf(all, range, TODAY, 'en')).toMatchObject({ checkIns: 2, days: 2 });
  });

  it('counts days across a clock change', () => {
    // Clocks in the test time zone moved ahead on March 8, 2026.
    const all = [checkIn('2026-03-09T00:00'), checkIn('2026-03-03T00:00'), checkIn('2026-03-02T23:59')];
    expect(patternsOf(all, '7', '2026-03-09', 'en').checkIns).toBe(2);
  });

  it('takes everything for all time, and counts a day once', () => {
    const all = [today(), today(), checkIn('2019-01-01T08:00')];
    expect(spanOf('all', TODAY)).toEqual({});
    expect(patternsOf(all, 'all', TODAY, 'en')).toMatchObject({ checkIns: 3, days: 2 });
  });
});

describe('words', () => {
  it('counts a feeling once per check-in, and a broad word as itself', () => {
    const twice = today([], {
      entries: [
        { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'body.tight-chest' },
        { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'body.trembling' },
      ],
    });
    const found = patternsOf([twice, today(['fear']), today(['fear.anxious'])], '7', TODAY, 'en');
    expect(brief(found.feelings)).toEqual([['fear.anxious', 2], ['fear', 1]]);
  });

  it('counts a sensation saved under earlier ids as one', () => {
    const earlier = 'anger.frustrated.tense-shoulders';
    const all = [
      today(['body.tense-shoulders']),
      today([], { entries: [{ coreId: 'anger', nuanceId: 'anger.frustrated', symptomId: earlier }] }),
      today([], { entries: [sensationEntry('body.tense-shoulders'), sensationEntry(earlier)] }),
    ];
    const found = patternsOf(all, '7', TODAY, 'en');
    expect(found.sensations).toEqual([{ id: 'body.tense-shoulders', kind: 'sensation', name: 'Tense shoulders', count: 3 }]);
  });

  it('puts ties in order of name, in the language on screen', () => {
    const all = [today(['fear.overwhelmed']), today(['joy.excited']), today(['fear.anxious'])];
    const names = (lang: 'en' | 'es') => patternsOf(all, '7', TODAY, lang).feelings.map((w) => w.name);
    expect(names('en')).toEqual(['Anxious', 'Excited', 'Overwhelmed']);
    expect(names('es')).toEqual([...names('es')].sort(new Intl.Collator('es').compare));
  });

  it('keeps note-only and sensation-only check-ins in the totals', () => {
    const all = [today([], { what: 'A long day' }), today(['body.trembling']), today(['fear.anxious'])];
    const found = patternsOf(all, '7', TODAY, 'en');
    expect(found).toMatchObject({ checkIns: 3, days: 1, few: false, together: [], inBody: [] });
    expect(found.parts).toEqual([{ part: 'morning', count: 3 }]);
  });

  it('lists what is new only when something was recorded before the range', () => {
    const now = [today(['fear.anxious', 'body.tense-shoulders']), today(['joy.excited', 'body.trembling'])];
    const before = checkIn('2026-01-01T08:00', [], {
      entries: [{ coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'anger.frustrated.tense-shoulders' }],
    });
    expect(patternsOf(now, '7', TODAY, 'en').firsts).toEqual([]);
    expect(patternsOf([...now, before], 'all', TODAY, 'en').firsts).toEqual([]);
    expect(brief(patternsOf([...now, before], '7', TODAY, 'en').firsts)).toEqual([['joy.excited', 1], ['body.trembling', 1]]);
  });
});

describe('recorded together', () => {
  const both = ['fear.overwhelmed', 'body.tense-shoulders'];

  it('counts a sensation out of the check-ins with the feeling', () => {
    const all = [...Array.from({ length: 5 }, () => today(both)), today(['fear.overwhelmed']), today(['fear.overwhelmed']), today(['body.tense-shoulders'])];
    const { inBody } = patternsOf(all, '7', TODAY, 'en');
    expect(inBody).toHaveLength(1);
    expect(inBody[0]).toMatchObject({ given: { id: 'fear.overwhelmed' }, other: { id: 'body.tense-shoulders' }, count: 5, total: 7 });
  });

  it('leaves out anything under three, and anything outside the range', () => {
    const all = [today(both), today(both), checkIn('2026-01-01T08:00', both)];
    expect(patternsOf(all, '7', TODAY, 'en').inBody).toEqual([]);
    expect(patternsOf(all, 'all', TODAY, 'en').inBody).toHaveLength(1);
  });

  it('tells two feelings once, from the one recorded less, whatever order they were picked in', () => {
    const all = [
      today(['joy.excited', 'fear.anxious']),
      today(['fear.anxious', 'joy.excited']),
      today(['joy.excited', 'fear.anxious']),
      today(['fear.anxious']),
      today(['fear.anxious']),
      today(['joy.excited']),
    ];
    const { together } = patternsOf(all, '7', TODAY, 'en');
    expect(together).toHaveLength(1);
    expect(together[0]).toMatchObject({ given: { id: 'joy.excited' }, other: { id: 'fear.anxious' }, count: 3, total: 4 });
  });
});

it('sets whole days apart from the times of day', () => {
  const all = [
    checkIn(`${TODAY}T11:59`),
    checkIn(`${TODAY}T12:00`, [], { allDay: true }),
    checkIn(`${TODAY}T12:00`),
    checkIn(`${TODAY}T17:00`),
    checkIn(`${TODAY}T23:59`),
  ];
  expect(patternsOf(all, '7', TODAY, 'en').parts).toEqual([
    { part: 'morning', count: 1 },
    { part: 'afternoon', count: 1 },
    { part: 'evening', count: 2 },
    { part: 'allDay', count: 1 },
  ]);
});

it('counts people and places from three check-ins on, most first, and stars', () => {
  const all = [
    today([], { who: 'Sam and Ana', where: 'Home', starred: true }),
    today([], { who: 'sam, Ana', where: 'home' }),
    today([], { who: 'Sam, Ana, Lee', where: 'Work' }),
    today([], { who: 'Sam' }),
  ];
  const found = patternsOf(all, '7', TODAY, 'en');
  expect(found.people.map((m) => [m.key, m.count])).toEqual([['sam', 4], ['ana', 3]]);
  expect(found.places).toEqual([]);
  expect(found.starred).toBe(1);
});

it('knows when there are too few check-ins', () => {
  expect(patternsOf([], '7', TODAY, 'en')).toMatchObject({ checkIns: 0, days: 0, few: true, feelings: [], parts: [] });
  expect(patternsOf([today(), today()], '7', TODAY, 'en').few).toBe(true);
  expect(patternsOf([today(), today(), today()], '7', TODAY, 'en').few).toBe(false);
});

it('adds up 10,000 check-ins, and agrees with the journal', () => {
  const start = new Date(`${TODAY}T20:00`).getTime();
  const all = Array.from({ length: 10000 }, (_, i) =>
    checkIn(
      new Date(start - i * 3_600_000).toISOString(),
      [...(i % 2 === 0 ? ['fear.anxious'] : []), ...(i % 5 === 0 ? ['joy.excited'] : []), ...(i % 4 === 0 ? ['body.tense-shoulders'] : [])],
      { what: 'Made up', ...(i % 100 === 0 ? { starred: true } : {}) },
    ),
  );
  const found = patternsOf(all, 'all', TODAY, 'en');
  expect(found).toMatchObject({ checkIns: 10000, starred: 100 });
  expect(brief(found.feelings)).toEqual([['fear.anxious', 5000], ['joy.excited', 2000]]);
  expect(brief(found.sensations)).toEqual([['body.tense-shoulders', 2500]]);
  expect(found.together.map((x) => [x.given.id, x.count, x.total])).toEqual([['joy.excited', 1000, 2000]]);
  expect(found.inBody.map((x) => [x.given.id, x.count, x.total])).toEqual([['fear.anxious', 2500, 5000], ['joy.excited', 500, 2000]]);
  expect(found.parts.reduce((sum, x) => sum + x.count, 0)).toBe(10000);

  const month = patternsOf(all, '30', TODAY, 'en');
  const inJournal = (more: object) => all.filter((c) => matches(c, { ...spanOf('30', TODAY), ...more }, 'en')).length;
  expect(month.checkIns).toBe(inJournal({}));
  expect(month.inBody[0].count).toBe(inJournal({ feeling: 'fear.anxious', sensation: 'body.tense-shoulders' }));
  for (const { part, count } of month.parts) expect(count).toBe(inJournal({ part }));
});
