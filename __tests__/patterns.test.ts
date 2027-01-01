import { feelingEntry, feelingsOf, sensationEntry, type CheckIn } from '../src/domain/checkIn';
import { SENSATIONS } from '../src/domain/vocabulary';
import { peoplePicture, placePicture } from '../src/features/patterns/around';
import { mostOf } from '../src/features/patterns/Often';
import { ZONES } from '../src/features/patterns/BodyWords';
import { BODY } from '../src/ui/art/bodyPlaces';
import { HIT_CLOSE } from '../src/theme';
import { NOTHING, byDay, dayFeelings, dayPartOf, filterOf, monthsOf, paintOf, placeOf, spotOf, tally, viewOf, bodyOf } from '../src/features/patterns/patterns';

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
const on = (day: number, words: string[] = [], rest: Partial<CheckIn> = {}, hour = 10) => checkIn(`2026-06-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00`, words, rest);
const view = (list: CheckIn[], open = {}, onDay: CheckIn[] = []) => viewOf(list, onDay, { ...NOTHING, ...open }, 'en');

describe('counting', () => {
  it('counts a feeling once per check-in, and a broad word as itself', () => {
    const twice = on(1, [], {
      entries: [
        { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'body.tight-chest' },
        { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'body.trembling' },
      ],
    });
    expect(tally([twice, on(1, ['fear']), on(2, ['fear.anxious'])], feelingsOf, 'en')).toEqual([['fear.anxious', 2], ['fear', 1]]);
  });

  it('counts a sensation saved under earlier ids as one', () => {
    const earlier = 'anger.frustrated.tense-shoulders';
    const all = [on(1, ['body.tense-shoulders']), on(2, [], { entries: [sensationEntry('body.tense-shoulders'), sensationEntry(earlier)] })];
    expect(tally(all, bodyOf, 'en')).toEqual([['body.tense-shoulders', 2]]);
  });

  it('puts ties in order of name, in the language on screen', () => {
    const all = [on(1, ['fear.overwhelmed']), on(1, ['joy.excited']), on(1, ['fear.anxious'])];
    expect(tally(all, feelingsOf, 'en').map(([id]) => id)).toEqual(['fear.anxious', 'joy.excited', 'fear.overwhelmed']);
  });

  it('sets whole days apart from the times of day', () => {
    expect([checkIn('2026-06-01T11:59'), checkIn('2026-06-01T12:00'), checkIn('2026-06-01T17:00'), checkIn('2026-06-01T12:00', [], { allDay: true })].map(dayPartOf)).toEqual(['morning', 'afternoon', 'evening', 'allDay']);
  });
});

describe('the body', () => {
  it('has a place for every sensation that is not felt all over', () => {
    for (const s of SENSATIONS) expect([s.id, spotOf(s.id) === null]).toEqual([s.id, s.area === 'body']);
  });

  it('points each word at the part of the body it names', () => {
    const at = (id: string) => [placeOf(id), spotOf(id)];
    for (const id of ['body.cold-hands', 'body.clenched-fists', 'body.restless-hands']) expect(at(id)).toEqual(['hands', 'hands']);
    for (const id of ['body.shallow-breathing', 'body.slow-breathing']) expect(at(id)).toEqual(['breath', 'breath']);
    expect(at('body.tight-throat')).toEqual(['throat', 'breath']);
    expect(at('body.tense-shoulders')).toEqual(['arms', 'arms']);
    expect(at('body.watery-eyes')).toEqual(['eyes', 'face']);
    expect(at('body.furrowed-brow')).toEqual(['brow', 'face']);
  });
  it('is colored by the feelings each place came with, and by none when there was none', () => {
    const list = [on(1, ['fear.anxious', 'body.tight-chest', 'body.racing-heart']), on(2, ['joy.grateful', 'body.warm-chest']), on(3, ['body.tight-jaw'])];
    expect(paintOf(list)).toEqual({ chest: ['fear.anxious', 'joy.grateful'], jaw: [] });
    expect(paintOf(list.slice(0, 1), 'fear.anxious')).toEqual({ chest: ['fear.anxious'] });
  });
});

it('gives every place on the body room for a finger, and none of another place', () => {
  const all = Object.entries(ZONES).flatMap(([spot, zones]) => zones.map(([left, top, width, height]) => ({ spot, left, top, right: left + width, bottom: top + height })));
  for (const a of all) {
    expect([a.spot, a.right - a.left >= HIT_CLOSE && a.bottom - a.top >= HIT_CLOSE, a.bottom <= BODY.height]).toEqual([a.spot, true, true]);
    for (const b of all) if (a !== b) expect([a.spot, b.spot, a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom]).toEqual([a.spot, b.spot, false]);
  }
});

describe('a day of the calendar', () => {
  const morning = on(1, ['fear.anxious', 'body.tight-chest'], {}, 8);
  const night = on(1, ['joy.grateful'], {}, 21);
  const day = [night, morning];

  it('has the feelings in the order they were saved', () => {
    expect(dayFeelings(day, NOTHING)).toEqual(['fear.anxious', 'joy.grateful']);
    expect(dayFeelings([on(1, ['body.trembling'])], NOTHING)).toEqual([]);
    expect(dayFeelings(undefined, NOTHING)).toBeNull();
  });

  it('is left out when it has no part in what is open', () => {
    expect(dayFeelings(day, { ...NOTHING, feeling: 'joy.grateful' })).toEqual(['joy.grateful']);
    expect(dayFeelings(day, { ...NOTHING, feeling: 'joy.grateful', spot: 'chest' })).toBeNull();
    expect(dayFeelings(day, { ...NOTHING, feeling: 'joy.playful' })).toBeNull();
    expect(dayFeelings(day, { ...NOTHING, spot: 'chest' })).toEqual(['fear.anxious', 'joy.grateful']);
    expect(dayFeelings(day, { ...NOTHING, spot: 'face' })).toBeNull();
  });

  it('is the day the clock showed', () => {
    expect([...byDay([checkIn('2026-06-02T00:00'), checkIn('2026-06-01T23:59')]).keys()]).toEqual(['2026-06-02', '2026-06-01']);
  });
});

describe('what is on the page', () => {
  const list = [
    on(9, ['fear.anxious', 'body.tight-chest', 'body.trembling']),
    on(8, ['fear.anxious', 'joy.grateful', 'body.tight-chest', 'body.tight-jaw']),
    on(7, ['fear.anxious']),
    on(6, ['joy.grateful', 'body.warm-chest']),
    on(5, [], { what: 'Only a note' }),
  ];

  it('says for a whole month what was felt where, from the top down, and lists nothing', () => {
    const { labels, listed, tops } = view(list);
    expect(listed).toEqual([]);
    expect(tops).toEqual(['fear.anxious', 'joy.grateful']);
    expect(labels.map((l) => [l.key, l.sensations, l.times])).toEqual([
      ['jaw', ['body.tight-jaw'], undefined],
      ['chest', ['body.tight-chest', 'body.warm-chest'], undefined],
      ['over', ['body.trembling'], undefined],
    ]);
  });

  it('counts each place out of the check-ins with a feeling', () => {
    const { labels, listed, paint } = view(list, { feeling: 'fear.anxious' });
    expect(listed).toHaveLength(3);
    expect(paint).toEqual({ jaw: ['fear.anxious'], chest: ['fear.anxious'], body: ['fear.anxious'] });
    expect(labels.map((l) => [l.key, l.times])).toEqual([['jaw', { n: 1, of: 3 }], ['chest', { n: 2, of: 3 }], ['body.trembling', { n: 1, of: 3 }]]);
  });

  it('narrows a feeling to a place without leaving it', () => {
    const { labels, listed } = view(list, { feeling: 'fear.anxious', spot: 'chest' });
    expect(listed.map((c) => c.id)).toEqual([list[0].id, list[1].id]);
    expect(labels).toEqual([{ key: 'body.tight-chest', at: 'chest', sensations: ['body.tight-chest'], feelings: [], times: { n: 2, of: 3 } }]);
  });

  it('says what each sensation of a place came with', () => {
    expect(view(list, { spot: 'chest' }).labels.map((l) => [l.key, l.feelings])).toEqual([
      ['body.tight-chest', ['fear.anxious', 'joy.grateful']],
      ['body.warm-chest', ['joy.grateful']],
    ]);
  });

  it('names each feeling of a day once, whatever it was felt with', () => {
    const day = [on(9, ['joy.grateful', 'body.warm-chest'], {}, 20), on(9, ['fear.anxious', 'body.tight-chest'], {}, 8), on(9, [], { what: 'A note' }, 7)];
    const { labels, listed } = view(list, { day: '2026-06-09' }, day);
    expect(listed).toEqual(day);
    expect(labels.map((l) => [l.at, l.sensations, l.feelings])).toEqual([
      ['chest', ['body.tight-chest', 'body.warm-chest'], []],
      [null, [], ['fear.anxious', 'joy.grateful']],
    ]);
    expect(view(list, { day: '2026-06-09', spot: 'face' }, day)).toMatchObject({ listed: [], labels: [], paint: {} });
  });

  it('names each place a check-in was felt at that place, and what is felt all over at none', () => {
    const day = [on(9, ['fear.anxious', 'body.tight-jaw', 'body.tight-chest', 'body.trembling'], {}, 20), on(9, ['joy.grateful', 'body.warm-chest'], {}, 8)];
    const { labels, paint } = view(list, { day: '2026-06-09' }, day);
    expect(labels.map((l) => [l.at, l.sensations, l.feelings])).toEqual([
      ['jaw', ['body.tight-jaw'], []],
      ['chest', ['body.warm-chest', 'body.tight-chest'], []],
      [null, ['body.trembling'], []],
      [null, [], ['joy.grateful', 'fear.anxious']],
    ]);
    // Every label stands beside a place that has color, and every place with color has one. All over is all of the body.
    expect(labels.filter((l) => l.sensations.length > 0).map((l) => l.at ?? 'body').sort()).toEqual(Object.keys(paint).sort());
    expect(view(list, { day: '2026-06-09', spot: 'chest' }, day).labels.map((l) => [l.at, l.sensations])).toEqual([['chest', ['body.warm-chest', 'body.tight-chest']], [null, []]]);
  });

  it.each(SENSATIONS.map((s) => s.id))('never points %s at a place where it was not felt', (id) => {
    const day = [on(9, ['body.tight-jaw', id])];
    for (const l of view(list, { day: '2026-06-09' }, day).labels) expect(l.sensations.map(placeOf)).toEqual(l.sensations.map(() => l.at));
  });

  it('keeps a note alone, and an empty month, from breaking anything', () => {
    expect(view([on(1, [], { what: 'A note' })])).toMatchObject({ labels: [], tops: [], tint: null });
    expect(view([])).toMatchObject({ labels: [], listed: [], tops: [], tint: null });
  });
});

it('offers the months with something saved, and this one, the oldest first', () => {
  expect(monthsOf([on(3), checkIn('2025-11-02T10:00'), checkIn('2026-04-02T10:00')], '2026-07-01')).toEqual(['2025-11', '2026-04', '2026-06', '2026-07']);
});

it('says when, where and who with only from the second time on', () => {
  const all = [on(3, [], { who: 'Sam and Ana', where: 'Home' }), on(2, [], { who: 'sam', where: 'Work' }, 20), on(1, [], { who: 'Lee' })];
  expect(mostOf(all, 'en')).toMatchObject({ part: { id: 'morning', count: 2 }, where: null, who: { name: 'Sam', count: 2 } });
  expect(mostOf(all.slice(0, 1), 'en')).toEqual({ part: null, where: null, who: null });
});

it.each([
  ['Home', 'home'], ['casa', 'home'], ['The office', 'work'], ['Starbucks café', 'cafe'], ['Jardín', 'garden'], ['The bus', 'train'],
  ['The park', 'outdoors'], ['Parking lot', 'somewhere'], ['Scarborough', 'somewhere'], ['Mars', 'somewhere'],
] as const)('gives %s the picture %s', (text, picture) => {
  expect(placePicture(text)).toBe(picture);
});

it.each([
  ['Mom', 'family'], ['mamá', 'family'], ['My boss', 'coworkers'], ['Alone', 'on-your-own'], ['Friends', 'group'], ['The dog', 'dog'], ['Sam', 'with-someone'], ['Catherine', 'with-someone'],
] as const)('gives %s the picture %s', (text, picture) => {
  expect(peoplePicture(text)).toBe(picture);
});

it('adds up 10,000 check-ins quickly enough to feel like a tap', () => {
  const all = Array.from({ length: 10000 }, (_, i) => checkIn(new Date(Date.UTC(2026, 5, 15) - i * 3_600_000).toISOString(), [...(i % 2 ? ['fear.anxious'] : []), ...(i % 4 ? [] : ['body.tense-shoulders'])]));
  const { listed, labels } = view(all, { spot: 'arms' });
  expect(listed).toHaveLength(2500);
  expect(labels[0].sensations).toEqual(['body.tense-shoulders']);
});

it('asks the journal for what is open', () => {
  const chest = [on(3, ['fear.anxious', 'body.tight-chest'])];
  const ask = (open: object, month: string | null = '2026-06', listed = chest) => filterOf(listed, month, { ...NOTHING, ...open });
  expect(ask({ day: '2026-06-03' })).toEqual({ from: '2026-06-03', to: '2026-06-03' });
  expect(ask({ feeling: 'fear.anxious' }, '2026-02')).toEqual({ feeling: 'fear.anxious', from: '2026-02-01', to: '2026-02-28' });
  expect(ask({ feeling: 'fear' }, null)).toEqual({ feeling: 'fear', broadOnly: true });
  expect(ask({ spot: 'chest' }, null)).toEqual({ sensation: 'body.tight-chest' });
  // Two sensations in one place are more than the journal can ask for, so it shows the whole month.
  expect(ask({ spot: 'chest' }, '2026-06', [...chest, on(4, ['body.warm-chest'])])).toEqual({ from: '2026-06-01', to: '2026-06-30' });
});
