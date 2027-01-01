import React from 'react';
import { Appearance, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';

const mockStore = new Map<string, string>();
jest.mock('../src/settings/store', () => ({
  readSetting: (key: string) => mockStore?.get(key) ?? null,
  writeSetting: (key: string, value: string) => void mockStore.set(key, value),
}));
let mockDevice: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockDevice }));

import { setAppearance } from '../src/settings/appearance';
import { usePalette } from '../src/theme';

const Page = () => <Text>{usePalette().scheme}</Text>;
let tree: TestRenderer.ReactTestRenderer;
const scheme = () => tree.root.findByType(Text).props.children;

beforeEach(() => {
  mockDevice = 'light';
  act(() => setAppearance('device'));
  act(() => {
    tree = TestRenderer.create(<Page />);
  });
});
afterEach(() => act(() => tree.unmount()));

it('follows the device until the person chooses', () => {
  expect(scheme()).toBe('light');
  mockDevice = 'dark';
  act(() => tree.update(<Page />));
  expect(scheme()).toBe('dark');
});

it('applies a choice at once, over the device, and saves it', () => {
  act(() => setAppearance('dark'));
  expect(scheme()).toBe('dark');
  expect(mockStore.get('settings.appearance')).toBe('dark');
  mockDevice = 'dark';
  act(() => setAppearance('light'));
  expect(scheme()).toBe('light');
});

it('tells iOS too, for the keyboard, the questions and the share sheet', () => {
  const told = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);
  act(() => setAppearance('dark'));
  act(() => setAppearance('device'));
  expect(told.mock.calls).toEqual([['dark'], ['auto']]);
  told.mockRestore();
});

it.each([
  ['dark', 'dark'],
  ['sepia', 'light'],
])('starts from the saved choice, and ignores one it does not know: %s', (saved, shown) => {
  mockStore.set('settings.appearance', saved);
  // The module reads the choice as it loads, as it does when the app starts.
  jest.isolateModules(() => {
    const r = require('react') as typeof React;
    const { create, act: run } = require('react-test-renderer') as typeof TestRenderer;
    const fresh = require('../src/settings/appearance') as typeof import('../src/settings/appearance');
    let seen = '';
    const Probe = () => {
      seen = fresh.useScheme();
      return null;
    };
    run(() => void create(r.createElement(Probe)));
    expect(seen).toBe(shown);
  });
});
