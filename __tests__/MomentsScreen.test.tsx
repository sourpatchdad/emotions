import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CheckIn } from '../src/storage/types';
import { EMOTIONS } from '../src/domain/vocabulary/emotions';

const mockState = { checkIns: [] as CheckIn[] };
jest.mock('../src/storage', () => ({
  useCheckIns: () => ({
    ready: true, error: null, checkIns: mockState.checkIns, save: jest.fn(), update: jest.fn(), remove: jest.fn(),
  }),
}));

import i18n from '../src/i18n';
import MomentsScreen from '../src/features/journal/MomentsScreen';
import { CheckInDetailSheet } from '../src/features/journal/CheckInDetailSheet';
import { BODY_AREAS, signalOf } from '../src/domain/vocabulary/bodyAreas';
import { labelFor } from '../src/domain/vocabulary/lookup';
import { searchCheckIns } from '../src/features/journal/searchMoments';
import { choicesAfter, levelsOf } from '../src/features/journal/path';
import { byMonth } from '../src/features/journal/moments';

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const [joy, anger] = ['joy', 'anger'].map((id) => EMOTIONS.find((e) => e.id === id)!);
const entry = (core: typeof joy, n: number) => ({
  coreId: core.id, nuanceId: core.children[n].id, symptomId: core.children[n].symptoms[0].id,
});
const checkIn = (id: string, at: Date, entries: CheckIn['entries'], what: string | null = null): CheckIn => ({
  id, createdAt: at.toISOString(), direction: 'inside-out', entries, who: null, what, where: null,
});
const LIST = [
  checkIn('a', new Date(2026, 11, 20, 9), [entry(joy, 0), entry(anger, 1)], 'Coffee outside'),
  checkIn('b', new Date(2026, 11, 2, 9), [entry(joy, 1), entry(joy, 0)]),
  checkIn('c', new Date(2026, 10, 30, 23, 30), [entry(anger, 0)], 'Missed the bus'),
];

const mounted: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => act(() => mounted.splice(0).forEach((tree) => tree.unmount())));

function render() {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}><MomentsScreen /></SafeAreaProvider>,
    );
  });
  mounted.push(tree);
  const texts = () => tree.root.findAllByType(Text).map((n) => [n.props.children].flat().join(''));
  const press = (label: string) => {
    const node = tree.root.findAll((n) => n.props.accessibilityLabel === label && n.props.onPress)[0];
    if (!node) throw new Error(`No button "${label}"`);
    act(() => node.props.onPress());
  };
  return { tree, texts, press };
}
const pick = (name: string, count: number) => i18n.t('moments.pick', { name, count });

beforeEach(async () => {
  mockState.checkIns = LIST;
  await i18n.changeLanguage('en');
});

test('looks check-ins up by feeling, each once, in local months', () => {
  const counts = (steps: string[]) => choicesAfter(LIST, 'feeling', steps).map((c) => [c.key, c.count]);
  expect(counts([])).toEqual([['joy', 2], ['anger', 2]]);
  expect(counts(['joy'])).toEqual([[joy.children[0].id, 2], [joy.children[1].id, 1]]);
  expect(byMonth(LIST).map((m) => [m.key, m.data.length])).toEqual([['2026-12', 2], ['2026-11', 1]]);
  // A single choice is made already, and one whose check-ins are gone is let go.
  expect(levelsOf(LIST, 'feeling', ['joy', joy.children[1].id]).map((l) => [l.picked, l.only])).toEqual([
    ['joy', false], [joy.children[1].id, false], [joy.children[1].symptoms[0].id, true],
  ]);
  expect(levelsOf(LIST, 'feeling', ['fear']).map((l) => l.picked)).toEqual([null]);
});

const line = (name: string, value: string) => `${name}, ${value}`;

test('opens on the latest notes, with one closed line above them', () => {
  const { texts } = render();
  expect(texts()).toEqual(expect.arrayContaining(['Latest notes', 'December 2026', 'Coffee outside', 'November 2026', 'Missed the bus']));
  expect(texts()).not.toContain('Body');
  expect(texts()).not.toContain('2');
});

test('goes down one choice at a time by feeling, and back up again', () => {
  const { texts, press } = render();
  press(line('Show', 'Latest notes'));
  press('Feeling');
  // The next line is open already.
  press(pick('Joy', 2));
  expect(texts()).toEqual(expect.arrayContaining(['2 moments', 'Coffee outside', `Also ${anger.children[1].name}`]));
  expect(texts()).not.toContain('Missed the bus');
  press(pick(joy.children[1].name, 1));
  expect(texts()).toContain('1 moment');
  expect(texts()).toContain(joy.children[1].symptoms[0].name);
  expect(texts()).not.toContain('Coffee outside');
  press(line('Feeling', joy.children[1].name));
  press('Any');
  expect(texts()).toContain('2 moments');
  press(line('Show', 'Feeling'));
  press('Latest notes');
  expect(texts()).toContain('Missed the bus');
});

test('a moment opens its check-in', () => {
  const { tree } = render();
  const row = tree.root.findAll((n) => String(n.props.accessibilityLabel).includes('Coffee outside') && n.props.onPress)[0];
  act(() => row.props.onPress());
  expect(tree.root.findByType(CheckInDetailSheet).props.checkIn.id).toBe('a');
});

test('says so when there is nothing to show', () => {
  mockState.checkIns = [LIST[1]];
  expect(render().texts()).toContain(i18n.t('moments.noNotes'));
  mockState.checkIns = [];
  expect(render().texts()).toContain('Your check-ins will show up here, by feeling.');
});

test('finds a word in the notes, the people, the places and the names', () => {
  const list = [{ ...LIST[0], who: 'Mamá' }, LIST[1], { ...LIST[2], where: 'Work' }];
  mockState.checkIns = list;
  const { tree, texts, press } = render();
  const type = (text: string) => act(() => tree.root.findByType(TextInput).props.onChangeText(text));
  type('mama');
  expect(texts()).toEqual(expect.arrayContaining(['Coffee outside', i18n.t('moments.count', { count: 1 })]));
  expect(texts()).not.toContain('Missed the bus');
  type('WORK bus');
  expect(texts()).toContain('Missed the bus');
  type('nowhere');
  expect(texts()).toContain(i18n.t('moments.noResults', { query: 'nowhere' }));
  press(i18n.t('moments.clearSearch'));
  expect(texts()).toContain('Latest notes');
  const names = (id: string) => labelFor(id, 'en');
  expect(searchCheckIns(list, 'joy', names).map((c) => c.id)).toEqual(['a', 'b']);
  // From the start of a word only, and an empty search finds nothing.
  expect(searchCheckIns(list, 'side', names)).toEqual([]);
  expect(searchCheckIns(list, ' ', names)).toEqual([]);
});

test('reads back by body: an area, a signal in it, and the feelings named there', () => {
  const jaw = (id: string, core: string, nuance: string) =>
    checkIn(id, new Date(2026, 11, 5, 9), [
      { coreId: core, nuanceId: `${core}.${nuance}`, symptomId: `${core}.${nuance}.clenched-jaw` },
    ], `note ${id}`);
  mockState.checkIns = [jaw('j1', 'anger', 'frustrated'), jaw('j2', 'fear', 'worried'), LIST[1]];
  const { texts, press } = render();
  press(line('Show', 'Latest notes'));
  press('Body');
  press(pick('Head', 2));
  // One signal under two feelings counts as one signal, and is made for the person. Then the feelings.
  expect(choicesAfter(mockState.checkIns, 'body', ['head']).map((s) => [s.key, s.count])).toEqual([['clenched-jaw', 2]]);
  expect(texts()).toEqual(expect.arrayContaining(['2 moments', 'note j1', 'note j2']));
  press(pick('Worried', 1));
  expect(texts()).toContain('note j2');
  expect(texts()).not.toContain('note j1');
});

test('places every body signal in one area', () => {
  const placed = BODY_AREAS.flatMap((a) => [...a.signals]);
  const used = new Set(EMOTIONS.flatMap((e) => e.children.flatMap((n) => n.symptoms.map((s) => signalOf(s.id)))));
  expect(new Set(placed).size).toBe(placed.length);
  expect(new Set(placed)).toEqual(used);
});

test('shows the starred check-ins on their own', () => {
  mockState.checkIns = [LIST[0], { ...LIST[2], starred: true }];
  const { texts, press } = render();
  press(line('Show', 'Latest notes'));
  press('Starred');
  expect(texts()).toContain('Missed the bus');
  expect(texts()).not.toContain('Coffee outside');
});
