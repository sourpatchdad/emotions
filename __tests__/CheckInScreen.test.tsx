import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmotionWheel, { buildSegments } from '../components/EmotionWheel';
import { ContextSheet } from '../src/components/checkin/ContextSheet';
import { DirectionToggle } from '../src/components/checkin/DirectionToggle';
import { EMOTIONS } from '../src/data/emotions';
import i18n from '../src/i18n';
import { dayKey } from '../src/components/history/dates';
import CheckInScreen from '../src/screens/CheckInScreen';

const mockSave = jest.fn();
let mockCheckIns: unknown[] = [];
jest.mock('../src/db', () => ({ useCheckIns: () => ({ save: mockSave, checkIns: mockCheckIns }) }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: 1 }),
}));
jest.mock('../components/EmotionWheel', () => ({
  ...jest.requireActual('../components/EmotionWheel'),
  __esModule: true,
  default: () => null,
}));
jest.mock('../src/components/checkin/ContextSheet', () => ({ ContextSheet: () => null }));

const metrics = {
  frame: { x: 0, y: 0, width: 375, height: 667 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const segments = buildSegments(EMOTIONS);
const context = { who: 'Sam', what: 'Walking', where: 'Park' };
let tree: TestRenderer.ReactTestRenderer;
const wheel = () => tree.root.findByType(EmotionWheel).props;
const sheet = () => tree.root.findByType(ContextSheet).props;
const press = (key: string) => act(() => tree.root.findByProps({ label: i18n.t(key) }).props.onPress());

beforeEach(async () => {
  await i18n.changeLanguage('en');
  mockSave.mockReset().mockResolvedValue(undefined);
  mockCheckIns = [];
  act(() => {
    tree = TestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <CheckInScreen />
      </SafeAreaProvider>,
    );
  });
});

afterEach(() => act(() => tree.unmount()));

function chooseFeeling() {
  for (const ring of ['core', 'nuance', 'symptom'] as const) {
    expect(wheel().stage).toBe(ring);
    act(() => wheel().onPick(ring, segments[ring][0]));
  }
  expect(wheel().stage).toBe('done');
}

it('saves once when two presses arrive before the button disables', async () => {
  chooseFeeling();
  press('checkIn.log');
  const submit = sheet().onSave;
  await act(async () => {
    await Promise.all([submit(context), submit(context)]);
  });
  expect(mockSave).toHaveBeenCalledTimes(1);
  expect(sheet().visible).toBe(false);
  expect(wheel().stage).toBe('core');
});

it('uses the direction of the first remaining feeling after removing a draft', async () => {
  chooseFeeling();
  press('checkIn.addAnother');
  act(() => tree.root.findByType(DirectionToggle).props.onChange('outside-in'));
  act(() => wheel().onPick('symptom', segments.symptom[1]));
  const remove = tree.root.findAll((n) => n.props.accessibilityLabel?.startsWith('Remove '))[0];
  act(() => remove.props.onPress());
  press('checkIn.log');
  await act(async () => { await sheet().onSave(context); });
  expect(mockSave).toHaveBeenCalledWith({
    ...context,
    direction: 'outside-in',
    entries: [{ coreId: 'joy', nuanceId: 'joy.excited', symptomId: segments.symptom[1].id }],
  });
});

it('keeps the selection and lets the person retry after a failed save', async () => {
  mockSave.mockRejectedValueOnce(new Error('storage failure'));
  chooseFeeling();
  press('checkIn.log');
  await act(async () => { await sheet().onSave(context); });
  expect(sheet().visible).toBe(true);
  expect(sheet().error).toBe(i18n.t('checkIn.saveFailed'));
  expect(sheet().saving).toBe(false);
  expect(wheel().stage).toBe('done');
  await act(async () => { await sheet().onSave(context); });
  expect(mockSave.mock.calls[1]).toEqual(mockSave.mock.calls[0]);
  expect(sheet().visible).toBe(false);
});

it('announces the feeling and core for identically named body signals', () => {
  act(() => tree.root.findByType(DirectionToggle).props.onChange('outside-in'));
  const repeated = segments.symptom.filter((item) => item.name === 'Slow breath');
  const descriptions = repeated.map((item) => wheel().a11y.value('symptom', item.name, item));
  expect(repeated.length).toBeGreaterThan(1);
  expect(new Set(descriptions).size).toBe(repeated.length);
  for (const [i, item] of repeated.entries()) {
    const nuance = segments.nuance[item.parent];
    expect(descriptions[i]).toContain(nuance.name);
    expect(descriptions[i]).toContain(segments.core[nuance.parent].name);
  }
});

it('adds a completed feeling only once and keeps the third pick ready to log', () => {
  chooseFeeling();
  const add = tree.root.findByProps({ label: i18n.t('checkIn.addAnother') }).props.onPress;
  act(() => {
    add();
    add();
  });
  expect(sheet().summary).toHaveLength(1);
  chooseFeeling();
  press('checkIn.addAnother');
  chooseFeeling();
  expect(tree.root.findAllByProps({ label: i18n.t('checkIn.addAnother') })).toHaveLength(0);
  press('checkIn.log');
  expect(sheet().summary).toHaveLength(3);
  expect(wheel().stage).toBe('done');
});

const texts = () => tree.root.findAllByType(require('react-native').Text).map((n) => [n.props.children].flat().join(''));

it('leads with the nuanced feeling once a pick is complete, in either direction', () => {
  chooseFeeling();
  expect(texts()).toContain(segments.nuance[0].name);
  act(() => tree.root.findByType(DirectionToggle).props.onChange('outside-in'));
  const symptom = segments.symptom[5];
  act(() => wheel().onPick('symptom', symptom));
  act(() => wheel().onPick('nuance', segments.nuance[symptom.parent]));
  act(() => wheel().onPick('core', segments.core[segments.nuance[symptom.parent].parent]));
  expect(wheel().stage).toBe('done');
  const heading = tree.root.find((n) => n.props.accessibilityRole === 'header' && typeof n.props.children === 'string');
  expect(heading.props.children).toBe(segments.nuance[symptom.parent].name);
});

it('lists today\'s earlier check-ins before a first pick, and only today\'s', () => {
  act(() => tree.unmount());
  const entry = { coreId: segments.core[0].id, nuanceId: segments.nuance[0].id, symptomId: segments.symptom[0].id };
  const yesterday = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
  mockCheckIns = [
    { id: 'a', createdAt: new Date().toISOString(), direction: 'inside-out', entries: [entry], who: null, what: null, where: null },
    { id: 'b', createdAt: yesterday, direction: 'inside-out', entries: [{ ...entry, nuanceId: segments.nuance[1].id }], who: null, what: null, where: null },
  ];
  act(() => {
    tree = TestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <CheckInScreen />
      </SafeAreaProvider>,
    );
  });
  expect(texts()).toContain(i18n.t('checkIn.earlierToday'));
  expect(texts()).toContain(segments.nuance[0].name);
  expect(texts()).not.toContain(segments.nuance[1].name);
  act(() => wheel().onPick('core', segments.core[0]));
  expect(texts()).not.toContain(i18n.t('checkIn.earlierToday'));
});

describe('logging a past day', () => {
  const onLogged = jest.fn();
  const onClearDay = jest.fn();
  const mount = (day: string | null, fromHistory = day !== null) => {
    act(() => tree.unmount());
    onLogged.mockReset();
    onClearDay.mockReset();
    act(() => {
      tree = TestRenderer.create(
        <SafeAreaProvider initialMetrics={metrics}>
          <CheckInScreen day={day} onLogged={fromHistory ? onLogged : undefined} onClearDay={onClearDay} />
        </SafeAreaProvider>,
      );
    });
  };

  it('names the day, asks in the past tense and saves to it', async () => {
    mount('2026-03-04');
    expect(texts()).toContain('For Wednesday, March 4');
    expect(texts()).toContain('How did you feel?');
    chooseFeeling();
    press('checkIn.log');
    expect(sheet().day).toBe('2026-03-04');
    await act(async () => { await sheet().onSave({ ...context, when: { day: '2026-03-04', minutes: 9 * 60 } }); });
    expect(mockSave.mock.calls[0][0].createdAt).toBe(new Date(2026, 2, 4, 9).toISOString());
    expect(onLogged).toHaveBeenCalledWith('2026-03-04');
  });

  it('goes back to now from the day chip', () => {
    mount('2026-03-04');
    act(() => tree.root.findByProps({ accessibilityLabel: i18n.t('checkIn.clearDay') }).props.onPress());
    expect(onClearDay).toHaveBeenCalled();
  });

  it('stays on the wheel and names the day when it was changed in the sheet', async () => {
    mount(null);
    chooseFeeling();
    press('checkIn.log');
    await act(async () => { await sheet().onSave({ ...context, when: { day: '2026-03-04', minutes: 9 * 60 } }); });
    expect(onLogged).not.toHaveBeenCalled();
    expect(texts()).toContain('Saved to Wednesday, March 4');
  });

  it('goes back to History after logging for today from there', async () => {
    mount(null, true);
    chooseFeeling();
    press('checkIn.log');
    await act(async () => { await sheet().onSave({ ...context, when: null }); });
    expect(mockSave.mock.calls[0][0]).not.toHaveProperty('createdAt');
    expect(onLogged).toHaveBeenCalledWith(dayKey(new Date()));
  });

  it('leaves the time to the store when it is now', async () => {
    mount(null);
    chooseFeeling();
    press('checkIn.log');
    await act(async () => { await sheet().onSave({ ...context, when: null }); });
    expect(mockSave.mock.calls[0][0]).not.toHaveProperty('createdAt');
  });
});
