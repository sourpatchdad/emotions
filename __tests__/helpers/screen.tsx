import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ShellContext, type Shell } from '../../src/app/shell';
import type { CheckIn } from '../../src/domain/checkIn';
import { CheckInsProvider } from '../../src/storage';
import { memoryStore } from './memoryStore';

const metrics = { frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

/** Puts a page on screen over a store of made-up check-ins, with the app around it standing in. */
export async function show(page: React.ReactElement, checkIns: readonly CheckIn[] = [], store = memoryStore(checkIns)) {
  const shell = { openSettings: jest.fn(), openCheckIn: jest.fn(), checkInOn: jest.fn(), showInJournal: jest.fn(), openPatterns: jest.fn(), share: jest.fn() } satisfies Shell;
  const wrap = (inside: React.ReactElement) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <ShellContext.Provider value={shell}>
        <CheckInsProvider openStore={openStore}>{inside}</CheckInsProvider>
      </ShellContext.Provider>
    </SafeAreaProvider>
  );
  const openStore = async () => store;
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(wrap(page));
  });
  const { root } = tree;
  const pressable = (label: string | RegExp) =>
    root.findAll((n) => {
      const said = n.props.accessibilityLabel ?? n.props.label;
      return typeof n.props.onPress === 'function' && typeof said === 'string' && (typeof label === 'string' ? said === label : label.test(said));
    });
  return {
    root,
    store,
    shell,
    update: (next: React.ReactElement) => act(async () => tree.update(wrap(next))),
    close: () => act(async () => tree.unmount()),
    /** Every line of text on screen. */
    texts: () => root.findAllByType(Text).map((n) => [n.props.children].flat().join('')),
    has: (label: string | RegExp) => pressable(label).length > 0,
    async press(label: string | RegExp) {
      const [first] = pressable(label);
      if (!first) throw new Error(`Nothing to press called ${label}`);
      await act(async () => first.props.onPress());
    },
  };
}

/** A made-up check-in. */
export const made = (id: string, at: Date, over: Partial<CheckIn> = {}): CheckIn => ({
  id,
  createdAt: at.toISOString(),
  direction: 'inside-out',
  entries: [{ coreId: 'joy', nuanceId: 'joy.grateful', symptomId: null }],
  who: null,
  what: null,
  where: null,
  ...over,
});
