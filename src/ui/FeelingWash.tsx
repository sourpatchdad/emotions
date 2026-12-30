import React, { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { Palette } from '../theme';
import { mix } from '../features/journal/dayDepth';

/** How much of the feelings' colors covers the paper at the very top. Ink reads at 4.5:1 over all six. */
export const WASH: Record<Palette['scheme'], number> = { light: 0.62, dark: 0.36 };

/** Distance down the page, and how much of the top's color is left there. Eased, so no edge shows. */
const FADE = [
  [0, 1],
  [0.2, 0.93],
  [0.42, 0.74],
  [0.65, 0.42],
  [0.85, 0.14],
  [1, 0],
] as const;

/** Where two colors meet they thin toward the paper, so gold into blue stays light and never muddy. */
const MEETING = 0.6;
/** Steps from one color to the next. Enough that the thinning has no corner to see. */
const STEPS = 8;

type AcrossStop = { offset: number; color: string; left: number };

/** The colors side by side, first to last, one for each feeling. */
export function acrossStops(each: readonly string[]): AcrossStop[] {
  if (each.length === 1) return [0, 1].map((offset) => ({ offset, color: each[0], left: 1 }));
  const pairs = each.length - 1;
  const stops: AcrossStop[] = [];
  for (let i = 0; i < pairs; i++) {
    for (let n = i === 0 ? 0 : 1; n <= STEPS; n++) {
      const t = n / STEPS;
      stops.push({
        offset: 0.1 + (0.8 * (i + t)) / pairs,
        color: mix(each[i], each[i + 1], t),
        // Two feelings under one core share its color, with nothing between them to thin.
        left: each[i] === each[i + 1] ? 1 : 1 - (1 - MEETING) * Math.sin(Math.PI * t) ** 2,
      });
    }
  }
  return stops;
}

/** One color for the clock's strip over the wash: what the top of the page comes to. */
export function washTop(colors: readonly string[], palette: Palette): string {
  if (colors.length === 0) return palette.bg;
  const all = colors.reduce((sum, color, i) => mix(sum, color, 1 / (i + 1)));
  return mix(palette.bg, all, WASH[palette.scheme]);
}

type Props = {
  colors: readonly string[];
  palette: Palette;
};

/** The feelings' own colors blended side by side and fading down into the paper. Fills its parent. */
export function FeelingWash({ colors, palette }: Props) {
  // In a browser a gradient's id counts for the whole page.
  const id = useId().replace(/\W/g, '');
  if (colors.length === 0) return null;
  return (
    <Svg
      width="100%"
      height="100%"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <LinearGradient id={`across-${id}`} x1="0" y1="0" x2="1" y2="0">
          {acrossStops(colors).map((s, i) => (
            <Stop key={i} offset={s.offset} stopColor={s.color} stopOpacity={WASH[palette.scheme] * s.left} />
          ))}
        </LinearGradient>
        <LinearGradient id={`down-${id}`} x1="0" y1="0" x2="0" y2="1">
          {FADE.map(([at, left]) => (
            <Stop key={at} offset={at} stopColor={palette.bg} stopOpacity={1 - left} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={palette.bg} />
      <Rect width="100%" height="100%" fill={`url(#across-${id})`} />
      <Rect width="100%" height="100%" fill={`url(#down-${id})`} />
    </Svg>
  );
}
