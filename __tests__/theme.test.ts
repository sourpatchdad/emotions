import { type, ui } from '../src/theme';

// Ascender to descender as a multiple of the font size, from the hhea table of
// each bundled font file: Albert Sans (950 + 250) / 1000, Source Sans 3 (1024 + 400) / 1000.
const ALBERT = 1.2;
const SOURCE = 1.424;
const BODY: string[] = Object.values(ui).map((face) => face.fontFamily);

// A shorter line box slices the tail off a "g" or a "y".
it.each(Object.entries(type))('%s leaves room for the whole letter', (_name, style) => {
  const needed = BODY.includes(style.fontFamily) ? SOURCE : ALBERT;
  expect(style.lineHeight / style.fontSize).toBeGreaterThanOrEqual(needed);
});
