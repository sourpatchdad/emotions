import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { Palette } from '../../theme';

/** How much of the feeling's color covers the paper at the very top. Ink reads at 4.5:1 over all six. */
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

/** One feeling's color, fading down into the paper. Fills its parent. */
export function FeelingWash({ color, scheme }: { color: string; scheme: Palette['scheme'] }) {
  return (
    <Svg
      width="100%"
      height="100%"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <LinearGradient id="feeling-wash" x1="0" y1="0" x2="0" y2="1">
          {FADE.map(([at, left]) => (
            <Stop key={at} offset={at} stopColor={color} stopOpacity={WASH[scheme] * left} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#feeling-wash)" />
    </Svg>
  );
}
