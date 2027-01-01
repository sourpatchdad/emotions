import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Swap } from '../src/ui/Swap';
import { Unfold } from '../src/ui/Unfold';

let mockStill = false;
jest.mock('../src/ui/useReduceMotion', () => ({ useReduceMotion: () => mockStill }));

let page: ReactTestRenderer;
const words = () => page.root.findAllByType(Text).map((n) => n.props.children);
const draw = (node: React.ReactElement) => act(() => (page ? page.update(node) : void (page = create(node))));
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => page.unmount());
  page = undefined as never;
  mockStill = false;
  jest.useRealTimers();
});

const swap = (id: string) => (
  <Swap id={id}>
    <Text>{id}</Text>
  </Swap>
);
const hidden = () => page.root.findAll((n) => n.props['aria-hidden'] === true && n.props.importantForAccessibility === 'no-hide-descendants').length > 0;

it('holds the last thing while it fades, out of reach, and then lets it go', () => {
  draw(swap('one'));
  draw(swap('two'));
  expect(words()).toEqual(['two', 'one']);
  expect(hidden()).toBe(true);
  wait(1000);
  expect(words()).toEqual(['two']);
  expect(hidden()).toBe(false);
});

it('ends on the last of several changes', () => {
  draw(swap('one'));
  draw(swap('two'));
  wait(40);
  draw(swap('one'));
  wait(40);
  draw(swap('three'));
  wait(1000);
  expect(words()).toEqual(['three']);
});

it('changes at once with Reduce Motion', () => {
  mockStill = true;
  draw(swap('one'));
  draw(swap('two'));
  expect(words()).toEqual(['two']);
});

it('keeps what it held until it has closed', () => {
  const fold = (open: boolean) => <Unfold open={open}>{open ? <Text>inside</Text> : null}</Unfold>;
  draw(fold(true));
  draw(fold(false));
  expect(words()).toEqual(['inside']);
  wait(1000);
  expect(words()).toEqual([]);
});

it('takes no more taps once it closes, and says nothing to a screen reader', () => {
  const fold = (open: boolean) => <Unfold open={open}>{open ? <Text>inside</Text> : null}</Unfold>;
  const closed = () => page.root.findAll((n) => n.props.pointerEvents === 'none' && n.props.importantForAccessibility === 'no-hide-descendants' && n.props.accessibilityElementsHidden === true).length > 0;
  draw(fold(true));
  expect(closed()).toBe(false);
  draw(fold(false));
  expect(closed()).toBe(true);
  draw(fold(true));
  expect(closed()).toBe(false);
});

// A phone gives no height to what stands in the flow of a box with none. The bar with Save on it never came that way.
it('measures what it opens apart from its own height, and only then lets it stand in the page', () => {
  const fold = (open: boolean) => <Unfold open={open}>{open ? <Text>Save</Text> : null}</Unfold>;
  const inner = () => page.root.find((n) => n.type === View && !!n.props.onLayout);
  const style = () => StyleSheet.flatten(inner().props.style);
  const outer = () => StyleSheet.flatten(page.root.findByType(Animated.View).props.style);
  draw(fold(false));
  draw(fold(true));
  expect(style()).toMatchObject({ position: 'absolute', left: 0, right: 0 });
  act(() => inner().props.onLayout({ nativeEvent: { layout: { height: 83 } } }));
  wait(1000);
  expect(style().position).toBeUndefined();
  expect(outer().height).toBeUndefined();
  expect(words()).toEqual(['Save']);
});
