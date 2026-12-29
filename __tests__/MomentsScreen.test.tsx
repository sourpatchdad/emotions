import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CheckIn } from '../src/db/types';
import { EMOTIONS } from '../src/data/emotions';

const mockState = { checkIns: [] as CheckIn[] };
jest.mock('../src/db', () => ({
  useCheckIns: () => ({
    ready: true, error: null, checkIns: mockState.checkIns, save: jest.fn(), update: jest.fn(), remove: jest.fn(),
  }),
}));

import i18n from '../src/i18n';
import MomentsScreen from '../src/screens/MomentsScreen';
import { CheckInDetailSheet } from '../src/components/history/CheckInDetailSheet';
import { BODY_AREAS, signalOf } from '../src/data/bodyAreas';
import { labelFor } from '../src/data/lookup';
import { searchCheckIns } from '../src/components/moments/searchMoments';
import { signalMoments } from '../src/components/moments/bodyMoments';
import { byMonth, coreMoments, momentsOf, nuanceMoments } from '../src/components/moments/moments';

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
  const all = { coreId: null, nuanceId: null, notesOnly: false };
  expect(coreMoments(LIST)).toEqual(new Map([['joy', 2], ['anger', 2]]));
  expect(nuanceMoments(LIST, 'joy')).toEqual([
    { id: joy.children[0].id, count: 2 }, { id: joy.children[1].id, count: 1 },
  ]);
  expect(momentsOf(LIST, { ...all, coreId: 'joy', nuanceId: joy.children[1].id }).map((c) => c.id)).toEqual(['b']);
  expect(momentsOf(LIST, { ...all, coreId: 'joy', notesOnly: true }).map((c) => c.id)).toEqual(['a']);
  expect(byMonth(LIST).map((m) => [m.key, m.data.length])).toEqual([['2026-12', 2], ['2026-11', 1]]);
});

test('opens on the latest notes', () => {
  const { texts } = render();
  expect(texts()).toEqual(expect.arrayContaining(['Latest Notes', 'December 2026', 'Coffee outside', 'November 2026', 'Missed the bus']));
  expect(texts()).not.toContain('2');
});

test('a feeling shows its moments, with or without a note, and a second tap goes back', () => {
  const { texts, press } = render();
  press(pick('Joy', 2));
  expect(texts()).toEqual(expect.arrayContaining(['2 moments', 'Coffee outside', `Also ${anger.children[1].name}`]));
  expect(texts()).not.toContain('Missed the bus');
  press(pick(joy.children[1].name, 1));
  expect(texts()).toContain('1 moment');
  expect(texts()).not.toContain('Coffee outside');
  press(pick(joy.children[1].name, 1));
  press('With notes');
  expect(texts()).toContain('1 moment');
  expect(texts()).toContain('Coffee outside');
  press(pick('Joy', 2));
  expect(texts()).toContain('Latest Notes');
});

test('a moment opens its check-in', () => {
  const { tree } = render();
  const row = tree.root.findAll((n) => String(n.props.accessibilityLabel).includes('Coffee outside') && n.props.onPress)[0];
  act(() => row.props.onPress());
  expect(tree.root.findByType(CheckInDetailSheet).props.checkIn.id).toBe('a');
});

test('says so when there is nothing to show', () => {
  const { texts, press } = render();
  press(pick('Fear', 0));
  expect(texts()).toContain('No moments with Fear yet.');
  mockState.checkIns = [];
  expect(render().texts()).toContain('Your check-ins will show up here, by feeling.');
});

test('finds a word in the notes, the people, the places and the names', () => {
  const list = [{ ...LIST[0], who: 'Mamá' }, LIST[1], { ...LIST[2], where: 'Work' }];
  mockState.checkIns = list;
  const { tree, texts, press } = render();
  const type = (text: string) => act(() => tree.root.findByType(TextInput).props.onChangeText(text));
  type('mama');
  expect(texts()).toEqual(expect.arrayContaining(['Results', 'Coffee outside', i18n.t('moments.count', { count: 1 })]));
  expect(texts()).not.toContain('Missed the bus');
  type('WORK bus');
  expect(texts()).toContain('Missed the bus');
  type('nowhere');
  expect(texts()).toContain(i18n.t('moments.noResults', { query: 'nowhere' }));
  press(i18n.t('moments.clearSearch'));
  expect(texts()).toContain('Latest Notes');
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
  const { tree, texts, press } = render();
  const tab = tree.root.findAll((n) => n.props.accessibilityRole === 'tab' && n.props.accessibilityLabel === 'Body')[0];
  act(() => tab.props.onPress());
  press(pick('Head', 2));
  // One signal under two feelings counts as one signal.
  expect(signalMoments(mockState.checkIns, 'head').map((s) => [s.signal, s.count])).toEqual([['clenched-jaw', 2]]);
  expect(texts()).toEqual(expect.arrayContaining([i18n.t('moments.namedWith'), 'note j1', 'note j2']));
  // The feelings named with it are read, not tapped.
  expect(tree.root.findAll((n) => n.props.accessibilityLabel === pick('Worried', 1))).toHaveLength(0);
  expect(texts().join(' ')).toMatch(/Frustrated.*Worried/);
});

test('places every body signal in one area', () => {
  const placed = BODY_AREAS.flatMap((a) => [...a.signals]);
  const used = new Set(EMOTIONS.flatMap((e) => e.children.flatMap((n) => n.symptoms.map((s) => signalOf(s.id)))));
  expect(new Set(placed).size).toBe(placed.length);
  expect(new Set(placed)).toEqual(used);
});

test('shows the starred check-ins on their own', () => {
  mockState.checkIns = [LIST[0], { ...LIST[2], starred: true }];
  const { tree, texts } = render();
  const star = tree.root.findAll((n) => n.props.label === i18n.t('moments.starred'))[0];
  act(() => star.props.onPress());
  expect(texts()).toContain('Missed the bus');
  expect(texts()).not.toContain('Coffee outside');
});
