import React from 'react';
import { Circle, Path, Rect } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FAMILIES } from '../src/domain/vocabulary';
import { EntryPainting } from '../src/features/journal/EntryPainting';
import { familyColor } from '../src/features/wheel/wheelColors';
import { dark, light } from '../src/theme';
import { faintColor, luminance, mix } from '../src/ui/dayColor';
import { made } from './helpers/screen';

let mockScheme: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockScheme }));
afterEach(() => {
  mockScheme = 'light';
});

const AT = new Date(2026, 5, 10, 18, 40);
/** What is drawn, without the ids React makes up for each picture. */
const drawn = (node: React.ReactElement) => {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(node);
  });
  const text = JSON.stringify(tree.toJSON());
  act(() => tree.unmount());
  return text.replace(/_r_\w+?_/g, '');
};
const paint = (id: string, over = {}, at = AT) => drawn(<EntryPainting checkIn={made(id, at, over)} width={390} height={300} shape="foot" />);

it('is the same picture every time', () => {
  expect(paint('a')).toBe(paint('a'));
  const edge = <EntryPainting checkIn={made('a', AT)} shape="edge" section="#fbeeda" />;
  expect(drawn(edge)).toBe(drawn(edge));
});

it('does not change with the words written on a check-in', () => {
  expect(paint('a', { what: 'A note.', who: 'Someone', starred: true })).toBe(paint('a'));
});

it('gives each check-in its own, and follows its feelings and its hour', () => {
  const all = [
    paint('a'),
    paint('b'),
    paint('a', { entries: [{ coreId: 'fear', nuanceId: 'fear.anxious', symptomId: null }] }),
    paint('a', { entries: [] }),
    paint('a', {}, new Date(2026, 5, 10, 8)),
    paint('a', {}, new Date(2026, 5, 10, 23)),
  ];
  expect(new Set(all).size).toBe(all.length);
});

/** Every color a picture is painted in. */
const colorsOf = (node: React.ReactElement) => {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(node);
  });
  const fills = [Circle, Path, Rect].flatMap((part) => tree.root.findAllByType(part as React.ComponentType<{ fill?: string; stroke?: string }>).flatMap((n) => [String(n.props.fill), String(n.props.stroke)]));
  act(() => tree.unmount());
  return [...new Set(fills.filter((fill) => /^#[0-9a-f]{6}$/i.test(fill)))];
};

it.each([light, dark])('leaves the words over it easy to read, $scheme', (p) => {
  mockScheme = p.scheme;
  const ink = luminance(p.ink);
  for (const hour of [7, 13, 18, 23]) {
    for (const [i, { id }] of [...FAMILIES, { id: null }].entries()) {
      const section = id ? faintColor(familyColor(id)!, p) : p.surface;
      const over = { entries: id ? [{ coreId: id, nuanceId: null, symptomId: null }] : [] };
      const painted = colorsOf(<EntryPainting checkIn={made(`${hour}-${i}`, new Date(2026, 5, 10, hour), over)} shape="edge" section={section} />);
      expect(painted.length).toBeGreaterThan(10);
      // Where it fades, a color lies anywhere between its own and the section's.
      for (const under of painted.flatMap((color) => [color, mix(section, color, 0.5), section])) {
        const [low, high] = [ink, luminance(under)].sort((a, b) => a - b);
        expect((high + 0.05) / (low + 0.05)).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});
