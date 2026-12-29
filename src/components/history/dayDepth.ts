// How deep a day's color sits in the month grid: one step for each check-in, so a
// day with several reads stronger than a day with one. It counts and never scores.
import type { Palette } from '../../theme';

/**
 * How much of the feeling's color covers the paper for 1, 2, 3 and 4 or more check-ins.
 * The steps keep every day number at 4.5:1. In dark, between 0.6 and 0.9, neither white
 * nor ink reads on all six colors, so the last step jumps over that range.
 */
const STEPS: Record<Palette['scheme'], readonly number[]> = {
  light: [0.34, 0.54, 0.76, 1],
  dark: [0.32, 0.46, 0.6, 1],
};

export const DEPTHS = STEPS.light.length;

/** `color` laid over the paper at the depth for `checkIns` in one day. Both are #rrggbb. */
export function depthColor(color: string, palette: Palette, checkIns: number): string {
  const amount = STEPS[palette.scheme][Math.min(DEPTHS, Math.max(1, checkIns)) - 1];
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) => Math.round(channel(color, i) * amount + channel(palette.bg, i) * (1 - amount)))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

export type FadeStop = { offset: number; color: string };

/**
 * Gradient stops for a day's feelings from top to bottom. Each keeps its share of the
 * height, and neighbors fade into each other across half of the smaller one, so every
 * feeling still has a stretch of its own color.
 */
export function blendStops(bands: readonly { color: string; share: number }[]): FadeStop[] {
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
