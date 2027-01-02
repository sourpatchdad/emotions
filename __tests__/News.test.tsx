import React from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { News } from '../src/ui/News';

it('is announced on iOS, once for each thing it says, and read by itself elsewhere', () => {
  const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => undefined);
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => void (tree = TestRenderer.create(<News>{''}</News>)));
  expect(said).not.toHaveBeenCalled();
  act(() => tree.update(<News>Your copy was saved.</News>));
  act(() => tree.update(<News>Your copy was saved.</News>));
  expect(said.mock.calls).toEqual([['Your copy was saved.', { queue: true }]]);
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  act(() => tree.update(<News now>It failed.</News>));
  expect(said).toHaveBeenCalledTimes(1);
  os.restore();
  said.mockRestore();
});
