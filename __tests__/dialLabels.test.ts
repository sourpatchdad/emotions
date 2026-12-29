import { textWidth } from '../components/wheelLabels';
import { HUB, dialLabels } from '../src/components/moments/dialLabels';
import { EMOTIONS } from '../src/data/emotions';
import { labelFor } from '../src/data/lookup';

const names = (lang: 'en' | 'es') => EMOTIONS.map((e) => labelFor(e.id, lang));
const span = 180 / EMOTIONS.length;

describe.each(['en', 'es'] as const)('words on the Moments dial (%s)', (lang) => {
  it('lie across their wedges on a common phone', () => {
    const { size, along } = dialLabels(names(lang), 179, span, 1);
    expect(along).toBe(false);
    expect(size).toBeGreaterThanOrEqual(15);
  });

  it.each([144, 171.5, 179, 199])('grow with the phone text size at radius %d', (radius) => {
    const usual = dialLabels(names(lang), radius, span, 1);
    const large = dialLabels(names(lang), radius, span, 1.3);
    expect(large.size).toBeGreaterThan(usual.size * 1.02);
    expect(large.size).toBeGreaterThanOrEqual(16);
  });

  it.each([144, 171.5, 179, 199, 210])('never pass the hub or the rim at radius %d', (radius) => {
    for (const scale of [1, 1.15, 1.3, 2]) {
      const { size, along } = dialLabels(names(lang), radius, span, scale);
      const longest = Math.max(...names(lang).map((n) => textWidth(n, size, true)));
      const room = along ? radius * (1 - HUB) : 2 * radius * 0.75 * Math.sin((span * Math.PI) / 360);
      expect(longest).toBeLessThan(room);
    }
  });
});
