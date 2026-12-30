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

/** How much of a feeling's color covers a section of the journal, and the line beside its date. */
const FAINT: Record<Palette['scheme'], number> = { light: 0.2, dark: 0.17 };
const LINE: Record<Palette['scheme'], number> = { light: 0.75, dark: 0.6 };
const sheet = (p: Palette) => (p.scheme === 'light' ? p.leaf : p.bg);

/** Ink and soft ink both read at 4.5:1 over it. */
export const faintColor = (color: string, palette: Palette): string => mix(sheet(palette), color, FAINT[palette.scheme]);
export const lineColor = (color: string, palette: Palette): string => mix(sheet(palette), color, LINE[palette.scheme]);

/** How light a color looks, from 0 to 1, as WCAG measures it. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
