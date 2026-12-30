import { RINGS, SETTLE, inView, mixScene, near, nearest, openUp, type Scene, type Wedge } from '../src/features/wheel/wheelScene';

const spans = [0, 60, 120, 180, 240, 300].map((a) => ({ aStart: a, aEnd: a + 60 }));

describe('openUp', () => {
  it('spreads the chosen wedges and keeps the rest in order around them, with no gaps', () => {
    const out = openUp(spans, [60, 120], [30, 150]);
    expect(out[1]).toEqual([30, 150]);
    const order = [2, 3, 4, 5, 0];
    order.reduce((edge, i) => {
      expect(out[i][0]).toBeCloseTo(edge);
      return out[i][1];
    }, 150);
    expect(out[0][1]).toBeCloseTo(30 + 360);
  });

  it('closes a single choice into a full band', () => {
    const out = openUp(spans, [60, 120], [-90, 270]);
    expect(out[1]).toEqual([-90, 270]);
    expect(out[2][1] - out[2][0]).toBeCloseTo(0);
  });
});

it('names a place by the turn that is the short way from where it was', () => {
  expect(nearest([10, 20], [350, 360])).toEqual([370, 380]);
  expect(nearest([10, 20], [-700, -690])).toEqual([-710, -700]);
});

const wedge = (a0: number, a1: number, over: Partial<Wedge> = {}): Wedge => ({
  a0,
  a1,
  fill: '#000000',
  alpha: 1,
  shown: 1,
  edge: 0,
  label: { kind: 'radial', size: 12, r: 200, angle: (a0 + a1) / 2, lines: [{ text: 'Warm chest', offset: 0 }] },
  labelColor: '#ffffff',
  labelOn: 1,
  ...over,
});
const scene = (w: Wedge, out = 221): Scene => ({
  radii: { family: [99, out], feeling: [232, 344], body: [355, 464] },
  hub: 128,
  rings: { family: [w], feeling: [w], body: [w] },
});

it('moves a word with its wedge and never hides it on the way', () => {
  const from = scene(wedge(0, 60));
  const to = near(scene(wedge(30, 150), 160), from);
  for (let t = 0; t <= 1; t += 0.05) {
    const now = mixScene(from, to, t);
    for (const ring of RINGS) {
      const w = now.rings[ring][0];
      expect(w.labelOn).toBe(1);
      expect(w.label).toMatchObject({ kind: 'radial' });
      expect(w.label?.kind === 'radial' && w.label.angle).toBeCloseTo((w.a0 + w.a1) / 2);
    }
  }
});

it('carries a word that is new, or on its way out, inside its own wedge', () => {
  const from = scene(wedge(0, 60, { label: null, labelOn: 0 }));
  from.radii.feeling = [160, 210];
  const to = scene(wedge(30, 150));
  for (const s of [from, to]) for (const w of s.rings.feeling) if (w.label) w.label = { ...w.label, r: 288 };
  for (const [a, b] of [[from, to], [to, from]]) {
    for (let t = 0.05; t < 1; t += 0.05) {
      const now = mixScene(a, b, t);
      const w = now.rings.feeling[0];
      if (!w.label) continue;
      const [rIn, rOut] = now.radii.feeling;
      expect(w.label.r).toBeGreaterThan(rIn);
      expect(w.label.r).toBeLessThan(rOut);
      expect(w.label.kind === 'radial' && w.label.angle).toBeCloseTo((w.a0 + w.a1) / 2);
    }
  }
});

it('picks up from where a second tap finds it', () => {
  const a = scene(wedge(0, 60));
  const half = mixScene(a, near(scene(wedge(30, 150)), a), 0.5);
  const back = mixScene(half, near(a, half), 0);
  expect(back.rings.family[0].a1).toBeCloseTo(half.rings.family[0].a1);
});

it('settles without passing its target', () => {
  expect(SETTLE.damping).toBeGreaterThanOrEqual(2 * Math.sqrt(SETTLE.stiffness * SETTLE.mass));
});

it('knows which wedges are above the edge of the phone', () => {
  expect(inView(wedge(60, 120), 0)).toBe(true);
  expect(inView(wedge(240, 300), 0)).toBe(false);
  expect(inView(wedge(240, 300), 180)).toBe(true);
  expect(inView(wedge(-90, 270), 0)).toBe(true);
  expect(inView(wedge(60, 120, { shown: 0 }), 0)).toBe(false);
});
