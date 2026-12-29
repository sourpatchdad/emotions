import React from 'react';
import { Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const mockStore = new Map<string, string>();
jest.mock('../src/settings/store', () => ({
  readSetting: (key: string) => mockStore?.get(key) ?? null,
  writeSetting: (key: string, value: string) => void mockStore.set(key, value),
}));

import i18n from '../src/i18n';
import en from '../src/i18n/locales/en.json';
import { HELP, type HelpPage } from '../src/components/help/pages';
import { useHelp } from '../src/components/help/Tour';

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
function Page({ parts }: { parts: string[] }) {
  const help = useHelp('moments');
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      {help.button}
      {parts.map((x) => <View key={x} ref={help.at(x)} />)}
      {help.layer}
    </SafeAreaProvider>
  );
}

let tree: TestRenderer.ReactTestRenderer;
const open = (parts: string[]) => {
  act(() => { tree = TestRenderer.create(<Page parts={parts} />, { createNodeMock: () => ({ measureInWindow: jest.fn() }) }); });
  act(() => void jest.advanceTimersByTime(1000));
};
const texts = () => tree.root.findAllByType(Text).map((n) => [n.props.children].flat().join(''));
const press = (label: string) => {
  const node = tree.root.findAll((n) => n.props.label === label && n.props.onPress)[0]
    ?? tree.root.findAll((n) => n.props.onPress && n.findAllByType(Text).some((x) => x.props.children === label)).pop();
  act(() => node.props.onPress());
};
const words = en.help.moments;

beforeEach(async () => {
  mockStore.clear();
  jest.useFakeTimers();
  await i18n.changeLanguage('en');
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

it('shows the tutorial once, a step at a time', () => {
  open(['search', 'show']);
  expect(texts()).toEqual(expect.arrayContaining([words.steps.search.title, '1 of 2']));
  press(en.help.next);
  expect(texts()).toEqual(expect.arrayContaining([words.steps.show.title, '2 of 2']));
  press(en.help.done);
  expect(texts()).not.toContain(words.steps.show.title);
  act(() => tree.unmount());
  open(['search', 'show']);
  expect(texts()).not.toContain(words.steps.search.title);
});

it('waits for the parts it points at, and leaves out one that is not there', () => {
  open([]);
  expect(texts()).not.toContain(words.steps.search.title);
  expect(mockStore.size).toBe(0);
  act(() => tree.unmount());
  open(['show']);
  expect(texts()).toEqual(expect.arrayContaining([words.steps.show.title, '1 of 1']));
});

it('answers one question at a time, and can start the tutorial again', () => {
  mockStore.set('help.moments', '1');
  open(['search', 'show']);
  const button = tree.root.findAll((n) => n.props.accessibilityLabel === en.help.label && n.props.onPress)[0];
  act(() => button.props.onPress());
  press(words.asks.find.q);
  expect(texts()).toContain(words.asks.find.a);
  press(words.asks.body.q);
  expect(texts()).toContain(words.asks.body.a);
  expect(texts()).not.toContain(words.asks.find.a);
  press(en.help.tour);
  expect(texts()).toContain(words.steps.search.title);
});

it('has words for every step and question', () => {
  (Object.keys(HELP) as HelpPage[]).forEach((page) => {
    expect(Object.keys(en.help[page].steps)).toEqual([...HELP[page].steps]);
    expect(Object.keys(en.help[page].asks)).toEqual([...HELP[page].asks]);
  });
});
