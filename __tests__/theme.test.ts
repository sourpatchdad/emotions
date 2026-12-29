import { fonts, type } from '../src/theme';

// Ascender to descender as a multiple of the font size, from the hhea table of
// each bundled font file: Fraunces (1956 + 510) / 2000, Alegreya Sans (900 + 300) / 1000.
const FRAUNCES = 1.233;
const ALEGREYA = 1.2;

// A shorter line box slices the tail off a "g" or a "y".
it.each(Object.entries(type))('%s leaves room for the whole letter', (_name, style) => {
  const needed = style.fontFamily === fonts.display ? FRAUNCES : ALEGREYA;
  expect(style.lineHeight / style.fontSize).toBeGreaterThanOrEqual(needed);
});
