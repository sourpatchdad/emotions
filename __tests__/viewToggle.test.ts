import { segmentColors } from '../src/components/history/ViewToggle';
import { dark, light } from '../src/theme';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

it.each([['light', light], ['dark', dark]] as const)(
  'the chosen Day / Month segment outline stands 3:1 off the track and keeps its label at 4.5:1 in %s',
  (_name, p) => {
    const { fill, edge } = segmentColors(p);
    expect(contrast(edge, p.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(edge, fill)).toBeGreaterThanOrEqual(3);
    expect(contrast(fill, p.ink)).toBeGreaterThanOrEqual(4.5);
  },
);
