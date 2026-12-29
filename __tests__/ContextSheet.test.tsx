import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AccessibilityInfo, Modal, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ContextSheet } from '../src/components/checkin/ContextSheet';
import { PillButton } from '../src/components/ui/PillButton';
import i18n from '../src/i18n';

const metrics = {
  frame: { x: 0, y: 0, width: 375, height: 667 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const onSave = jest.fn();
const recent = { who: ['Sam', 'Mom'], where: ['Home'] };

function sheet(visible: boolean, saving = false, error: string | null = null, day: string | null = null) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <ContextSheet
        visible={visible}
        saving={saving}
        summary={[]}
        day={day}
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
  expect(fields()).toHaveLength(3);
  act(() => fields()[0].props.onChangeText('Sam'));
  act(() => tree.update(sheet(true, true)));
  expect(fields().every((n) => !n.props.editable)).toBe(true);
  expect(tree.root.findByType(PillButton).props.disabled).toBe(true);
  expect(tree.root.findByProps({ accessibilityRole: 'button', hitSlop: 4 }).props.disabled).toBe(true);
  act(() => tree.update(sheet(true, false, 'Please retry')));
  expect(fields()[0].props.value).toBe('Sam');
  expect(fields()[0].props.editable).toBe(true);
  act(() => tree.update(sheet(false)));
  act(() => tree.update(sheet(true)));
  expect(fields()[0].props.value).toBe('');
});

const button = (label: string) =>
  tree.root.findAll((n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === label)[0];
const textButton = (label: string) => {
  let node = tree.root.findAll((n) => n.props.children === label)[0].parent!;
  while (!node.props.onPress) node = node.parent!;
  return node;
};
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

it('saves for now unless the time is changed, and can go back to now', async () => {
  jest.useFakeTimers({ now: new Date(2026, 2, 10, 15, 20) });
  try {
    await act(async () => { tree = TestRenderer.create(sheet(true)); });
    expect(save().when).toBeNull();
    act(() => textButton(i18n.t('context.changeWhen')).props.onPress());
    expect(save().when).toEqual({ day: '2026-03-10', minutes: 15 * 60 });
    expect(button(i18n.t('context.nextDay')).props.disabled).toBe(true);
    expect(button(i18n.t('context.later')).props.disabled).toBe(true);
    act(() => button(i18n.t('context.previousDay')).props.onPress());
    act(() => button(i18n.t('settings.evening')).props.onPress());
    expect(save().when).toEqual({ day: '2026-03-09', minutes: 20 * 60 });
    act(() => textButton(i18n.t('context.useNow')).props.onPress());
    expect(save().when).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

it('opens on the day picked in History', async () => {
  await act(async () => { tree = TestRenderer.create(sheet(false, false, null, '2020-05-06')); });
  act(() => tree.update(sheet(true, false, null, '2020-05-06')));
  expect(save().when).toEqual({ day: '2020-05-06', minutes: 12 * 60 });
});

it('logs the whole day in one tap, and gives the time back on a second', async () => {
  jest.useFakeTimers({ now: new Date(2026, 2, 10, 15, 20) });
  try {
    await act(async () => { tree = TestRenderer.create(sheet(true)); });
    act(() => button(i18n.t('context.allDay')).props.onPress());
    expect(save().when).toEqual({ day: '2026-03-10', minutes: 15 * 60, allDay: true });
    expect(button(i18n.t('context.earlier'))).toBeUndefined();
    act(() => button(i18n.t('context.allDay')).props.onPress());
    expect(save().when).toEqual({ day: '2026-03-10', minutes: 15 * 60 });
  } finally {
    jest.useRealTimers();
  }
});
