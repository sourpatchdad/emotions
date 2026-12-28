import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

// Pre-bind the dimensions hook to a stable value so test renders don't depend
// on a real Dimensions module (which jest-expo lazy-loads and tears down mid-test).
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 2, fontScale: 1 }),
}));

import EmotionWheel, { buildSegments, labelColorOn } from '../components/EmotionWheel';
import { EMOTIONS } from '../src/data/emotions';
import { getEmotions } from '../src/data/lookup';
import { dark, light } from '../src/theme';

describe('EmotionWheel', () => {
  it('renders without crashing', () => {
    let tree: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      tree = TestRenderer.create(
        <EmotionWheel
          emotions={EMOTIONS}
          palette={light}
          layout={{ width: 360, height: 360, scale: 0.77 }}
          a11y={{ label: 'Feelings wheel', hint: 'hint', value: (r, n) => `${r}: ${n}` }}
          direction="inside-out"
          selections={{ core: null, nuance: null, symptom: null }}
          stage="core"
          onPick={() => {}}
          onDeselect={() => {}}
          onHover={() => {}}
        />,
      );
    });
    expect(tree?.toJSON()).toBeTruthy();
    act(() => {
      tree?.unmount();
    });
  });

  it('renders a finished selection in dark mode', () => {
    let tree: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      tree = TestRenderer.create(
        <EmotionWheel
          emotions={getEmotions('es')}
          palette={dark}
          layout={{ width: 390, height: 470, scale: 1 }}
          a11y={{ label: 'Rueda', hint: 'hint', value: (r, n) => `${r}: ${n}` }}
          direction="outside-in"
          selections={{ core: 0, nuance: 0, symptom: 0 }}
          stage="done"
          onPick={() => {}}
          onDeselect={() => {}}
          onHover={() => {}}
        />,
      );
    });
    expect(tree?.toJSON()).toBeTruthy();
    act(() => tree?.unmount());
  });

  it('carries stable ids into segments', () => {
    const built = buildSegments(EMOTIONS);
    expect(built.core[0].id).toBe('joy');
    expect(built.nuance[0].id).toBe('joy.excited');
    expect(built.symptom[0].id).toBe('joy.excited.racing-heart');
  });

  it('picks the higher-contrast label color', () => {
    expect(labelColorOn('#f2d35b')).toBe('#1c1a18');
    expect(labelColorOn('#3b4fa0')).toBe('#ffffff');
  });
});
