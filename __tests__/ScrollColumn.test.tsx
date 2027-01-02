import React from 'react';
import * as Haptics from 'expo-haptics';
import { Platform, ScrollView } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ROW, ScrollColumn } from '../src/ui/ScrollColumn';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
let tree: TestRenderer.ReactTestRenderer;
let index = 4;
const chosen = jest.fn((i: number) => {
  index = i;
});
const draw = () => <ScrollColumn label="Day" items={days} index={index} onChange={chosen} />;
const rows = () => tree.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.focusable === false && typeof n.type !== 'string');
const tap = (row: number) =>
  act(() => {
    rows()[row].props.onPress();
    tree.update(draw());
  });
const passes = (row: number) => act(() => tree.root.findByType(ScrollView).props.onScroll({ nativeEvent: { contentOffset: { y: row * ROW } } }));

beforeEach(() => {
  jest.useFakeTimers();
  index = 4;
  chosen.mockClear();
});
afterEach(() => {
  act(() => tree.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('keeps the row that was tapped, not one it was passing', () => {
  act(() => void (tree = TestRenderer.create(draw())));
  tap(3);
  passes(3.6);
  tap(2);
  passes(3);
  act(() => jest.advanceTimersByTime(200));
  expect(index).toBe(2);
  // A hand takes over again.
  act(() => tree.root.findByType(ScrollView).props.onScrollBeginDrag());
  passes(1);
  act(() => jest.advanceTimersByTime(200));
  expect(index).toBe(1);
});

it('clicks for each row a hand turns it past, and not while it moves by itself', () => {
  const click = jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
  click.mockClear();
  act(() => void (tree = TestRenderer.create(draw())));
  const at = (row: number) => {
    act(() => jest.advanceTimersByTime(40));
    passes(row);
  };
  at(4);
  tap(2);
  at(3);
  at(2);
  expect(click).not.toHaveBeenCalled();
  act(() => jest.advanceTimersByTime(200));
  act(() => tree.root.findByType(ScrollView).props.onScrollBeginDrag());
  at(2.2);
  expect(click).not.toHaveBeenCalled();
  at(1);
  at(0);
  // Pulled past its end.
  at(-0.4);
  expect(click).toHaveBeenCalledTimes(2);
  expect(tree.root.findByType(ScrollView).props.scrollsToTop).toBe(false);
});

it('is one stop for a keyboard in a browser, and changes only by its own keys', () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  act(() => void (tree = TestRenderer.create(draw())));
  const column = tree.root.findAll((n) => typeof n.props.onKeyDown === 'function')[0];
  expect(column.props).toMatchObject({ tabIndex: 0, 'aria-valuetext': 'Fri' });
  expect(rows().map((r) => r.props.tabIndex)).toEqual(days.map(() => -1));
  const key = (k: string) => act(() => column.props.onKeyDown({ key: k, preventDefault: jest.fn() }));
  key('Tab');
  key('ArrowDown');
  expect(chosen).not.toHaveBeenCalled();
  key('ArrowUp');
  expect(chosen).toHaveBeenLastCalledWith(3);
});
