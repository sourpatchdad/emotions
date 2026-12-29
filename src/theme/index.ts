import { useColorScheme, type TextStyle } from 'react-native';

// Warm paper world from the May 2026 prototype (Design_Tokens_Standalone.html).
// OKLCH is the source of truth there; these are the derived sRGB values.
export type Palette = {
  scheme: 'light' | 'dark';
  /** Screen ground behind the wheel and panel. */
  bg: string;
  /** Grouped surfaces: calendar, list rows, sheets. */
  surface: string;
  /** Primary text. Also the primary button fill. */
  ink: string;
  /** Secondary text. Meets 4.5:1 on bg and surface. */
  inkSoft: string;
  /** Decorative only (dividers, disabled glyphs). Never body text. */
  inkFaint: string;
  /** Hairline separators and outlines. */
  hair: string;
  /** Text on an ink-filled control. */
  onInk: string;
  /** Confirmation after logging. */
  success: string;
  /** Destructive actions. */
  danger: string;
  /** Wheel hub glow; matches bg so the center reads as a well in the paper. */
  hubGlow: string;
};

export const light: Palette = {
  scheme: 'light',
  bg: '#fbfaf7',
  surface: '#f3f0ea',
  ink: '#1c1a18',
  inkSoft: '#5b5754',
  inkFaint: '#b9b4ad',
  hair: 'rgba(28,26,24,0.10)',
  onInk: '#fbfaf7',
  success: '#2f7d4f',
  danger: '#a8382c',
  hubGlow: '#fbfaf7',
};

export const dark: Palette = {
  scheme: 'dark',
  bg: '#17140f',
  surface: '#221e18',
  ink: '#f1ece4',
  inkSoft: '#b5aea4',
  inkFaint: '#5a544c',
  hair: 'rgba(241,236,228,0.12)',
  onInk: '#17140f',
  success: '#7cc597',
  danger: '#e6857a',
  hubGlow: '#17140f',
};

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

// Fraunces is the display voice: the panel's one big name and screen titles.
// Alegreya Sans carries every other word, on both platforms, so iOS and
// Android share one look. It is a humanist sans with calligraphic roots that
// shares Fraunces's old-style bones. Its x-height is small, so the scale below
// runs about a point larger than a grotesque would. Weights are separate font
// files, so set weight through `ui[weight]`, never through fontWeight (Android
// ignores it for custom fonts).
export const fonts = {
  display: 'Fraunces_400Regular',
} as const;

export const ui = {
  regular: { fontFamily: 'AlegreyaSans_400Regular' },
  medium: { fontFamily: 'AlegreyaSans_500Medium' },
  strong: { fontFamily: 'AlegreyaSans_700Bold' },
} as const;

// One type scale, in points, mapped loosely onto iOS text styles.
// React Native scales these with the system font size.
//
// A line box must hold the whole face, ascender to descender, or the tail of a
// "g" is cut off: at least 1.24 times the size for Fraunces and 1.2 times for
// Alegreya Sans. __tests__/theme.test.ts holds every size to it.
export const type = {
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 44, letterSpacing: -0.3 },
  /** The question the check-in opens with. Plain, so the serif is kept for the answer. */
  prompt: { ...ui.regular, fontSize: 30, lineHeight: 38 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 36, letterSpacing: -0.2 },
  headline: { ...ui.strong, fontSize: 19, lineHeight: 24 },
  body: { ...ui.regular, fontSize: 18, lineHeight: 25 },
  callout: { ...ui.regular, fontSize: 17, lineHeight: 22 },
  footnote: { ...ui.regular, fontSize: 15, lineHeight: 20 },
  caption: { ...ui.regular, fontSize: 13, lineHeight: 17 },
  tabLabel: { ...ui.medium, fontSize: 12, lineHeight: 16 },
} as const;

// Alegreya's default numerals rise and fall like lowercase letters, which suits a
// sentence and unsettles a grid. Dates, times and counts stand on one line at one width.
export const figures: TextStyle = { fontVariant: ['lining-nums', 'tabular-nums'] };

// Motion: short, exponential ease-out, interruptible. Physics for anything the
// finger throws (see the wheel); timing curves only for UI state changes.
export const motion = {
  fast: 160,
  base: 240,
  slow: 420,
} as const;

// 4-pt spacing rhythm.
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { control: 999, card: 14, cell: 10 } as const;

/** Minimum touch target (Android 48dp covers iOS 44pt). */
export const HIT = 48;
