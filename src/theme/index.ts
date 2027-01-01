import { Platform, type TextStyle } from 'react-native';
import { useScheme } from '../settings/appearance';

// Warm paper world from the May 2026 prototype (Design_Tokens_Standalone.html).
// OKLCH is the source of truth there; these are the derived sRGB values.
export type Palette = {
  scheme: 'light' | 'dark';
  /** Screen ground behind the wheel and panel. */
  bg: string;
  /** Grouped surfaces: calendar, list rows, sheets. */
  surface: string;
  /** The ground behind the journal's sections, a shade deeper than the paper so each one stands apart. */
  ground: string;
  /** A section of the journal with no feeling to color it. */
  leaf: string;
  /** The note's box: clear, so what is behind it shows a little. */
  clear: string;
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
  /** Destructive actions. */
  danger: string;
  /** Wheel hub glow; matches bg so the center reads as a well in the paper. */
  hubGlow: string;
  /** Dims the page behind a sheet on a wide window. */
  scrim: string;
};

export const light: Palette = {
  scheme: 'light',
  bg: '#fbfaf7',
  surface: '#f3f0ea',
  ground: '#fbfaf7',
  leaf: '#fffefc',
  clear: 'rgba(255,255,255,0.72)',
  ink: '#1c1a18',
  inkSoft: '#5b5754',
  inkFaint: '#b9b4ad',
  hair: 'rgba(28,26,24,0.10)',
  onInk: '#fbfaf7',
  danger: '#a8382c',
  hubGlow: '#fbfaf7',
  scrim: 'rgba(23,20,15,0.55)',
};

export const dark: Palette = {
  scheme: 'dark',
  bg: '#17140f',
  surface: '#221e18',
  ground: '#17140f',
  leaf: '#221e18',
  clear: 'rgba(241,236,228,0.07)',
  ink: '#f1ece4',
  inkSoft: '#b5aea4',
  inkFaint: '#5a544c',
  hair: 'rgba(241,236,228,0.12)',
  onInk: '#17140f',
  danger: '#e6857a',
  hubGlow: '#17140f',
  scrim: 'rgba(0,0,0,0.7)',
};

export function usePalette(): Palette {
  return useScheme() === 'dark' ? dark : light;
}

// Jost sets titles: open and regular at the top of a page, semibold for the headings inside one.
// Karla carries every other word, the person's own notes among them. Both are plain and slim, bundled so
// iOS and Android share one look. Weights are separate font files, so set weight through `ui[weight]` or
// `headingFace`, never through fontWeight (Android ignores it for custom fonts).
export const fonts = {
  display: 'Jost_400Regular',
  heading: 'Jost_600SemiBold',
} as const;

/** A heading inside a screen or a sheet, over any size of the scale. */
export const headingFace = { fontFamily: fonts.heading } as const;

export const ui = {
  regular: { fontFamily: 'Karla_400Regular' },
  medium: { fontFamily: 'Karla_500Medium' },
  strong: { fontFamily: 'Karla_600SemiBold' },
} as const;

// One type scale, in points, mapped loosely onto iOS text styles.
// React Native scales these with the system font size.
//
// A line box must hold the whole face, ascender to descender, or the tail of a
// "g" is cut off: at least 1.445 times the size for Jost and 1.169 times for
// Karla. __tests__/theme.test.ts holds every size to it.
export const type = {
  display: { fontFamily: fonts.display, fontSize: 27, lineHeight: 40, letterSpacing: -0.2 },
  title: { fontFamily: fonts.display, fontSize: 27, lineHeight: 40, letterSpacing: -0.2 },
  /** The question over the wheel on a tablet held upright, where it has the width of a page. */
  ask: { fontFamily: fonts.display, fontSize: 38, lineHeight: 57, letterSpacing: -0.3 },
  /** The feeling at the top of its journal page. */
  page: { fontFamily: fonts.display, fontSize: 27, lineHeight: 40, letterSpacing: -0.2 },
  /** The day of the month beside a check-in. */
  day: { fontFamily: fonts.display, fontSize: 24, lineHeight: 35 },
  headline: { ...headingFace, fontSize: 18, lineHeight: 27 },
  body: { ...ui.regular, fontSize: 17, lineHeight: 25 },
  callout: { ...ui.regular, fontSize: 16, lineHeight: 23 },
  /** The note the person writes. */
  note: { ...ui.regular, fontSize: 17, lineHeight: 25 },
  /** The same note on its own page, to be read. */
  reading: { ...ui.regular, fontSize: 19, lineHeight: 31 },
  /** A note in the list of the journal. */
  excerpt: { ...ui.regular, fontSize: 15, lineHeight: 20 },
  footnote: { ...ui.regular, fontSize: 14, lineHeight: 20 },
  /** In a bubble on a narrow phone, so four still stand in a row. */
  slim: { ...ui.medium, fontSize: 13, lineHeight: 18 },
  caption: { ...ui.regular, fontSize: 12, lineHeight: 18 },
  tabLabel: { ...ui.medium, fontSize: 11, lineHeight: 16 },
} as const;

// Dates, times and counts stand on one line, at one width where the face has it.
export const figures: TextStyle = { fontVariant: ['lining-nums', 'tabular-nums'] };

/** Centered lines break evenly in a browser. Android does it through `textBreakStrategy`. */
export const balanced = (Platform.OS === 'web' ? { textAlign: 'center', textWrap: 'balance' } : { textAlign: 'center' }) as TextStyle;

// 4-pt spacing rhythm.
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { control: 999, box: 20, card: 14, cell: 10 } as const;

/** Minimum touch target (Android 48dp covers iOS 44pt). */
export const HIT = 48;
/** The least a target may be where many stand side by side. Each reaches `HIT` through `hitSlop`, over its neighbor's edge. */
export const HIT_CLOSE = 44;

/**
 * Every bubble hugs its words: a small choice or a button, drawn close and spaced close. The
 * touch target stays 48 points tall through `slop`, which reaches past the outline. Rows that
 * wrap stand `rowGap` apart, which leaves every bubble at least 44 points of its own.
 */
export const bubble = {
  small: { minHeight: 32, paddingHorizontal: 10 },
  button: { minHeight: 40, paddingHorizontal: 16 },
  /** On a narrow phone, so that two buttons stand side by side in either language. */
  narrow: { paddingHorizontal: 11 },
  gap: 6,
  rowGap: 12,
  slop: { small: { top: 8, bottom: 8, left: 3, right: 3 }, button: { top: 4, bottom: 4 } },
} as const;
