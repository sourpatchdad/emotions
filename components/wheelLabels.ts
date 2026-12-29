import { MEDIUM, REGULAR } from './wheelLabelMetrics';

// Wheel label planning. Everything here is in viewBox units and math-convention
// degrees (0 points right, angles grow counterclockwise), like the wheel.
//
// A label belongs to its segment's own geometry and never to the wheel's
// current rotation, so every label already exists before its wedge turns into
// view, and nothing re-renders when the wheel comes to rest.

const DEG = Math.PI / 180;
const FALLBACK = 520; // a middling lowercase advance, for characters not measured

/** Width of a string in viewBox units at a font size in viewBox units. */
export function textWidth(text: string, size: number, strong = false): number {
  const table = strong ? MEDIUM : REGULAR;
  let w = 0;
  for (const ch of text) w += table[ch] ?? FALLBACK;
  return (w / 1000) * size;
}

export type LabelLine = { text: string; offset: number };

export type LabelPlan =
  /** Along the arc. Line offsets are radial, outward positive, from the mid radius. */
  | { kind: 'arc'; size: number; lines: LabelLine[]; r: number; aStart: number; aEnd: number }
  /** Along the radius, reading from the hub outward. Line offsets run across the radius. */
  | { kind: 'radial'; size: number; lines: LabelLine[]; r: number; angle: number };

export type LabelInput = {
  name: string;
  strong: boolean;
  rIn: number;
  rOut: number;
  aStart: number;
  aEnd: number;
  /** Preferred and smallest font size, both already in viewBox units. */
  size: number;
  minSize: number;
  /** Try along the radius first. Narrow outer wedges read better that way. */
  preferRadial?: boolean;
};

/** Outer wedges this narrow (degrees) or narrower read along the radius. */
export const RADIAL_SPAN = 24;

/** Body-signal labels on narrow wedges read along the radius, like book spines. */
export function prefersRadial(ring: 'core' | 'nuance' | 'symptom', span: number): boolean {
  return ring === 'symptom' && span <= RADIAL_SPAN;
}

// Widths are measured, so text may use most of the room it has.
const FILL = 0.92; // share of the available length text may use
const GLYPH = 0.95; // Karla's ink height, top of a "d" to tail of a "g", in font sizes
const LINE = 1.08; // distance between stacked lines, in font sizes
const STEP = 0.94; // shrink factor per attempt
// The tightest a label goes: lines as close as their letters allow, out by the rim.
const SNUG = { glyph: 0.92, line: 0.92, rim: 0.98 };

/**
 * The smallest a label gets, in screen points: a little smaller on phones narrower than 375, and
 * again on a window of 320 by 568, today a zoomed iPhone, which draws every point larger.
 */
export function labelFloor(scale: number): number {
  return scale < 0.62 ? 9 : scale < 0.7 ? 9.5 : 10;
}

/** Two balanced lines, or null for a single word. */
function splitTwo(name: string, size: number, strong: boolean): [string, string] | null {
  const words = name.split(' ');
  if (words.length < 2) return null;
  let best: [string, string] | null = null;
  let bestW = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const w = Math.max(textWidth(a, size, strong), textWidth(b, size, strong));
    if (w < bestW) {
      bestW = w;
      best = [a, b];
    }
  }
  return best;
}

function sizes(from: number, floor: number): number[] {
  const out: number[] = [];
  for (let s = from; s >= floor - 1e-6; s *= STEP) out.push(s);
  if (out[out.length - 1] > floor + 1e-6) out.push(floor);
  return out;
}

/**
 * Fit a label into its wedge: along the arc, at each size from preferred down
 * to the floor, one line then two; then along the radius the same way. With
 * preferRadial the order flips. On the smallest phones the longest names fit
 * neither way, and go along the radius with their lines closer, out where the
 * wedge is widest. Returns null only when nothing fits at the floor, which the
 * tests hold to never happen on a phone.
 */
export function planLabel(input: LabelInput): LabelPlan | null {
  const { rIn, rOut, aStart, aEnd } = input;
  if (aEnd - aStart <= 0 || rOut <= rIn) return null;
  if (input.preferRadial) return radial(input) ?? arc(input) ?? snug(input);
  return arc(input) ?? radial(input) ?? snug(input);
}

function arc(input: LabelInput): LabelPlan | null {
  const { name, strong, rIn, rOut, aStart, aEnd } = input;
  const span = aEnd - aStart;
  const midR = (rIn + rOut) / 2;
  const depth = rOut - rIn;
  const arcAt = (r: number) => r * span * DEG;

  for (const size of sizes(input.size, input.minSize)) {
    const lh = size * LINE;
    const tall = (n: number) => size * GLYPH + (n - 1) * lh; // ink height of n lines

    // One line along the arc. The narrowest point is the inner edge of the text.
    if (tall(1) <= depth * FILL && textWidth(name, size, strong) <= arcAt(midR - tall(1) / 2) * FILL) {
      return { kind: 'arc', size, r: midR, aStart, aEnd, lines: [{ text: name, offset: 0 }] };
    }

    // Two lines along the arc: first line on the outer radius, so it reads first.
    const two = splitTwo(name, size, strong);
    if (two && tall(2) <= depth * FILL) {
      const [a, b] = two;
      const inner = midR - tall(2) / 2; // inner edge of the inner line
      if (Math.max(textWidth(a, size, strong), textWidth(b, size, strong)) <= arcAt(inner) * FILL) {
        return {
          kind: 'arc',
          size,
          r: midR,
          aStart,
          aEnd,
          lines: [
            { text: a, offset: lh / 2 },
            { text: b, offset: -lh / 2 },
          ],
        };
      }
    }

  }
  return null;
}

// Along the radius. The wedge is narrowest where the text starts.
function radial(input: LabelInput): LabelPlan | null {
  const { name, strong, rIn, rOut, aStart, aEnd } = input;
  const span = aEnd - aStart;
  const midR = (rIn + rOut) / 2;
  const depth = rOut - rIn;
  const arcAt = (r: number) => r * span * DEG;
  const mid = (aStart + aEnd) / 2;
  for (const size of sizes(input.size, input.minSize)) {
    const lh = size * LINE;
    const tall = (n: number) => size * GLYPH + (n - 1) * lh;
    const two = splitTwo(name, size, strong);
    const w1 = textWidth(name, size, strong);
    if (w1 <= depth * FILL && tall(1) <= arcAt(midR - w1 / 2) * FILL) {
      return { kind: 'radial', size, r: midR, angle: mid, lines: [{ text: name, offset: 0 }] };
    }
    if (two) {
      const w2 = Math.max(textWidth(two[0], size, strong), textWidth(two[1], size, strong));
      if (w2 <= depth * FILL && tall(2) <= arcAt(midR - w2 / 2) * FILL) {
        return {
          kind: 'radial',
          size,
          r: midR,
          angle: mid,
          lines: [
            { text: two[0], offset: -lh / 2 },
            { text: two[1], offset: lh / 2 },
          ],
        };
      }
    }
  }
  return null;
}

function snug(input: LabelInput): LabelPlan | null {
  const { name, strong, rIn, rOut, aStart, aEnd } = input;
  const end = rIn + (rOut - rIn) * SNUG.rim;
  for (const size of sizes(input.size, input.minSize)) {
    const two = splitTwo(name, size, strong);
    const texts = two ?? [name];
    const w = Math.max(...texts.map((text) => textWidth(text, size, strong)));
    const start = end - w;
    const tall = size * (SNUG.glyph + (texts.length - 1) * SNUG.line);
    if (start >= rIn + (rOut - rIn) * (1 - SNUG.rim) && tall <= start * (aEnd - aStart) * DEG * FILL) {
      return {
        kind: 'radial',
        size,
        r: (start + end) / 2,
        angle: (aStart + aEnd) / 2,
        lines: texts.map((text, i) => ({ text, offset: (i - (texts.length - 1) / 2) * size * SNUG.line })),
      };
    }
  }
  return null;
}

/**
 * The on-screen angles at radius r with the wheel at rest, for a window
 * `halfWidth` viewBox units either side of the hub, with a small inset.
 */
export function visibleArc(r: number, halfWidth: number): [number, number] {
  const edge = r > halfWidth ? Math.acos(halfWidth / r) / DEG : 0;
  return [edge + 3, 180 - edge - 3];
}

/**
 * Whether a middle or inner label that runs along the radius should read toward the hub,
 * with the disc resting at `rotation` (clockwise positive). Those rings stay on screen
 * nearly to the horizon, so on the left a label reading outward would be upside down. The
 * outer ring never needs this: it runs off both sides of the phone first.
 */
export function readsInward(angle: number, rotation: number): boolean {
  const visual = (((angle - rotation) % 360) + 360) % 360;
  return visual > 96 && visual < 276;
}
