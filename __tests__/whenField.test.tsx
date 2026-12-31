import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import type { When } from '../src/domain/when';
import i18n from '../src/i18n';
import { ROW } from '../src/ui/ScrollColumn';
import { WhenField } from '../src/ui/entry/WhenField';

let page: ReactTestRenderer;
let when: When;
beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 5, 12, 20, 0) });
  await i18n.changeLanguage('en');
});
afterEach(() => {
  act(() => page.unmount());
  jest.useRealTimers();
});

function Host() {
  const [value, set] = useState<When>({ day: '2026-06-12', minutes: 9 * 60 });
  when = value;
  return <WhenField value={value} onChange={set} />;
}
const press = (label: RegExp) => act(() => page.root.findAll((n) => label.test(n.props.accessibilityLabel ?? '') && n.props.onPress)[0].props.onPress());
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));
/** Gives everything a height, which an opening fold waits for. */
const layOut = () =>
  act(() => page.root.findAll((n: ReactTestInstance) => typeof n.type === 'string' && n.props.onLayout).forEach((n) => n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 120 } } })));
const flick = (column: number, y: number) => act(() => page.root.findAllByType(ScrollView)[column].props.onScroll({ nativeEvent: { contentOffset: { y } } }));
const openTime = () => {
  act(() => void (page = create(<Host />)));
  press(/^Time/);
  layOut();
  wait(1000);
};

it('stays all day when the hour was still turning', () => {
  openTime();
  flick(0, 11 * ROW);
  wait(60);
  press(/all day/i);
  expect(when.allDay).toBe(true);
  wait(1000);
  expect(when).toEqual({ day: '2026-06-12', minutes: 9 * 60, allDay: true });
});

it('keeps the hour and the minute when both were still turning as it closed', () => {
  openTime();
  flick(0, 11 * ROW);
  flick(1, 30 * ROW);
  press(/^Time/);
  wait(1000);
  expect(when).toEqual({ day: '2026-06-12', minutes: 11 * 60 + 30 });
});
