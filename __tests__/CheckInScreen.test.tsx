import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EmotionWheel, { buildSegments } from '../src/features/wheel/EmotionWheel';
import { ContextSheet } from '../src/features/checkin/ContextSheet';
import { DayArc } from '../src/features/checkin/DayArc';
import { WeekRings } from '../src/features/checkin/WeekRings';
import { EMOTIONS } from '../src/domain/vocabulary/emotions';
import i18n from '../src/i18n';
import { dayKey } from '../src/features/journal/dates';
import CheckInScreen from '../src/features/checkin/CheckInScreen';

const mockSave = jest.fn();
let mockCheckIns: unknown[] = [];
jest.mock('../src/storage', () => ({ useCheckIns: () => ({ save: mockSave, checkIns: mockCheckIns }) }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: 1 }),
}));
jest.mock('../src/features/wheel/EmotionWheel', () => ({
  ...jest.requireActual('../src/features/wheel/EmotionWheel'),
  __esModule: true,
  default: () => null,
}));
jest.mock('../src/features/checkin/ContextSheet', () => ({ ContextSheet: () => null }));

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

const texts = () => tree.root.findAllByType(require('react-native').Text).map((n) => [n.props.children].flat().join(''));
const labels = () => tree.root.findAllByProps({ label: i18n.t('checkIn.details') });
const pick = (ring: 'core' | 'nuance' | 'symptom', i: number) => act(() => wheel().onPick(ring, segments[ring][i]));
const entryOf = (i: number) => {
  const symptom = segments.symptom[i];
  const nuance = segments.nuance[symptom.parent];
  return { coreId: segments.core[nuance.parent].id, nuanceId: nuance.id, symptomId: symptom.id };
};
const firstOf = (nuance: number) => segments.symptom.findIndex((s) => s.parent === nuance);

it('saves once when two presses arrive before the button disables', async () => {
  pick('symptom', 0);
  press('checkIn.details');
  const submit = sheet().onSave;
  await act(async () => {
    await Promise.all([submit(context), submit(context)]);
  });
  expect(mockSave).toHaveBeenCalledTimes(1);
  expect(sheet().visible).toBe(false);
  expect(sheet().summary).toEqual([]);
  expect(texts()).toContain(i18n.t('checkIn.saved'));
});

it('zooms in on each step of a feeling, then shows the whole wheel for the next one', async () => {
  const joy = segments.nuance[0].parent;
  expect(wheel().stage).toBe('core');
  pick('core', joy);
  expect(wheel()).toMatchObject({ stage: 'nuance', selections: { core: joy, nuance: null, symptom: null }, free: undefined });
  pick('nuance', 0);
  expect(wheel()).toMatchObject({ stage: 'symptom', selections: { core: joy, nuance: 0, symptom: null } });
  expect(labels()).toHaveLength(0);
  pick('symptom', firstOf(0));
  expect(wheel().stage).toBe('core');
  expect(wheel().free.picked('nuance', segments.nuance[0])).toBe(true);
  pick('nuance', 4);
  pick('symptom', firstOf(4));
  press('checkIn.details');
  await act(async () => { await sheet().onSave(context); });
  expect(mockSave).toHaveBeenCalledWith({
    ...context,
    direction: 'inside-out',
    entries: [entryOf(firstOf(0)), entryOf(firstOf(4))],
  });
});

it('leaves the Android back button to the other tabs while they are open', () => {
  const { BackHandler, Platform } = require('react-native');
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  const listen = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  let open = false;
  act(() =>
    tree.update(
      <SafeAreaProvider initialMetrics={metrics}>
        <CheckInScreen onScreen={() => open} />
      </SafeAreaProvider>,
    ),
  );
  pick('core', 0);
  const back = listen.mock.calls[listen.mock.calls.length - 1][1] as () => boolean;
  let used = true;
  act(() => void (used = back()));
  expect(used).toBe(false);
  expect(wheel().selections.core).toBe(0);
  open = true;
  act(() => void (used = back()));
  expect(used).toBe(true);
  expect(wheel().selections.core).toBeNull();
  listen.mockRestore();
  os.restore();
});

it('zooms out one step at a time, and keeps the feelings already finished', () => {
  pick('symptom', firstOf(4));
  pick('nuance', 0);
  press('checkIn.back');
  expect(wheel()).toMatchObject({ stage: 'nuance', selections: { core: segments.nuance[0].parent, nuance: null } });
  press('checkIn.back');
  expect(wheel().stage).toBe('core');
  expect(sheet().summary.map((x: { name: string }) => x.name)).toEqual([segments.nuance[4].name]);
  // Tapping the core at the center goes all the way out.
  pick('nuance', 0);
  act(() => wheel().onDeselect('core'));
  expect(wheel().stage).toBe('core');
  expect(sheet().summary).toHaveLength(1);
});

it('takes a feeling from its body signal alone, and remembers it began with the body', async () => {
  pick('symptom', 20);
  press('checkIn.details');
  await act(async () => { await sheet().onSave(context); });
  expect(mockSave).toHaveBeenCalledWith({ ...context, direction: 'outside-in', entries: [entryOf(20)] });
});

it('takes a feeling back on a second tap or from its pill', () => {
  pick('symptom', 0);
  pick('symptom', 20);
  pick('nuance', segments.symptom[0].parent);
  expect(sheet().summary.map((x: { name: string }) => x.name)).toEqual([segments.nuance[segments.symptom[20].parent].name]);
  const remove = tree.root.findAll((n) => n.props.accessibilityLabel?.startsWith('Remove ') && !!n.props.onPress)[0];
  act(() => remove.props.onPress());
  expect(sheet().summary).toEqual([]);
});

it('holds three feelings and says so on a fourth', () => {
  for (const n of [0, 4, 8]) pick('symptom', firstOf(n));
  pick('nuance', 12);
  expect(sheet().summary).toHaveLength(3);
  expect(texts()).toContain(i18n.t('checkIn.full'));
  // Changing the body signal of one that is there still works.
  pick('symptom', firstOf(4) + 1);
  expect(sheet().summary[1].detail).toBe(segments.symptom[firstOf(4) + 1].name);
  expect(labels().length).toBeGreaterThan(0);
});

it('keeps the feelings and lets the person retry after a failed save', async () => {
  mockSave.mockRejectedValueOnce(new Error('storage failure'));
  pick('symptom', 0);
  press('checkIn.details');
  await act(async () => { await sheet().onSave(context); });
  expect(sheet().visible).toBe(true);
  expect(sheet().error).toBe(i18n.t('checkIn.saveFailed'));
  expect(sheet().saving).toBe(false);
  expect(sheet().summary).toHaveLength(1);
  await act(async () => { await sheet().onSave(context); });
  expect(mockSave.mock.calls[1]).toEqual(mockSave.mock.calls[0]);
  expect(sheet().visible).toBe(false);
});

describe('the day and time', () => {
  const NOW = new Date(2026, 2, 10, 15, 20); // a Tuesday
  const onLogged = jest.fn();
  const onClearDay = jest.fn();
  const screen = (props: Partial<React.ComponentProps<typeof CheckInScreen>> = {}) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <CheckInScreen onClearDay={onClearDay} {...props} />
    </SafeAreaProvider>
  );
  const mount = (props?: Partial<React.ComponentProps<typeof CheckInScreen>>) => {
    act(() => tree.unmount());
    act(() => { tree = TestRenderer.create(screen(props)); });
  };
  const week = () => tree.root.findByType(WeekRings).props;
  const arc = () => tree.root.findByType(DayArc).props;
  const save = async (when: unknown) => {
    pick('symptom', 0);
    press('checkIn.details');
    await act(async () => { await sheet().onSave({ ...context, when }); });
  };

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    onLogged.mockReset();
    onClearDay.mockReset();
    mount();
  });
  afterEach(() => jest.useRealTimers());

  it('opens on now and leaves the time to the store', async () => {
    expect(texts()).toContain('Tuesday Afternoon');
    expect(sheet().when).toBeNull();
    await save(sheet().when);
    expect(mockSave.mock.calls[0][0]).not.toHaveProperty('createdAt');
  });

  it('follows the day and the part of it that are tapped', () => {
    act(() => arc().onChange('morning'));
    expect(texts()).toContain('Tuesday Morning');
    expect(sheet().when).toEqual({ day: '2026-03-10', minutes: 9 * 60 });
    act(() => week().onSelect('2026-03-09'));
    expect(texts()).toContain('Monday Morning');
    act(() => arc().onChange('allDay'));
    expect(texts()).toContain('Monday');
    expect(sheet().when).toMatchObject({ day: '2026-03-09', allDay: true });
    act(() => arc().onChange('afternoon'));
    act(() => week().onSelect('2026-03-10'));
    expect(sheet().when).toBeNull();
  });

  it('does not offer a part of today that has not come', () => {
    expect(arc().disabled('evening')).toBe(true);
    expect(arc().disabled('allDay')).toBe(false);
    act(() => week().onSelect('2026-03-09'));
    expect(arc().disabled('evening')).toBe(false);
  });

  it('moves on to Sunday when it is left open past Saturday midnight', () => {
    jest.setSystemTime(new Date(2026, 2, 14, 23, 59));
    mount();
    expect(texts()).toContain('Saturday Evening');
    act(() => jest.advanceTimersByTime(120_000));
    expect(texts()).toContain('Sunday Morning');
    expect(week()).toMatchObject({ week: '2026-03-15', thisWeek: '2026-03-15', selected: '2026-03-15' });
  });

  it('keeps an earlier week on screen past midnight', () => {
    jest.setSystemTime(new Date(2026, 2, 14, 23, 59));
    mount();
    act(() => week().onWeek('2026-02-22'));
    act(() => jest.advanceTimersByTime(120_000));
    expect(texts()).toContain('Feb 22 to Feb 28');
    act(() => week().onWeek('2026-03-15'));
    expect(texts()).toContain('Sunday Morning');
  });

  it('names the week being looked at until a day in it is picked', () => {
    act(() => week().onWeek('2026-02-22'));
    expect(texts()).toContain('Feb 22 to Feb 28');
    act(() => week().onSelect('2026-02-25'));
    expect(texts()).toContain('Wednesday, February 25');
  });

  it('gathers the feelings of each day, and the ones on the wheel', () => {
    const at = (h: number, i: number) => ({
      id: String(h), createdAt: new Date(2026, 2, 9, h).toISOString(), direction: 'inside-out', entries: [entryOf(i)], who: null, what: null, where: null,
    });
    mockCheckIns = [at(9, 0), at(18, 20)];
    mount();
    expect(week().byDay.get('2026-03-09')).toEqual({ cores: [entryOf(0).coreId, entryOf(20).coreId], checkIns: 2 });
    pick('symptom', 0);
    expect(week().picking).toEqual([entryOf(0).coreId]);
  });

  it('logs the day History asked for and goes back to it', async () => {
    mount({ day: '2026-03-04', onLogged });
    expect(texts()).toContain('Wednesday, March 4');
    await save(sheet().when);
    expect(mockSave.mock.calls[0][0].createdAt).toBe(new Date(2026, 2, 4, 12).toISOString());
    expect(onLogged).toHaveBeenCalledWith('2026-03-04');
  });

  it('starts from now when History asks for today, even with another day chosen', () => {
    mount({ visit: 0 });
    act(() => week().onSelect('2026-03-09'));
    act(() => tree.update(screen({ visit: 1 })));
    expect(sheet().when).toBeNull();
  });

  it('lets go of the day from History once another is picked', () => {
    mount({ day: '2026-03-04', onLogged });
    act(() => week().onSelect('2026-03-09'));
    expect(onClearDay).toHaveBeenCalled();
  });

  it('stays on the wheel and names the day when it was changed in the sheet', async () => {
    await save({ day: '2026-03-04', minutes: 9 * 60 });
    expect(texts()).toContain('Saved to Wednesday, March 4');
    expect(sheet().when).toBeNull();
  });
});

it('starts over when the open tab is tapped again, finished feelings and a past day included', () => {
  const at = (reset: number) =>
    act(() =>
      tree.update(
        <SafeAreaProvider initialMetrics={metrics}>
          <CheckInScreen reset={reset} />
        </SafeAreaProvider>,
      ),
    );
  const today = tree.root.findByType(WeekRings).props.selected;
  act(() => tree.root.findByType(WeekRings).props.onSelect('2026-01-05'));
  pick('symptom', firstOf(4));
  pick('nuance', 0);
  expect(wheel().stage).toBe('symptom');
  at(1);
  expect(wheel().stage).toBe('core');
  expect(sheet().summary).toEqual([]);
  expect(tree.root.findByType(WeekRings).props.selected).toBe(today);
  // It clears once, not on every render after.
  pick('core', 0);
  at(1);
  expect(wheel().selections.core).toBe(0);
});
