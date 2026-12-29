import React from 'react';
import { ScrollView } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { WeekRings } from '../src/components/checkin/WeekRings';

const onWeek = jest.fn();
const strip = (week: string) => (
  <WeekRings
    width={400} thisWeek="2026-12-27" today="2026-12-29" selected="2026-12-29" week={week} onWeek={onWeek}
    onSelect={jest.fn()} byDay={new Map()} picking={[]} locale="en-US" weekStart={0}
  />
);
let tree: TestRenderer.ReactTestRenderer;
const list = () => tree.root.findByType(ScrollView);
const pages = () => React.Children.toArray(list().props.children) as React.ReactElement<{ children: unknown }>[];
const scroll = (page: number, width = 400) =>
  act(() => list().props.onScroll({ nativeEvent: { contentOffset: { x: page * 400 }, layoutMeasurement: { width } } }));

beforeEach(() => {
  jest.useFakeTimers();
  onWeek.mockReset();
  act(() => void (tree = TestRenderer.create(strip('2026-12-27'))));
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

it('keeps every week in its place whichever one is on screen, so a phone cannot lose count', () => {
  const before = pages().map((p) => p.key);
  expect(before).toHaveLength(104);
  act(() => tree.update(strip('2026-11-15')));
  expect(pages().map((p) => p.key)).toEqual(before);
  // Only the weeks around the one on screen are drawn.
  expect(pages().filter((p) => p.props.children).length).toBe(5);
});

it('stays put when the browser moves it before anyone has touched it', () => {
  scroll(97);
  expect(onWeek).not.toHaveBeenCalled();
});

it('follows a finger, even right after it was sent to a week', () => {
  act(() => list().props.onTouchStart());
  scroll(102);
  expect(onWeek).toHaveBeenCalledWith('2026-12-20');
});

it('ignores a hidden tab', () => {
  jest.advanceTimersByTime(1000);
  scroll(0, 0);
  expect(onWeek).not.toHaveBeenCalled();
});
