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

// Albert Sans sets titles: light and open at screen size, semibold for the headings
// inside a screen. Hanken Grotesk carries every other word. Both are plain, slim
// grotesques, bundled so iOS and Android share one look. Weights are separate font
// files, so set weight through `ui[weight]` or `headingFace`, never through fontWeight
// (Android ignores it for custom fonts).
export const fonts = {
  display: 'AlbertSans_400Regular',
  heading: 'AlbertSans_600SemiBold',
} as const;

/** A heading inside a screen or a sheet, over any size of the scale. */
export const headingFace = { fontFamily: fonts.heading } as const;

export const ui = {
  regular: { fontFamily: 'HankenGrotesk_400Regular' },
  medium: { fontFamily: 'HankenGrotesk_500Medium' },
  strong: { fontFamily: 'HankenGrotesk_600SemiBold' },
} as const;

// One type scale, in points, mapped loosely onto iOS text styles.
// React Native scales these with the system font size.
//
// A line box must hold the whole face, ascender to descender, or the tail of a
// "g" is cut off: at least 1.2 times the size for Albert Sans and 1.303 times for
// Hanken Grotesk. __tests__/theme.test.ts holds every size to it.
export const type = {
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 42, letterSpacing: -0.3 },
  /** The question the wheel opens with, when one feeling is changed. */
  prompt: { fontFamily: fonts.display, fontSize: 28, lineHeight: 36 },
  title: { fontFamily: fonts.display, fontSize: 27, lineHeight: 35, letterSpacing: -0.2 },
  headline: { ...headingFace, fontSize: 18, lineHeight: 24 },
  body: { ...ui.regular, fontSize: 17, lineHeight: 24 },
  callout: { ...ui.regular, fontSize: 16, lineHeight: 22 },
  footnote: { ...ui.regular, fontSize: 14, lineHeight: 19 },
  caption: { ...ui.regular, fontSize: 12, lineHeight: 16 },
  tabLabel: { ...ui.medium, fontSize: 11, lineHeight: 15 },
} as const;

// Dates, times and counts stand on one line, at one width where the face has it.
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
