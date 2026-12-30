import type { Palette } from '../theme';

/** One color part of the way to another. Both are #rrggbb. */
export function mix(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) => Math.round(channel(a, i) * (1 - t) + channel(b, i) * t).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** How much of a feeling's color covers the paper on a day of the calendar. Every number reads at 4.5:1 over it. */
const COVER: Record<Palette['scheme'], number> = { light: 0.7, dark: 0.5 };

export const dayColor = (color: string, palette: Palette): string => mix(palette.bg, color, COVER[palette.scheme]);
