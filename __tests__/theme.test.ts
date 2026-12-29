import { type, ui } from '../src/theme';

// Ascender to descender as a multiple of the font size, from the hhea table of
// each bundled font file: Albert Sans (950 + 250) / 1000, Hanken Grotesk (1000 + 303) / 1000.
const ALBERT = 1.2;
const HANKEN = 1.303;
const BODY: string[] = Object.values(ui).map((face) => face.fontFamily);

// A shorter line box slices the tail off a "g" or a "y".
it.each(Object.entries(type))('%s leaves room for the whole letter', (_name, style) => {
  const needed = BODY.includes(style.fontFamily) ? HANKEN : ALBERT;
  expect(style.lineHeight / style.fontSize).toBeGreaterThanOrEqual(needed);
});
