import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { useToTop } from '../src/ui/useToTop';

it('goes to the top once for each tap on a tab that is open, and never by itself', () => {
  const scroll = jest.fn();
  const Page = ({ taps }: { taps: number }) => {
    useToTop(taps, scroll);
    return null;
  };
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => void (tree = TestRenderer.create(<Page taps={3} />)));
  act(() => tree.update(<Page taps={3} />));
  expect(scroll).not.toHaveBeenCalled();
  act(() => tree.update(<Page taps={4} />));
  act(() => tree.update(<Page taps={4} />));
  expect(scroll).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});
