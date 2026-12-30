import { buildSegments, getRingLayout, wheelLayout, type SegmentData } from '../src/features/wheel/EmotionWheel';
import { labelFloor, planLabel, readsAlongRadius, textWidth, visibleArc } from '../src/features/wheel/wheelLabels';
import { getEmotions } from '../src/domain/vocabulary/lookup';
import type { Direction, Ring, Stage } from '../src/domain/types';

// Real phone windows: width, height, top and bottom safe-area insets.
const PHONES = [
  { name: '320x568', w: 320, h: 568, top: 20, bottom: 0 },
  { name: '320x693', w: 320, h: 693, top: 62, bottom: 34 },
  { name: '360x640', w: 360, h: 640, top: 24, bottom: 0 },
  { name: '375x667', w: 375, h: 667, top: 20, bottom: 0 },
  { name: '390x844', w: 390, h: 844, top: 47, bottom: 34 },
  { name: '430x932', w: 430, h: 932, top: 59, bottom: 34 },
];
const TAB_BAR = 49;
const BASE: Record<Ring, number> = { core: 16, nuance: 14, symptom: 12 };

function scaleFor(p: (typeof PHONES)[number]): { scale: number; halfWidth: number } {
  const { width, scale } = wheelLayout(p.w, p.h - p.top - p.bottom - TAB_BAR);
  return { scale, halfWidth: width / 2 / scale };
}

function check(segs: SegmentData[], ring: Ring, radii: [number, number], scale: number): string[] {
  const missing: string[] = [];
  for (const s of segs) {
    const plan = planLabel({
      name: s.name,
      strong: ring === 'core',
      rIn: radii[0],
      rOut: radii[1],
      aStart: s.aStart,
      aEnd: s.aEnd,
      size: BASE[ring] / scale,
      minSize: labelFloor(scale) / scale,
      radialOnly: readsAlongRadius(ring),
    });
    if (!plan) missing.push(`${ring}:${s.name}`);
    else if (plan.kind !== (ring === 'core' ? 'arc' : 'radial')) missing.push(`${ring}:${s.name} turned`);
  }
  return missing;
}

describe('wheel labels', () => {
  it('measures text from the real font widths', () => {
    expect(textWidth('Joy', 10)).toBeGreaterThan(10);
    expect(textWidth('Disappointed', 10)).toBeGreaterThan(textWidth('Joy', 10));
    expect(textWidth('Joy', 10, true)).toBeGreaterThan(textWidth('Joy', 10));
  });

  // Outer labels keep one direction on the dial, so nothing turns over while it
  // spins. That works because the wheel runs off both sides of a phone: a label
  // is off screen long before it leans far enough past upright to be hard to read.
  it.each(PHONES)('never shows an outer label leaning far past upright on $name', (phone) => {
    const { halfWidth } = scaleFor(phone);
    for (const [stage, direction] of [['core', 'inside-out'], ['symptom', 'outside-in']] as [Stage, Direction][]) {
      const [rIn, rOut] = getRingLayout(stage, direction).symptom;
      const lean = (Math.asin(Math.min(1, halfWidth / ((rIn + rOut) / 2))) * 180) / Math.PI;
      expect(lean).toBeLessThanOrEqual(45);
    }
  });

  for (const lang of ['en', 'es'] as const) {
    const segs = buildSegments(getEmotions(lang));
    for (const phone of PHONES) {
      const { scale, halfWidth } = scaleFor(phone);

      // A free wheel labels every segment of every ring, all the way round,
      // so nothing turns into view blank.
      for (const [direction, stage] of [
        ['inside-out', 'core'],
        ['outside-in', 'symptom'],
      ] as [Direction, Stage][]) {
        it(`labels every segment of a free wheel (${lang}, ${phone.name}, ${direction})`, () => {
          const layout = getRingLayout(stage, direction);
          const missing = (['core', 'nuance', 'symptom'] as Ring[]).flatMap((ring) =>
            check(segs[ring], ring, layout[ring], scale),
          );
          expect(missing).toEqual([]);
        });
      }

      // A choice made closes into a full band, and its name goes on reading the way it did.
      for (const [direction, stage, rings] of [
        ['inside-out', 'symptom', ['nuance']],
        ['inside-out', 'done', ['nuance', 'symptom']],
        ['outside-in', 'nuance', ['symptom']],
        ['outside-in', 'core', ['nuance', 'symptom']],
        ['outside-in', 'done', ['nuance', 'symptom']],
      ] as [Direction, Stage, Ring[]][]) {
        it(`keeps the name of a pick facing the same way (${lang}, ${phone.name}, ${direction} ${stage})`, () => {
          const layout = getRingLayout(stage, direction);
          const missing = rings.flatMap((ring) => {
            const [lo, hi] = visibleArc((layout[ring][0] + layout[ring][1]) / 2, halfWidth);
            return check(segs[ring].map((s) => ({ ...s, aStart: lo, aEnd: hi })), ring, layout[ring], scale);
          });
          expect(missing).toEqual([]);
        });
      }

      // A tethered wheel spreads the siblings being chosen across the arc on screen.
      for (const [direction, stage, ring, parent] of [
        ['inside-out', 'nuance', 'nuance', 'core'],
        ['inside-out', 'symptom', 'symptom', 'nuance'],
        ['outside-in', 'nuance', 'nuance', 'symptom'],
        ['outside-in', 'core', 'core', 'nuance'],
      ] as [Direction, Stage, Ring, Ring][]) {
        it(`labels every choice on a tethered ${ring} ring (${lang}, ${phone.name}, ${direction})`, () => {
          const radii = getRingLayout(stage, direction)[ring];
          const [lo, hi] = visibleArc((radii[0] + radii[1]) / 2, halfWidth);
          // Group siblings by their parent, as the wheel does when tethered.
          const groups = new Map<string, SegmentData[]>();
          for (const s of segs[ring]) {
            const key = parent === 'core' ? s.id.split('.')[0] : ring === 'symptom' ? s.id.split('.').slice(0, 2).join('.') : s.id;
            groups.set(key, [...(groups.get(key) ?? []), s]);
          }
          const missing: string[] = [];
          for (const items of groups.values()) {
            const each = (hi - lo) / items.length;
            const spread = items.map((s, i) => ({ ...s, aStart: hi - (i + 1) * each, aEnd: hi - i * each }));
            missing.push(...check(spread, ring, radii, scale));
          }
          expect(missing).toEqual([]);
        });
      }
    }
  }
});
