import { FAMILIAR, FAMILIES, FEELINGS, SENSATIONS, type Language } from '../../domain/vocabulary';
import { visibleArc } from './wheelLabels';
import { openUp } from './wheelScene';

// Where everything on the dial sits. Lengths are viewBox units and angles are degrees, where 0
// points right and they grow counterclockwise. The wheel is a full circle whose center is on the
// bottom edge of its window, so only the top half shows.

/** Families by the hub, feelings around them, and what the body notices at the rim. */
export type Ring = 'family' | 'feeling' | 'body';

export type Segment = {
  id: string;
  ring: Ring;
  /** Place in its ring. */
  index: number;
  /** Place of its family on the dial. A sensation has none: it belongs to no feeling. */
  family: number | null;
  name: string;
  meaning: string;
};

export type WheelWords = Record<Ring, Segment[]>;

/** From the hub to the rim, plus room for the stroke around it. */
export const WHEEL_R = 470;
const PHONE_W = 375;

export type RingSizes = Record<Ring, [number, number]>;

/** The whole wheel, or one family opened up so its feelings have room. */
export const SIZES: Record<'whole' | 'open', RingSizes> = {
  whole: { family: [99, 219], feeling: [228, 340], body: [366, 466] },
  open: { family: [108, 188], feeling: [200, 406], body: [424, 466] },
};

/** The same rim on a small wheel, with less empty middle, so its longest words still fit at a size to read. */
const SMALL: typeof SIZES = {
  whole: { family: [125, 217], feeling: [223, 351], body: [365, 466] },
  open: { family: [130, 210], feeling: [221, 406], body: [424, 466] },
};
/** The rings at a wheel's size. Under this, words such as Connection and Overwhelmed no longer fit the usual ones. */
export const ringsAt = (scale: number) => (scale < 0.592 ? SMALL : SIZES);

const built = new Map<Language, WheelWords>();

export function wheelWords(lang: Language): WheelWords {
  const cached = built.get(lang);
  if (cached) return cached;
  const words: WheelWords = {
    family: FAMILIES.map((f, i) => ({ id: f.id, ring: 'family', index: i, family: i, name: f.name[lang], meaning: f.meaning[lang] })),
    feeling: FEELINGS.map((f, i) => ({
      id: f.id,
      ring: 'feeling',
      index: i,
      family: FAMILIES.findIndex((x) => x.id === f.family),
      name: f.name[lang],
      meaning: f.meaning[lang],
    })),
    body: SENSATIONS.map((s, i) => ({ id: s.id, ring: 'body', index: i, family: null, name: s.name[lang], meaning: s.meaning[lang] })),
  };
  built.set(lang, words);
  return words;
}

/** Paper on each side of the line between two parts of the body, in degrees. */
const PART_GAP = 0.9;
/** Whether the body ring goes on to another part of the body after this word. */
const endsPart = (i: number) => SENSATIONS[i].area !== SENSATIONS[(i + 1) % SENSATIONS.length].area;

const FAMILY_SPAN = 360 / FAMILIES.length;
/** The edges of a family, the first one centered at the top and the rest clockwise from it. */
export const familyArc = (i: number): [number, number] => {
  const middle = 90 - i * FAMILY_SPAN;
  return [middle - FAMILY_SPAN / 2, middle + FAMILY_SPAN / 2];
};

/** How far each way an opened family spreads. A wide window has room for more, but it still reads as a fan. */
const FAN = 62;
const FAN_AT = 0.75;

export function fanArc(ring: [number, number], halfWidth: number): [number, number] {
  // Measured where the words end, so the first and the last are never cut by the edge of the screen.
  const [lo, hi] = visibleArc(ring[0] + (ring[1] - ring[0]) * FAN_AT, halfWidth);
  return [Math.max(lo, 90 - FAN), Math.min(hi, 90 + FAN)];
}

/** On a window narrower than this, the words of a large family are too thin to tap side by side. */
const NARROW = 350;
const FINGER = 44;

/**
 * The arc an opened family fills, and how far the wheel turns each way to show the rest of it. Only a
 * narrow window needs the turning: there every word is as wide as a finger, and the last ones wait past the edge.
 */
export function fanFor(count: number, { width, scale }: Pick<WheelLayout, 'width' | 'scale'>): { arc: [number, number]; slack: number } {
  const ring = ringsAt(scale).open.feeling;
  const [lo, hi] = fanArc(ring, width / 2 / scale);
  const middle = ((ring[0] + ring[1]) / 2) * scale;
  const needed = width < NARROW ? (count * FINGER * 180) / (middle * Math.PI) : 0;
  const slack = Math.max(0, needed - (hi - lo)) / 2;
  return { arc: [lo - slack, hi + slack], slack };
}

export type Place = {
  a0: number;
  a1: number;
  /** False for a feeling that waits inside its family until the family is opened. */
  shown: boolean;
  /** Where its color comes from: its place in its own family, whatever is opened up. */
  hue: number;
};

type Dial = {
  /** The family opened up, if any. */
  open: number | null;
  picked: ReadonlySet<string>;
  /** The arc the opened family fills. */
  fan: [number, number];
};

/**
 * Where each wedge of a ring goes. A family shows its few most familiar feelings, and any that is
 * picked, until it is opened. The others have no width between their neighbors, so they grow out
 * from between them instead of appearing.
 */
export function placesOf(words: WheelWords, ring: Ring, { open, picked, fan }: Dial): Place[] {
  if (ring === 'family') {
    return words.family.map((_, i) => {
      const [a0, a1] = familyArc(i);
      return { a0, a1, shown: true, hue: (a0 + a1) / 2 };
    });
  }
  if (ring === 'body') {
    const span = 360 / words.body.length;
    // Its words follow the body and not the feelings beside them, so it is parted where the body is.
    const before = (i: number) => (endsPart((i + words.body.length - 1) % words.body.length) ? PART_GAP : 0);
    return words.body.map((_, i) => ({ a0: 90 - (i + 0.5) * span + (endsPart(i) ? PART_GAP : 0), a1: 90 - (i - 0.5) * span - before(i), shown: true, hue: 0 }));
  }
  const spans: { aStart: number; aEnd: number }[] = new Array(words.feeling.length);
  const shown: boolean[] = new Array(words.feeling.length);
  words.family.forEach((_, f) => {
    const mine = words.feeling.filter((s) => s.family === f);
    const on = mine.map((s, i) => open === f || i < FAMILIAR || picked.has(s.id));
    const each = FAMILY_SPAN / on.filter(Boolean).length;
    let edge = familyArc(f)[1];
    mine.forEach((s, i) => {
      const next = edge - (on[i] ? each : 0);
      spans[s.index] = { aStart: next, aEnd: edge };
      shown[s.index] = open === null ? on[i] : open === f;
      edge = next;
    });
  });
  const at = open === null ? spans.map((s): [number, number] => [s.aStart, s.aEnd]) : openUp(spans, familyArc(open), fan);
  return at.map(([a0, a1], i) => ({ a0, a1, shown: shown[i], hue: (spans[i].aStart + spans[i].aEnd) / 2 }));
}

export type WheelLayout = {
  /** Screen points. The wheel is centered and, on a phone, runs off both sides. */
  width: number;
  height: number;
  /** Screen points per viewBox unit. */
  scale: number;
};

/** Wide enough for the whole top half of the dial to show, from side to side. */
export const WIDE = 700;

/**
 * Fits the wheel under the words above it, which keep up to 270 points; on a short phone they keep
 * 40% of the height. A phone's wheel runs off both sides, and a tall tablet's a little, so it
 * is not left far below the words. A wide window shows all of it.
 */
export function wheelLayout(
  width: number,
  available: number,
  minPanel = Math.min(270, Math.round(available * 0.4)),
): WheelLayout {
  const byHeight = (available - minPanel) / WHEEL_R;
  const byWidth = width >= WIDE ? Math.max(width / 2, available * 0.6) / WHEEL_R : (width / PHONE_W) * 1.1;
  const floor = (Math.min(width, PHONE_W) / PHONE_W) * 0.6;
  const scale = Math.max(floor, Math.min(byWidth, byHeight, 1.45));
  return { width, height: WHEEL_R * scale, scale };
}
