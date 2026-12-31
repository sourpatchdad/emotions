import { FAMILIES } from '../src/domain/vocabulary';
import { wordsHeight } from '../src/features/checkin/fit';
import { familyArc, fanFor, placesOf, ringsAt, wheelLayout, wheelWords, type Ring } from '../src/features/wheel/wheelGeometry';
import { labelFloor, planLabel, readsAlongRadius, textWidth } from '../src/features/wheel/wheelLabels';

// Real windows: width, height, top and bottom safe areas.
const WINDOWS = [
  [320, 568, 20, 0], [360, 640, 24, 0], [360, 800, 24, 0], [375, 667, 20, 0], [390, 844, 47, 34], [393, 852, 59, 34],
  [402, 874, 62, 34], [430, 932, 59, 34], [440, 956, 62, 34],
  // The same phones in a browser that keeps its bars.
  [320, 454, 0, 0], [360, 512, 0, 0], [375, 553, 0, 0], [390, 664, 0, 0], [393, 660, 0, 0], [402, 714, 0, 0], [430, 740, 0, 0],
  [768, 1024, 24, 20], [1024, 768, 24, 20], [1280, 720, 0, 0], [1920, 1080, 0, 0],
] as const;
const TAB_BAR = 49;
/** The wheel at the size the check-in screen gives it. */
function wheelAt([w, h, top, bottom]: readonly number[]) {
  const available = h - top - bottom - TAB_BAR;
  return wheelLayout(w, available, wordsHeight(available, 1));
}
const SIZE: Record<Ring, number> = { family: 16, feeling: 14, body: 13 };
const NONE: ReadonlySet<string> = new Set();

/** Words that do not fit, or that would have to turn. */
function misfits(lang: 'en' | 'es', [w, h, top, bottom]: readonly number[], open: number | null, picked = NONE): string[] {
  const { scale } = wheelAt([w, h, top, bottom]);
  const words = wheelWords(lang);
  const sizes = ringsAt(scale)[open === null ? 'whole' : 'open'];
  const fan = fanFor(open === null ? 0 : words.feeling.filter((s) => s.family === open).length, { width: w, scale }).arc;
  const rings: Ring[] = open === null ? ['family', 'feeling', 'body'] : ['family', 'feeling'];
  return rings.flatMap((ring) =>
    placesOf(words, ring, { open, picked, fan }).flatMap(({ a0, a1, shown }, i) => {
      if (!shown) return [];
      const plan = planLabel({
        name: words[ring][i].name,
        strong: ring === 'family',
        rIn: sizes[ring][0],
        rOut: sizes[ring][1],
        aStart: a0,
        aEnd: a1,
        size: (open !== null && ring === 'feeling' ? 16 : SIZE[ring]) / scale,
        minSize: labelFloor(scale) / scale,
        radialOnly: readsAlongRadius(ring),
      });
      if (!plan) return [words[ring][i].name];
      if (plan.kind !== (ring === 'family' ? 'arc' : 'radial')) return [`${words[ring][i].name} turned`];
      // Only several picks that crowd one family may take a word under the floor.
      return plan.size * scale < labelFloor(scale) - 0.01 && picked.size < 5 ? [`${words[ring][i].name} too small`] : [];
    }),
  );
}

/** The least a browser with bars or a phone on its side makes of the wheel, up to where the usual rings take over. */
it.each(['en', 'es'] as const)('every word fits the rings of a small wheel at any of its sizes, in %s', (lang) => {
  for (let w = 320; w <= 372; w += 4) expect(misfits(lang, [w, 454, 0, 0], null).concat(FAMILIES.flatMap((_, i) => misfits(lang, [w, 454, 0, 0], i)))).toEqual([]);
});

it('measures text from the real font widths', () => {
  expect(textWidth('Joy', 10)).toBeGreaterThan(10);
  expect(textWidth('Disappointed', 10)).toBeGreaterThan(textWidth('Joy', 10));
  expect(textWidth('Joy', 10, true)).toBeGreaterThan(textWidth('Joy', 10));
});

describe.each(['en', 'es'] as const)('labels in %s', (lang) => {
  it.each(WINDOWS)('all fit on the whole wheel at %i by %i', (...window) => {
    expect(misfits(lang, window, null)).toEqual([]);
  });

  it.each(WINDOWS)('all fit on every opened family at %i by %i', (...window) => {
    expect(FAMILIES.flatMap((_, i) => misfits(lang, window, i))).toEqual([]);
  });

  it.each(WINDOWS)('still fit with five picks in one family at %i by %i', (...window) => {
    // Picks that are not among the familiar ones make room for themselves.
    const extra = FAMILIES.map((f) => new Set(wheelWords(lang).feeling.filter((s) => FAMILIES[s.family].id === f.id).slice(-5).map((s) => s.id)));
    expect(extra.flatMap((picked) => misfits(lang, window, null, picked))).toEqual([]);
  });
});

describe('the dial', () => {
  const words = wheelWords('en');
  it('fills every ring exactly once', () => {
    for (const ring of ['family', 'feeling', 'body'] as const) {
      const places = placesOf(words, ring, { open: null, picked: NONE, fan: [45, 135] }).filter((p) => p.shown);
      expect(places.reduce((sum, p) => sum + p.a1 - p.a0, 0)).toBeCloseTo(360);
    }
  });

  it.each([null, 0, 5])('runs every edge between families through the feelings and the body (open: %s)', (open) => {
    const edges = (ring: 'feeling' | 'body') => {
      const places = placesOf(words, ring, { open, picked: NONE, fan: [45, 135] });
      return FAMILIES.map((_, f) => {
        const mine = places.filter((_, i) => words[ring][i].family === f);
        return [Math.min(...mine.map((x) => x.a0)), Math.max(...mine.map((x) => x.a1))].map((x) => Math.round(x * 100) / 100);
      });
    };
    expect(edges('body')).toEqual(edges('feeling'));
    if (open === null) expect(edges('body')).toEqual(FAMILIES.map((_, f) => familyArc(f)));
  });

  it('keeps more paper under the body ring than between the families and their feelings', () => {
    for (const scale of [0.5, 1]) {
      const { family, feeling, body } = ringsAt(scale).whole;
      expect(body[0] - feeling[1]).toBeGreaterThanOrEqual(2 * (feeling[0] - family[1]));
    }
  });

  it('opens a family across the fan and leaves its words in order', () => {
    const places = placesOf(words, 'feeling', { open: 0, picked: NONE, fan: [45, 135] });
    const mine = places.filter((p) => p.shown);
    expect(mine).toHaveLength(words.feeling.filter((s) => s.family === 0).length);
    expect(Math.max(...mine.map((p) => p.a1))).toBeCloseTo(135);
    expect(Math.min(...mine.map((p) => p.a0))).toBeCloseTo(45);
    expect(mine.map((p) => p.a0)).toEqual([...mine.map((p) => p.a0)].sort((a, b) => b - a));
  });

  it('gives a waiting feeling no width, so it cannot be tapped by accident', () => {
    const places = placesOf(words, 'feeling', { open: null, picked: NONE, fan: [45, 135] });
    expect(places.filter((p) => !p.shown && p.a1 !== p.a0)).toEqual([]);
  });

  it('puts the first family at the top', () => expect((familyArc(0)[0] + familyArc(0)[1]) / 2).toBe(90));

  it.each(WINDOWS)('leaves every opened feeling wide enough for a finger at %i by %i', (w, h, top, bottom) => {
    const { scale } = wheelAt([w, h, top, bottom]);
    FAMILIES.forEach((_, i) => {
      const { arc: fan, slack } = fanFor(words.feeling.filter((s) => s.family === i).length, { width: w, scale });
      const mine = placesOf(words, 'feeling', { open: i, picked: NONE, fan }).filter((x) => x.shown);
      const across = (((mine[0].a1 - mine[0].a0) * Math.PI) / 180) * ((ringsAt(scale).open.feeling[0] + ringsAt(scale).open.feeling[1]) / 2) * scale;
      expect(across).toBeGreaterThanOrEqual(w < 350 ? 43.9 : 32);
      // Only a narrow window has words past its edge.
      if (w >= 350) expect(slack).toBe(0);
    });
  });
});
