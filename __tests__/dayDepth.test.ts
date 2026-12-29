import { EMOTIONS } from '../src/data/emotions';
import { labelColorOn } from '../components/EmotionWheel';
import { TINT, WASH, acrossStops } from '../src/components/checkin/FeelingWash';
import { coreColor } from '../src/components/history/coreColor';
import { DEPTHS, blendStops, depthColor, ringColors } from '../src/components/history/dayDepth';
import { dark, light } from '../src/theme';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(color: number[]): number {
  const [r, g, b] = color
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: number[], b: number[]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe.each([light, dark])('day colors in $scheme', (palette) => {
  const cores = EMOTIONS.map((e) => coreColor(e.id, palette.scheme)!);

  it('moves away from the paper with each check-in, then holds', () => {
    for (const core of cores) {
      const steps = Array.from({ length: DEPTHS }, (_, i) =>
        contrast(rgb(depthColor(core, palette, i + 1)), rgb(palette.bg)),
      );
      expect([...steps].sort((a, b) => a - b)).toEqual(steps);
      expect(new Set(steps).size).toBe(DEPTHS);
      expect(depthColor(core, palette, DEPTHS + 3)).toBe(depthColor(core, palette, DEPTHS));
    }
  });

  it('keeps the words on the journal page readable where its color is strongest', () => {
    const paper = rgb(palette.bg);
    for (const core of cores) {
      const top = rgb(core).map((c, i) => c * WASH[palette.scheme] + paper[i] * (1 - WASH[palette.scheme]));
      expect(contrast(rgb(palette.ink), top)).toBeGreaterThanOrEqual(4.5);
      const box = rgb(core).map((c, i) => c * TINT[palette.scheme] + paper[i] * (1 - TINT[palette.scheme]));
      expect(contrast(rgb(palette.inkSoft), box)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('puts each feeling color on the journal page once, in order', () => {
    const [a, b, c] = cores;
    expect(new Set(acrossStops([a, a]).map((s) => s.color))).toEqual(new Set([a]));
    const stops = acrossStops([a, b, c]);
    expect(stops.filter((s) => s.left > 0.999).map((s) => s.color)).toEqual([a, b, c]);
    expect(stops.map((s) => s.offset)).toEqual([...stops.map((s) => s.offset)].sort((x, y) => x - y));
  });

  // The number takes its color from the first feeling and may sit on the fade into the next.
  it('keeps the day number readable on every color and every fade', () => {
    for (let n = 1; n <= DEPTHS; n++) {
      const fills = cores.map((c) => depthColor(c, palette, n));
      for (const first of fills) {
        const number = rgb(labelColorOn(first));
        for (const from of fills) {
          for (const to of fills) {
            for (let t = 0; t <= 1; t += 0.1) {
              const mixed = rgb(from).map((v, i) => v * (1 - t) + rgb(to)[i] * t);
              expect(contrast(number, mixed)).toBeGreaterThanOrEqual(4.5);
            }
          }
        }
      }
    }
  });
});

describe('blendStops', () => {
  it('gives each feeling its share and fades around the edge between two', () => {
    expect(blendStops([{ color: 'a', share: 1 }, { color: 'b', share: 1 }])).toEqual([
      { offset: 0, color: 'a' },
      { offset: 0.375, color: 'a' },
      { offset: 0.625, color: 'b' },
      { offset: 1, color: 'b' },
    ]);
  });

  it('never runs one fade into the next', () => {
    const offsets = blendStops([5, 1, 1, 3].map((share, i) => ({ color: String(i), share }))).map((s) => s.offset);
    expect([...offsets].sort((a, b) => a - b)).toEqual(offsets);
  });
});

describe('ringColors', () => {
  const amber = { color: '#f0a51a', share: 1 };
  const blue = { color: '#00a5f5', share: 1 };

  it('is empty without feelings and one softened color with one', () => {
    expect(ringColors([], light)).toEqual([]);
    expect(ringColors([amber], light)).toEqual([depthColor(amber.color, light, 3)]);
  });

  it('closes without an edge and shows every feeling', () => {
    const ring = ringColors([amber, blue], light);
    expect(ring[0]).toBe(ring[ring.length - 1]);
    expect(ring).toContain(depthColor(amber.color, light, 3));
    expect(ring).toContain(depthColor(blue.color, light, 3));
  });
});
