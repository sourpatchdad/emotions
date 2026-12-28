import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AccessibilityInfo, Modal, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ContextSheet } from '../src/components/checkin/ContextSheet';
import { PillButton } from '../src/components/ui/PillButton';
import '../src/i18n';

const metrics = {
  frame: { x: 0, y: 0, width: 375, height: 667 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function sheet(visible: boolean, saving = false, error: string | null = null) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <ContextSheet
        visible={visible}
        saving={saving}
        summary={[]}
        error={error}
        onCancel={jest.fn()}
        onSave={jest.fn()}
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
