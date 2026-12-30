import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmotionWheel, { buildSegments } from '../src/features/wheel/EmotionWheel';
import { CheckInDetailSheet } from '../src/features/journal/CheckInDetailSheet';
import { EMOTIONS } from '../src/domain/vocabulary/emotions';
import type { CheckIn } from '../src/storage/types';
import i18n from '../src/i18n';

jest.mock('../src/features/wheel/EmotionWheel', () => ({
  ...jest.requireActual('../src/features/wheel/EmotionWheel'),
  __esModule: true,
  default: () => null,
}));

const metrics = { frame: { x: 0, y: 0, width: 375, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const segments = buildSegments(EMOTIONS);
const entryAt = (i: number) => {
  const symptom = segments.symptom[i];
  const nuance = segments.nuance[symptom.parent];
  return { coreId: segments.core[nuance.parent].id, nuanceId: nuance.id, symptomId: symptom.id };
};
const context = { who: 'Sam', what: null, where: null };
const checkIn: CheckIn = {
  id: 'a',
  createdAt: new Date(2026, 2, 3, 14, 17, 9).toISOString(),
  direction: 'inside-out',
  entries: [entryAt(0), entryAt(20)],
  ...context,
};
const onSave = jest.fn();
let tree: TestRenderer.ReactTestRenderer;

const button = (label: string) =>
  tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
const press = (label: string) => act(() => button(label).props.onPress());
const name = (i: number) => segments.nuance[segments.symptom[i].parent].name;
async function save() {
  let node = tree.root.findAll((n) => n.props.children === i18n.t('detail.save'))[0];
  while (!node.props.onPress) node = node.parent!;
  expect(node.props.disabled).toBe(false);
  await act(async () => { await node.props.onPress(); });
  return onSave.mock.calls[0];
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  onSave.mockReset().mockResolvedValue(undefined);
  await act(async () => {
    tree = TestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <CheckInDetailSheet
          checkIn={checkIn}
          lang="en"
          recent={{ who: [], where: [] }}
          onClose={jest.fn()}
          onSave={onSave}
          onDelete={jest.fn()}
        />
      </SafeAreaProvider>,
    );
  });
});
afterEach(() => act(() => tree.unmount()));

it('changes one feeling on the wheel and leaves the time and the other feeling alone', async () => {
  press(`Change ${name(20)}`);
  const wheel = () => tree.root.findByType(EmotionWheel).props;
  // It opens on the feeling being changed.
  expect(wheel().stage).toBe('done');
  expect(wheel().selections.symptom).toBe(20);
  act(() => wheel().onDeselect('core'));
  act(() => wheel().onPick('symptom', segments.symptom[30]));
  press(i18n.t('detail.useFeeling'));
  expect(await save()).toEqual(['a', { ...context, entries: [entryAt(0), entryAt(30)] }]);
});

it('adds a third feeling, then offers no more', async () => {
  press(i18n.t('checkIn.addAnother'));
  const wheel = () => tree.root.findByType(EmotionWheel).props;
  expect(wheel().stage).toBe('core');
  act(() => wheel().onPick('symptom', segments.symptom[30]));
  press(i18n.t('detail.useFeeling'));
  expect(button(i18n.t('checkIn.addAnother'))).toBeUndefined();
  expect((await save())[1].entries).toEqual([entryAt(0), entryAt(20), entryAt(30)]);
});

it('removes a feeling but never the last one', async () => {
  press(`Remove ${name(0)}`);
  expect(button(`Remove ${name(20)}`)).toBeUndefined();
  expect((await save())[1].entries).toEqual([entryAt(20)]);
});

it('moves a check-in to the whole of the day before', async () => {
  const bubble = (key: string) =>
    tree.root.findAll((n) => n.props.accessibilityLabel?.startsWith(`${i18n.t(key)}: `) && !!n.props.onPress)[0];
  act(() => bubble('context.day').props.onPress());
  act(() =>
    tree.root
      .findAll((n) => n.props.accessibilityRole === 'adjustable' && n.props.accessibilityLabel === i18n.t('context.day'))[0]
      .props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } }),
  );
  act(() => bubble('context.time').props.onPress());
  press(i18n.t('context.allDay'));
  expect((await save())[1]).toEqual({
    ...context,
    when: { createdAt: new Date(2026, 2, 2, 12).toISOString(), allDay: true },
  });
});
