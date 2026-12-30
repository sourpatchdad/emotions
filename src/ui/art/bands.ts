import type { Palette } from '../../theme';
import { mix } from '../dayColor';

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
