import { type, ui } from '../src/theme';

// Ascender to descender as a multiple of the font size, from the hhea table of
// each bundled font file: Jost (1070 + 375) / 1000, Karla (1834 + 504) / 2000.
const JOST = 1.445;
const KARLA = 1.169;
const BODY: string[] = Object.values(ui).map((face) => face.fontFamily);

// A shorter line box slices the tail off a "g" or a "y".
it.each(Object.entries(type))('%s leaves room for the whole letter', (_name, style) => {
  const needed = BODY.includes(style.fontFamily) ? KARLA : JOST;
  expect(style.lineHeight / style.fontSize).toBeGreaterThanOrEqual(needed);
});
