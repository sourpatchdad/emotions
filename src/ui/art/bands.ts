import type { Palette } from '../../theme';
import { luminance, mix } from '../dayColor';

/** One color of a day or a range, and how much of it there is. */
export type Band = { color: string; share: number };

type FadeStop = { offset: number; color: string };

/** Each color keeps its share, and neighbors fade into each other across half of the smaller one. */
export function blendStops(bands: readonly Band[]): FadeStop[] {
  const total = bands.reduce((sum, b) => sum + b.share, 0);
  const stops: FadeStop[] = [{ offset: 0, color: bands[0].color }];
  let edge = 0;
  for (let i = 0; i < bands.length - 1; i++) {
    const [a, b] = [bands[i], bands[i + 1]];
    edge += a.share / total;
    const reach = Math.min(a.share, b.share) / total / 4;
    stops.push({ offset: edge - reach, color: a.color }, { offset: edge + reach, color: b.color });
  }
  stops.push({ offset: 1, color: bands[bands.length - 1].color });
  return stops;
}

export function colorAlong(stops: readonly FadeStop[], offset: number): string {
  const next = Math.max(1, stops.findIndex((s) => s.offset >= offset));
  const [a, b] = [stops[next - 1], stops[next]];
  return mix(a.color, b.color, b.offset === a.offset ? 1 : (offset - a.offset) / (b.offset - a.offset));
}

const PIECES = 60;
const COVER: Record<Palette['scheme'], number> = { light: 0.8, dark: 0.72 };
/** A color laid on the paper, soft enough to sit in the page. */
export const soft = (color: string, p: Palette) => mix(p.bg, color, COVER[p.scheme]);

/** Around a day's ring, clockwise from the top, which the first color is centered on so the ring closes. */
export function ringColors(bands: readonly Band[], p: Palette): string[] {
  const each = bands.map((b) => ({ ...b, color: soft(b.color, p) }));
  if (each.length < 2) return each.map((b) => b.color);
  const half = { ...each[0], share: each[0].share / 2 };
  const stops = blendStops([half, ...each.slice(1), half]);
  return Array.from({ length: PIECES }, (_, i) => colorAlong(stops, (i + 0.5) / PIECES));
}

/** How clearly ink stands on the land in a section, at the least. Text needs 4.5. */
const CLEAR: Record<Palette['scheme'], number> = { light: 7.1, dark: 5.4 };
/** How much of the painting's own color is left beside the section's. */
const OWN = 0.88;

/**
 * A color of a painting where words stand over it. Its light and dark are drawn together into the part ink
 * reads on, so a near hill is still darker than a far one, and then it leans toward the color of the section.
 */
export function underInk(color: string, section: string, p: Palette): string {
  const ink = luminance(p.ink) + 0.05;
  const [low, high] = p.scheme === 'dark' ? [0.008, ink / CLEAR.dark - 0.05] : [ink * CLEAR.light - 0.05, 0.93];
  const own = luminance(color);
  const wanted = low + (high - low) * own ** 0.75;
  const lighter = own < wanted;
  let [less, more] = [0, 1];
  for (let i = 0; i < 8; i++) {
    const half = (less + more) / 2;
    const at = luminance(mix(color, lighter ? '#ffffff' : '#000000', half));
    if (lighter ? at < wanted : at > wanted) less = half;
    else more = half;
  }
  return mix(section, mix(color, lighter ? '#ffffff' : '#000000', more), OWN);
}
