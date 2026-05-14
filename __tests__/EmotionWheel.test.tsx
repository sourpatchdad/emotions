import React from 'react';
import TestRenderer from 'react-test-renderer';
import EmotionWheel from '../components/EmotionWheel';

describe('EmotionWheel', () => {
  it('renders without crashing', () => {
    const tree = TestRenderer.create(
      <EmotionWheel
        direction="inside-out"
        onSelect={() => {}}
        onActiveRingChange={() => {}}
      />,
    );
    expect(tree.toJSON()).toBeTruthy();
    tree.unmount();
  });
});
