import { FAMILIES } from '../src/domain/vocabulary';
import { familyColor } from '../src/features/wheel/wheelColors';
import { dark, light, type, ui } from '../src/theme';
import { faintColor } from '../src/ui/dayColor';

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

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

it.each([light, dark])('soft ink reads on the journal and on every section of it, $scheme', (p) => {
  for (const paper of [p.ground, p.surface, p.leaf, ...FAMILIES.map((f) => faintColor(familyColor(f.id)!, p))]) {
    expect(contrast(p.inkSoft, paper)).toBeGreaterThanOrEqual(4.5);
  }
});
