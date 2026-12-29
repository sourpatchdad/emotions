import type { Ring } from '../src/types';
import type { LabelPlan } from './wheelLabels';

// What the wheel looks like at one moment, and how it gets from one look to the next. A pick never
// swaps wedges for others: every wedge stays on the dial and grows, narrows or slides to its new
// place with its word on it, all on one clock. Pure numbers, so the movement can be tested.

export type Wedge = {
  /** Edges in degrees, counterclockwise. */
  a0: number;
  a1: number;
  fill: string;
  /** How strongly the color covers the paper. 0 is gone. */
  alpha: number;
  /** 1 while the wedge is part of the dial, 0 once it has slid out of it. */
  shown: number;
  /** 1 for the heavier edge of a picked wedge. */
  edge: number;
  label: LabelPlan | null;
  labelColor: string;
  labelOn: number;
};

export type Scene = {
  radii: Record<Ring, [number, number]>;
  hub: number;
  rings: Record<Ring, Wedge[]>;
};

export const RINGS: Ring[] = ['core', 'nuance', 'symptom'];

/**
 * One spring for everything a tap sets off. Damped just past critical: it leaves softly, slows into
 * place and never goes beyond it.
 */
export const SETTLE = { stiffness: 240, damping: 31, mass: 1 } as const;

type Span = { aStart: number; aEnd: number };
const mod = (x: number) => ((x % 360) + 360) % 360;

/**
 * Where every wedge of a ring goes when the ones from `c0` to `c1` open up to fill `lo` to `hi`.
 * The others keep their order and share what is left, below the edge of the phone.
 */
export function openUp(spans: readonly Span[], [c0, c1]: [number, number], [lo, hi]: [number, number]): [number, number][] {
  const inside = (hi - lo) / (c1 - c0);
  const outside = c1 - c0 >= 360 ? 0 : (360 - (hi - lo)) / (360 - (c1 - c0));
  return spans.map(({ aStart, aEnd }) => {
    const mid = mod((aStart + aEnd) / 2 - c0);
    const half = (aEnd - aStart) / 2;
    if (mid < c1 - c0) return [lo + (mid - half) * inside, lo + (mid + half) * inside];
    const past = mid - (c1 - c0);
    return [hi + (past - half) * outside, hi + (past + half) * outside];
  });
}

/** The same place on the dial, named by the turn nearest to `from`, so a wedge takes the short way. */
export function nearest(to: [number, number], from: [number, number]): [number, number] {
  const turns = Math.round(((from[0] + from[1]) / 2 - (to[0] + to[1]) / 2) / 360) * 360;
  return [to[0] + turns, to[1] + turns];
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function mixHex(from: string, to: string, t: number): string {
  if (from === to) return to;
  const ch = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return '#' + [1, 3, 5].map((i) => Math.round(lerp(ch(from, i), ch(to, i), t)).toString(16).padStart(2, '0')).join('');
}

function shiftPlan(plan: LabelPlan | null, by: number): LabelPlan | null {
  if (!plan || by === 0) return plan;
  return plan.kind === 'arc'
    ? { ...plan, aStart: plan.aStart + by, aEnd: plan.aEnd + by }
    : { ...plan, angle: plan.angle + by };
}

/** `to`, with every wedge named by the turn nearest to where it is in `from`. */
export function near(to: Scene, from: Scene): Scene {
  const ring = (r: Ring) =>
    to.rings[r].map((w, i) => {
      const [a0, a1] = nearest([w.a0, w.a1], [from.rings[r][i].a0, from.rings[r][i].a1]);
      return a0 === w.a0 ? w : { ...w, a0, a1, label: shiftPlan(w.label, a0 - w.a0) };
    });
  return { ...to, rings: { core: ring('core'), nuance: ring('nuance'), symptom: ring('symptom') } };
}

const sameWords = (a: LabelPlan, b: LabelPlan) =>
  a.kind === b.kind && a.lines.length === b.lines.length && a.lines.every((l, i) => l.text === b.lines[i].text);

/** A label on its way. One that keeps its shape just moves; one that changes shape crossfades. */
export type MovingLabel = { plan: LabelPlan; opacity: number };

type Pair = [number, number];
/** The inner and outer edge of one ring, before and after. */
export type RingMove = { from: Pair; to: Pair };

/** A word carried along by its wedge: as far across it as where it was fitted, and no bigger than its ring allows. */
function ride(plan: LabelPlan, fitted: { ring: Pair; mid: number }, now: { ring: Pair; mid: number }): LabelPlan {
  const depth = now.ring[1] - now.ring[0];
  const k = Math.min(1, depth / (fitted.ring[1] - fitted.ring[0]));
  const r = now.ring[0] + ((plan.r - fitted.ring[0]) / (fitted.ring[1] - fitted.ring[0])) * depth;
  const moved = {
    ...plan,
    r,
    size: plan.size * k,
    lines: plan.lines.map((l) => ({ text: l.text, offset: l.offset * k })),
  };
  return shiftPlan(moved, now.mid - fitted.mid) as LabelPlan;
}

const middle = (w: Pick<Wedge, 'a0' | 'a1'>) => (w.a0 + w.a1) / 2;

export function mixLabel(from: Wedge, to: Wedge, t: number, ring: RingMove): MovingLabel[] {
  const a = from.label;
  const b = to.label;
  if (t >= 1) return b ? [{ plan: b, opacity: to.labelOn }] : [];
  const now = { ring: [lerp(ring.from[0], ring.to[0], t), lerp(ring.from[1], ring.to[1], t)] as Pair, mid: lerp(middle(from), middle(to), t) };
  if (a && b && sameWords(a, b)) {
    const lines = b.lines.map((l, i) => ({ text: l.text, offset: lerp(a.lines[i].offset, l.offset, t) }));
    const size = lerp(a.size, b.size, t);
    const r = lerp(a.r, b.r, t);
    const plan: LabelPlan =
      a.kind === 'arc' && b.kind === 'arc'
        ? { kind: 'arc', size, r, lines, aStart: lerp(a.aStart, b.aStart, t), aEnd: lerp(a.aEnd, b.aEnd, t) }
        : { kind: 'radial', size, r, lines, angle: now.mid };
    return [{ plan, opacity: lerp(from.labelOn, to.labelOn, t) }];
  }
  const out: MovingLabel[] = [];
  // The old word leaves in the first half while the new one is already on its way in.
  if (a && from.labelOn > 0 && t < 0.5) {
    out.push({ plan: ride(a, { ring: ring.from, mid: middle(from) }, now), opacity: from.labelOn * (1 - t * 2) });
  }
  if (b && t > 0) out.push({ plan: ride(b, { ring: ring.to, mid: middle(to) }, now), opacity: to.labelOn * t });
  return out;
}

export function mixWedge(from: Wedge, to: Wedge, t: number, ring: RingMove): Wedge {
  if (t >= 1 || from === to) return to;
  const label = mixLabel(from, to, t, ring).reduce<MovingLabel | null>(
    (best, l) => (!best || l.opacity > best.opacity ? l : best),
    null,
  );
  return {
    a0: lerp(from.a0, to.a0, t),
    a1: lerp(from.a1, to.a1, t),
    fill: mixHex(from.fill, to.fill, t),
    alpha: lerp(from.alpha, to.alpha, t),
    shown: lerp(from.shown, to.shown, t),
    edge: lerp(from.edge, to.edge, t),
    label: label?.plan ?? null,
    // Ink turns to white in a few frames at the middle. Any slower and it lingers on a gray that
    // cannot be read on the wedge under it.
    labelColor: mixHex(from.labelColor, to.labelColor, Math.min(1, Math.max(0, (t - 0.4) * 5))),
    labelOn: label?.opacity ?? 0,
  };
}

export function mixRadii(from: Scene, to: Scene, t: number): Scene['radii'] {
  const pair = (r: Ring): [number, number] => [lerp(from.radii[r][0], to.radii[r][0], t), lerp(from.radii[r][1], to.radii[r][1], t)];
  return { core: pair('core'), nuance: pair('nuance'), symptom: pair('symptom') };
}

export function mixScene(from: Scene, to: Scene, t: number): Scene {
  if (t >= 1) return to;
  const ring = (r: Ring) => to.rings[r].map((w, i) => mixWedge(from.rings[r][i], w, t, { from: from.radii[r], to: to.radii[r] }));
  return {
    radii: mixRadii(from, to, t),
    hub: lerp(from.hub, to.hub, t),
    rings: { core: ring('core'), nuance: ring('nuance'), symptom: ring('symptom') },
  };
}

/** Whether any of a wedge is above the hub's horizon with the dial turned to `rotation`. */
export function inView(w: Pick<Wedge, 'a0' | 'a1' | 'shown'>, rotation: number): boolean {
  if (w.shown === 0) return false;
  const start = mod(w.a0 - rotation);
  return start <= 184 || start + (w.a1 - w.a0) >= 356;
}
