import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import TestRenderer, { act } from 'react-test-renderer';

let mockInBrowser = true;
jest.mock('../src/storage/where', () => ({
  get inBrowser() {
    return mockInBrowser;
  },
}));

import i18n from '../src/i18n';
import { en, es } from '../src/i18n/locales';
import type { HelpSheet as Sheet } from '../src/features/help/HelpSheet';

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const { HelpSheet, QUESTIONS } = require('../src/features/help/HelpSheet') as { HelpSheet: typeof Sheet; QUESTIONS: readonly (keyof typeof en.help.asks)[] };

let tree: TestRenderer.ReactTestRenderer;
const texts = () => tree.root.findAllByType(Text).map((n) => [n.props.children].flat().join(''));
const question = (text: string) =>
  tree.root.findAll((n) => n.props.accessibilityRole === 'button' && n.props.onPress && n.findAllByType(Text).some((x) => x.props.children === text))[0];
const press = (text: string) => act(() => question(text).props.onPress());

beforeEach(async () => {
  await i18n.changeLanguage('en');
  act(() => {
    tree = TestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <HelpSheet visible onClose={jest.fn()} />
      </SafeAreaProvider>,
    );
  });
});
afterEach(async () => {
  act(() => tree.unmount());
  await i18n.changeLanguage('en');
});

it('opens one answer at a time, and closes it again', () => {
  const { meaning, body } = en.help.asks;
  expect(texts()).not.toContain(meaning.a);
  press(meaning.q);
  expect(texts()).toContain(meaning.a);
  expect(question(meaning.q).props.accessibilityState).toEqual({ expanded: true });
  press(body.q);
  expect(texts()).toContain(body.a);
  expect(texts()).not.toContain(meaning.a);
  press(body.q);
  expect(texts()).not.toContain(body.a);
});

it.each(['en', 'es'] as const)('answers every question, with the names buttons have on their pages, in %s', async (lang) => {
  await act(async () => void (await i18n.changeLanguage(lang)));
  const { help, checkIn } = { en, es }[lang];
  expect(Object.keys(help.asks)).toEqual([...QUESTIONS]);
  const asked = tree.root.findAll((n) => n.props.accessibilityState?.expanded === false && n.props.onPress, { deep: false });
  expect(asked).toHaveLength(QUESTIONS.length);
  for (const q of QUESTIONS) {
    const label = i18n.t(`help.asks.${q}.q`, { patterns: i18n.t('tabs.patterns') });
    press(label);
    expect(texts().at(-1)).not.toBe('');
    expect(texts().join(' ')).not.toMatch(/\{\{|help\./);
    if (q === 'unsure') expect(texts().join(' ')).toContain(checkIn.unsure);
  }
});
