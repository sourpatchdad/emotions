import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AccessibilityInfo, Modal, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ContextSheet } from '../src/components/checkin/ContextSheet';
import { PillButton } from '../src/components/ui/PillButton';
import type { When } from '../src/components/checkin/when';
import i18n from '../src/i18n';

const metrics = {
  frame: { x: 0, y: 0, width: 375, height: 667 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const onSave = jest.fn();
const recent = { who: ['Sam', 'Mom'], where: ['Home'] };

function sheet(visible: boolean, saving = false, error: string | null = null, when: When | null = null) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <ContextSheet
        visible={visible}
        saving={saving}
        summary={[]}
        when={when}
        recent={recent}
        error={error}
        onCancel={jest.fn()}
        onSave={onSave}
      />
    </SafeAreaProvider>
  );
}

let tree: TestRenderer.ReactTestRenderer;
afterEach(() => {
  act(() => tree?.unmount());
  jest.restoreAllMocks();
});

it('honors Reduce Motion on opening the details sheet', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  await act(async () => { tree = TestRenderer.create(sheet(false)); });
  act(() => tree.update(sheet(true)));
  expect(tree.root.findByType(Modal).props.animationType).toBe('none');
});

it('locks the submitted text while saving and preserves it for retry only', async () => {
  await act(async () => { tree = TestRenderer.create(sheet(true)); });
  const fields = () => tree.root.findAllByType(TextInput);
  expect(fields()).toHaveLength(1);
  act(() => button(i18n.t('context.addWho')).props.onPress());
  act(() => button(i18n.t('context.addWhere')).props.onPress());
  expect(fields()).toHaveLength(3);
  act(() => fields()[0].props.onChangeText('A walk home'));
  act(() => tree.update(sheet(true, true)));
  expect(fields().every((n) => !n.props.editable)).toBe(true);
  expect(tree.root.findByType(PillButton).props.disabled).toBe(true);
  expect(tree.root.findByProps({ accessibilityRole: 'button', hitSlop: 4 }).props.disabled).toBe(true);
  act(() => tree.update(sheet(true, false, 'Please retry')));
  expect(fields()[0].props.value).toBe('A walk home');
  expect(fields()[0].props.editable).toBe(true);
  act(() => tree.update(sheet(false)));
  act(() => tree.update(sheet(true)));
  expect(fields()[0].props.value).toBe('');
});

const button = (label: string) =>
  tree.root.findAll((n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === label)[0];
const column = (key: string) =>
  tree.root.findAll((n) => n.props.accessibilityRole === 'adjustable' && n.props.accessibilityLabel === i18n.t(key))[0];
const step = (key: string, actionName: 'increment' | 'decrement') =>
  act(() => column(key).props.onAccessibilityAction({ nativeEvent: { actionName } }));
const bubble = (key: string) =>
  tree.root.findAll(
    (n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel?.startsWith(`${i18n.t(key)}: `),
  )[0];
const save = () => {
  act(() => tree.root.findByType(PillButton).props.onPress());
  return onSave.mock.calls[onSave.mock.calls.length - 1][0];
};

it('fills who and where from recent answers, and takes one back on a second tap', async () => {
  await act(async () => { tree = TestRenderer.create(sheet(true)); });
  act(() => button('Mom').props.onPress());
  act(() => button('Home').props.onPress());
  expect(button('Mom').props.accessibilityState.selected).toBe(true);
  expect(save()).toEqual({ who: 'Mom', what: '', where: 'Home', when: null });
  act(() => button('Mom').props.onPress());
  expect(save().who).toBe('');
});

it('opens a line for a name not offered, and keeps it open while the name changes', async () => {
  await act(async () => { tree = TestRenderer.create(sheet(true)); });
  const line = () => tree.root.findAllByType(TextInput).find((n) => n.props.accessibilityLabel === i18n.t('context.who'));
  act(() => button('Mom').props.onPress());
  expect(line()).toBeUndefined();
  act(() => button(i18n.t('context.addWho')).props.onPress());
  expect(line()?.props.value).toBe('');
  act(() => line()?.props.onChangeText('Sam'));
  expect(line()?.props.value).toBe('Sam');
  act(() => line()?.props.onChangeText('Sam and Ana'));
  expect(save().who).toBe('Sam and Ana');
  act(() => button('Mom').props.onPress());
  expect(line()).toBeUndefined();
  expect(save().who).toBe('Mom');
});

it('shows the day and time small, and saves for now unless one is scrolled', async () => {
  jest.useFakeTimers({ now: new Date(2026, 2, 10, 15, 20) });
  try {
    await act(async () => { tree = TestRenderer.create(sheet(true)); });
    expect(bubble('context.day').props.accessibilityLabel).toBe('Day: Tue, Mar 10');
    expect(bubble('context.time').props.accessibilityLabel).toMatch(/^Time: 3:20\sPM$/);
    act(() => bubble('context.time').props.onPress());
    expect(save().when).toBeNull();
    step('context.minute', 'decrement');
    expect(save().when).toEqual({ day: '2026-03-10', minutes: 15 * 60 + 19 });
    step('context.half', 'decrement');
    expect(save().when.minutes).toBe(3 * 60 + 19);
    act(() => bubble('context.day').props.onPress());
    step('context.day', 'decrement');
    expect(save().when).toEqual({ day: '2026-03-09', minutes: 3 * 60 + 19 });
  } finally {
    jest.useRealTimers();
  }
});

it('settles on the row a scroll stops at, and brings a time to come back to now', async () => {
  jest.useFakeTimers({ now: new Date(2026, 2, 10, 15, 20) });
  try {
    await act(async () => { tree = TestRenderer.create(sheet(true)); });
    act(() => bubble('context.time').props.onPress());
    const scroll = (key: string, row: number) => {
      const view = column(key).findAll((n) => typeof n.props.onScroll === 'function')[0];
      act(() => view.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: row * 40 } } }));
      act(() => { jest.advanceTimersByTime(200); });
    };
    scroll('context.hour', 1);
    expect(save().when.minutes).toBe(13 * 60 + 20);
    scroll('context.hour', 11);
    expect(save().when.minutes).toBe(15 * 60 + 20);
  } finally {
    jest.useRealTimers();
  }
});

it('opens on the time chosen over the wheel', async () => {
  const when = { day: '2020-05-06', minutes: 12 * 60 };
  await act(async () => { tree = TestRenderer.create(sheet(false, false, null, when)); });
  act(() => tree.update(sheet(true, false, null, when)));
  expect(save().when).toEqual(when);
});

it('logs the whole day in one tap, and gives the time back on a second', async () => {
  jest.useFakeTimers({ now: new Date(2026, 2, 10, 15, 20) });
  try {
    await act(async () => { tree = TestRenderer.create(sheet(true)); });
    act(() => bubble('context.time').props.onPress());
    act(() => button(i18n.t('context.allDay')).props.onPress());
    expect(save().when).toEqual({ day: '2026-03-10', minutes: 15 * 60 + 20, allDay: true });
    expect(column('context.hour')).toBeUndefined();
    act(() => button(i18n.t('context.allDay')).props.onPress());
    expect(save().when).toEqual({ day: '2026-03-10', minutes: 15 * 60 + 20 });
  } finally {
    jest.useRealTimers();
  }
});

it('points to the keyboard where the app cannot type speech by itself', async () => {
  await act(async () => { tree = TestRenderer.create(sheet(true)); });
  expect(button(i18n.t('context.say'))).toBeDefined();
});
