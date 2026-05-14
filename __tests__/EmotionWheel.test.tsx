import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

// Pre-bind the dimensions hook to a stable value so test renders don't depend
// on a real Dimensions module (which jest-expo lazy-loads and tears down mid-test).
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 2, fontScale: 1 }),
}));

import EmotionWheel from '../components/EmotionWheel';

describe('EmotionWheel', () => {
  it('renders without crashing', () => {
    let tree: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      tree = TestRenderer.create(
        <EmotionWheel
          direction="inside-out"
          selections={{ core: null, nuance: null, symptom: null }}
          stage="core"
          onPick={() => {}}
          onDeselect={() => {}}
          onHover={() => {}}
          rotation={0}
          setRotation={() => {}}
        />,
      );
    });
    expect(tree?.toJSON()).toBeTruthy();
    act(() => {
      tree?.unmount();
    });
  });
});
