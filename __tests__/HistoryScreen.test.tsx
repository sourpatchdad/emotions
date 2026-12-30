import { getLocales } from 'expo-localization';
import { weekStartFor } from '../src/features/journal/dates';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Alert, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stop } from 'react-native-svg';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CheckIn } from '../src/storage/types';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 2, fontScale: 1 }),
}));

const mockState = {
  checkIns: [] as CheckIn[],
  error: null as Error | null,
  remove: jest.fn(),
  update: jest.fn(),
};

jest.mock('../src/storage', () => ({
  useCheckIns: () => ({
    ready: true,
    error: mockState.error,
    checkIns: mockState.checkIns,
    save: jest.fn(),
    update: mockState.update,
    remove: mockState.remove,
  }),
}));

// Synthetic labels: the last path segment, capitalized ("joy.excited" -> "Excited").
jest.mock('../src/domain/vocabulary/lookup', () => ({
  labelFor: (id: string) => {
    const last = id.split('.').pop() ?? id;
    return last.charAt(0).toUpperCase() + last.slice(1);
  },
}));

import i18n from '../src/i18n';
import HistoryScreen from '../src/features/journal/HistoryScreen';
import { coreColor } from '../src/features/journal/coreColor';
import { ShareSheet } from '../src/features/sharing/ShareSheet';
import { ChoicePill } from '../src/ui/ChoicePill';
import { PillButton } from '../src/ui/PillButton';
import { depthColor } from '../src/features/journal/dayDepth';
import { light } from '../src/theme';

const metrics = {
  frame: { x: 0, y: 0, width: 360, height: 800 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function fixtures(): CheckIn[] {
  const now = new Date();
  const earlier = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 30);
  const lastYear = new Date(now.getFullYear() - 1, 0, 15, 9, 0);
  return [
    {
      id: 'a',
      createdAt: now.toISOString(),
      direction: 'inside-out',
      entries: [{ coreId: 'joy', nuanceId: 'joy.excited', symptomId: 'joy.excited.racing-heart' }],
      who: 'Sam',
      what: 'Got good news',
      where: null,
    },
    {
      id: 'b',
      createdAt: earlier.toISOString(),
      direction: 'outside-in',
      entries: [{ coreId: 'anger', nuanceId: 'anger.frustrated', symptomId: 'anger.frustrated.tight-jaw' }],
      who: null,
      what: null,
      where: 'Home',
    },
    {
      id: 'c',
      createdAt: lastYear.toISOString(),
      direction: 'inside-out',
      entries: [{ coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'fear.anxious.shallow-breath' }],
      who: null,
      what: null,
      where: null,
    },
  ];
}

function render(): TestRenderer.ReactTestRenderer {
  let tree: TestRenderer.ReactTestRenderer | undefined;
  act(() => {
    tree = TestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <HistoryScreen />
      </SafeAreaProvider>,
    );
  });
  return tree!;
}

function texts(tree: TestRenderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .map((n) => {
      const c = n.props.children;
      return Array.isArray(c) ? c.join('') : String(c);
    });
}

/** Opens Share…, picks `scope` there, sends it as text and closes the page. Returns what was offered. */
async function shareScope(tree: TestRenderer.ReactTestRenderer, scope: string | null): Promise<string[]> {
  act(() => tree.root.findByProps({ label: i18n.t('history.share') }).props.onPress());
  const pills = () => tree.root.findByType(ShareSheet).findAllByType(ChoicePill);
  const openRow = (name: string) => {
    const pill = pills().find((n) => String(n.props.accessibilityLabel).startsWith(i18n.t(name)));
    if (pill) act(() => pill.props.onPress());
  };
  openRow('shareSheet.dates');
  // The two closed choices first, then the dates under them.
  const offered = pills().slice(2).map((n) => n.props.label as string);
  if (scope) {
    act(() => pills().find((n) => n.props.label === scope)!.props.onPress());
    await send(tree);
  }
  close(tree);
  return offered;
}

async function send(tree: TestRenderer.ReactTestRenderer) {
  const button = tree.root.findAll((n) => n.type === PillButton && n.props.label === i18n.t('shareSheet.share'))[0];
  await act(async () => { button.props.onPress(); });
}

function close(tree: TestRenderer.ReactTestRenderer) {
  act(() => tree.root.findAllByType(ShareSheet).forEach((n) => n.props.visible && n.props.onClose()));
}

function pressText(tree: TestRenderer.ReactTestRenderer, label: string) {
  const text = tree.root.findAll((n) => n.type === Text && n.props.children === label)[0];
  if (!text) throw new Error(`No text "${label}"`);
  let node = text.parent;
  while (node && !node.props.onPress) node = node.parent;
  act(() => node!.props.onPress());
}

/** Presses the Day or Month side of the switch above the calendar. */
function showView(tree: TestRenderer.ReactTestRenderer, view: 'history.viewDay' | 'history.viewMonth') {
  const tab = tree.root.findByProps({ accessibilityRole: 'tab', accessibilityLabel: i18n.t(view) });
  act(() => tab.props.onPress());
}

function showMonth(tree: TestRenderer.ReactTestRenderer) {
  showView(tree, 'history.viewMonth');
}

/** Day cells currently rendered in the calendar. */
function dayCells(tree: TestRenderer.ReactTestRenderer) {
  return tree.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityRole === 'button' &&
      /(no check-ins|\d+ check-ins?)/.test(n.props.accessibilityLabel ?? ''),
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('HistoryScreen', () => {
  it("lists today's check-ins with their context", () => {
    mockState.checkIns = fixtures();
    const tree = render();
    const all = texts(tree);
    expect(all).toContain('Excited');
    expect(all).toContain('Joy · Racing-heart');
    expect(all).toContain('Frustrated');
    expect(all).toContain(i18n.t('history.with', { who: 'Sam' }));
    expect(all).toContain(i18n.t('history.at', { where: 'Home' }));
    expect(all).toContain('Got good news');
    expect(all).toContain('2 check-ins');
    // Last year's check-in belongs to another day.
    expect(all).not.toContain('Anxious');
    expect(all).toContain(i18n.t('history.share'));
    act(() => tree.unmount());
  });

  it('shows the empty state when there is no history', () => {
    mockState.checkIns = [];
    const tree = render();
    const all = texts(tree);
    expect(all).toContain('No check-ins yet.');
    expect(all).toContain('Your check-ins will show up here, by day.');
    expect(all).not.toContain(i18n.t('history.share'));
    act(() => tree.unmount());
  });
});

afterEach(() => {
  mockState.error = null;
  mockState.remove.mockReset();
  mockState.update.mockReset();
  jest.restoreAllMocks();
});

describe('History recovery', () => {
  it.each(['en', 'es'])('shows a localized load failure in %s without storage details', async (lang) => {
    await i18n.changeLanguage(lang);
    mockState.error = new Error('private database detail');
    const tree = render();
    expect(texts(tree)).toContain(i18n.t('history.loadError'));
    expect(texts(tree)).not.toContain(mockState.error.message);
    act(() => tree.unmount());
    await i18n.changeLanguage('en');
  });

  it('keeps the row and reports a failed confirmed delete', async () => {
    mockState.checkIns = fixtures();
    mockState.remove.mockRejectedValueOnce(new Error('write failed'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = render();
    const row = tree.root.findAll((node) => !!node.props.onLongPress)[0];
    row.props.onLongPress();
    expect(mockState.remove).not.toHaveBeenCalled();
    const confirm = alert.mock.calls[0][2]?.find((button) => button.style === 'destructive');
    await act(async () => { confirm?.onPress?.(); });
    expect(mockState.remove).toHaveBeenCalledWith(mockState.checkIns[0].id);
    expect(alert).toHaveBeenLastCalledWith(i18n.t('history.deleteError'), i18n.t('history.tryAgain'));
    expect(texts(tree)).toContain('Excited');
    act(() => tree.unmount());
  });

  it('stays quiet on dismissal and reports a failed share', async () => {
    mockState.checkIns = fixtures();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const share = jest.spyOn(Share, 'share')
      .mockResolvedValueOnce({ action: Share.dismissedAction, activityType: undefined })
      .mockRejectedValueOnce(Object.assign(new Error('cancelled'), { name: 'AbortError' }))
      .mockRejectedValueOnce(new Error('unavailable'));
    const tree = render();
    const day = i18n.t('history.shareThisDay');
    expect(share).not.toHaveBeenCalled();
    await shareScope(tree, day);
    await shareScope(tree, day);
    expect(share).toHaveBeenCalledTimes(2);
    expect(alert).not.toHaveBeenCalled();
    act(() => tree.root.findByProps({ label: i18n.t('history.share') }).props.onPress());
    await send(tree);
    expect(texts(tree)).toContain(i18n.t('shareSheet.failed'));
    act(() => tree.unmount());
  });
});

describe('History calendar', () => {
  it('follows today across midnight without moving a browsed date', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
    mockState.checkIns = fixtures();
    const tree = render();
    try {
      expect(texts(tree)).toContain('Excited');
      act(() => { jest.advanceTimersByTime(1000); });
      expect(texts(tree)).toContain('Friday, January 1');
      expect(texts(tree)).not.toContain('Excited');
      showMonth(tree);
      const previous = tree.root.findByProps({ accessibilityLabel: i18n.t('history.previousMonth') });
      act(() => previous.props.onPress());
      showView(tree, 'history.viewDay');
      expect(texts(tree)).toContain('Tuesday, December 1');
      act(() => { jest.advanceTimersByTime(24 * 60 * 60 * 1000); });
      expect(texts(tree)).toContain('Tuesday, December 1');
    } finally {
      act(() => tree.unmount());
      jest.useRealTimers();
    }
  });

  it('moves the selected date and share scope with the visible month', async () => {
    const [today, earlier] = fixtures();
    const lastMonth = new Date();
    lastMonth.setDate(1);
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    const end = new Date(lastMonth.getFullYear(), lastMonth.getMonth() + 1, 0);
    lastMonth.setDate(Math.min(new Date().getDate(), end.getDate()));
    mockState.checkIns = [today, { ...earlier, createdAt: lastMonth.toISOString() }];
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.dismissedAction,
      activityType: undefined,
    });
    const tree = render();
    showMonth(tree);
    const previous = tree.root.findByProps({ accessibilityLabel: i18n.t('history.previousMonth') });
    act(() => previous.props.onPress());
    showView(tree, 'history.viewDay');
    expect(texts(tree)).toContain('Frustrated');
    expect(texts(tree)).not.toContain('Excited');
    await shareScope(tree, i18n.t('history.shareThisDay'));
    const message = share.mock.calls[0][0].message;
    expect(message).toContain('Frustrated');
    expect(message).not.toContain('Got good news');
    expect(message).toContain(String(lastMonth.getFullYear()));
    act(() => tree.unmount());
  });

  it.each(['en', 'es'])('shares only entries inside the selected %s week', async (lang) => {
    await i18n.changeLanguage(lang);
    const today = new Date();
    // The week follows the phone's region, as the screen does.
    const start = weekStartFor(lang as 'en' | 'es', getLocales()[0]?.regionCode);
    const first = today.getDate() - ((today.getDay() - start + 7) % 7);
    const [entry] = fixtures();
    mockState.checkIns = [-1, 0, 6, 7].map((offset) => {
      const date = new Date(today.getFullYear(), today.getMonth(), first + offset);
      if (offset === -1 || offset === 6) date.setHours(23, 59, 59, 999);
      return { ...entry, id: String(offset), createdAt: date.toISOString(), what: 'marker(' + offset + ')' };
    });
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.dismissedAction,
      activityType: undefined,
    });
    const tree = render();
    await shareScope(tree, i18n.t('history.shareThisWeek'));
    const message = share.mock.calls[0][0].message;
    expect(message).toContain('marker(0)');
    expect(message).toContain('marker(6)');
    expect(message).not.toContain('marker(-1)');
    expect(message).not.toContain('marker(7)');
    act(() => tree.unmount());
    await i18n.changeLanguage('en');
  });

  it('names the day in a week containing just one check-in', async () => {
    const [entry] = fixtures();
    mockState.checkIns = [entry];
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.dismissedAction,
      activityType: undefined,
    });
    const tree = render();
    await shareScope(tree, i18n.t('history.shareThisWeek'));
    const expected = new Intl.DateTimeFormat('en', {
      weekday: 'long', month: 'long', day: 'numeric',
    }).format(new Date(entry.createdAt));
    expect(share.mock.calls[0][0].message).toContain(expected);
    act(() => tree.unmount());
  });
});

/** The nearest pressable ancestor of the Text that reads `label`. */
function pressableFor(tree: TestRenderer.ReactTestRenderer, label: string) {
  const text = tree.root.findAll((n) => n.type === Text && n.props.children === label)[0];
  if (!text) throw new Error(`No text "${label}"`);
  let node = text.parent;
  while (node && !node.props.onPress) node = node.parent;
  if (!node) throw new Error(`No pressable for "${label}"`);
  return node;
}

function openFirstRow(tree: TestRenderer.ReactTestRenderer) {
  const row = tree.root.findAll((node) => !!node.props.onLongPress)[0];
  act(() => row.props.onPress());
}

function inputs(tree: TestRenderer.ReactTestRenderer) {
  return tree.root.findAllByType(TextInput);
}

/** The field that answers one question, once it is open. */
function field(tree: TestRenderer.ReactTestRenderer, key: string) {
  return inputs(tree).filter((n) => n.props.accessibilityLabel === i18n.t(key))[0];
}

function labeled(tree: TestRenderer.ReactTestRenderer, label: string) {
  return tree.root.findAll((n) => n.props.accessibilityLabel === label && !!n.props.onPress)[0];
}

describe('Check-in detail sheet', () => {
  it('opens a tapped check-in with its feelings and context', () => {
    mockState.checkIns = fixtures();
    const tree = render();
    expect(inputs(tree)).toHaveLength(0);
    const row = tree.root.findAll((node) => node.props.accessibilityHint === i18n.t('history.openHint'))[0];
    expect(row).toBeDefined();
    openFirstRow(tree);
    expect(field(tree, 'context.what').props.value).toBe('Got good news');
    expect(labeled(tree, 'Sam').props.accessibilityState.selected).toBe(true);
    expect(texts(tree)).toContain(i18n.t('detail.delete'));
    // Nothing changed yet, so Save is off.
    expect(pressableFor(tree, i18n.t('detail.save')).props.disabled).toBe(true);
    act(() => tree.unmount());
  });

  it('saves trimmed edits through update and closes', async () => {
    mockState.checkIns = fixtures();
    mockState.update.mockResolvedValueOnce(undefined);
    const tree = render();
    openFirstRow(tree);
    act(() => labeled(tree, i18n.t('context.addWho')).props.onPress());
    act(() => field(tree, 'context.who').props.onChangeText('  Alex '));
    act(() => labeled(tree, i18n.t('context.addWhere')).props.onPress());
    act(() => field(tree, 'context.where').props.onChangeText('   '));
    const save = pressableFor(tree, i18n.t('detail.save'));
    expect(save.props.disabled).toBe(false);
    await act(async () => { await save.props.onPress(); });
    expect(mockState.update).toHaveBeenCalledWith('a', { who: 'Alex', what: 'Got good news', where: null });
    expect(inputs(tree)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it('keeps the text and shows an error line when a save fails', async () => {
    mockState.checkIns = fixtures();
    mockState.update.mockRejectedValueOnce(new Error('write failed'));
    const tree = render();
    openFirstRow(tree);
    act(() => field(tree, 'context.what').props.onChangeText('A new note'));
    await act(async () => { await pressableFor(tree, i18n.t('detail.save')).props.onPress(); });
    expect(texts(tree)).toContain(i18n.t('detail.saveError'));
    expect(field(tree, 'context.what').props.value).toBe('A new note');
    act(() => tree.unmount());
  });

  it('deletes from the sheet after a confirmation', async () => {
    mockState.checkIns = fixtures();
    mockState.remove.mockResolvedValueOnce(undefined);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = render();
    openFirstRow(tree);
    act(() => pressableFor(tree, i18n.t('detail.delete')).props.onPress());
    expect(alert).toHaveBeenCalledWith(i18n.t('history.deleteTitle'), i18n.t('history.deleteBody'), expect.any(Array));
    expect(mockState.remove).not.toHaveBeenCalled();
    const confirm = alert.mock.calls[0][2]?.find((button) => button.style === 'destructive');
    await act(async () => { await confirm?.onPress?.(); });
    expect(mockState.remove).toHaveBeenCalledWith('a');
    expect(inputs(tree)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it('keeps the sheet open and the entry when a delete fails', async () => {
    mockState.checkIns = fixtures();
    mockState.remove.mockRejectedValueOnce(new Error('write failed'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const tree = render();
    openFirstRow(tree);
    act(() => pressableFor(tree, i18n.t('detail.delete')).props.onPress());
    const confirm = alert.mock.calls[0][2]?.find((button) => button.style === 'destructive');
    await act(async () => { await confirm?.onPress?.(); });
    expect(texts(tree)).toContain(i18n.t('detail.deleteError'));
    expect(field(tree, 'context.what').props.value).toBe('Got good news');
    act(() => tree.unmount());
  });
});

describe('History month view', () => {
  function monthFixtures(): CheckIn[] {
    const now = new Date();
    const at = (day: number, hour: number) => new Date(now.getFullYear(), now.getMonth(), day, hour).toISOString();
    const base = fixtures()[0];
    const entry = (n: string) => ({ coreId: 'joy', nuanceId: `joy.${n}`, symptomId: `joy.${n}.warm-chest` });
    // Day 1 holds three check-ins and day 2 two, so every month has both days.
    return [
      { ...base, id: 'm5', createdAt: at(2, 20), entries: [entry('grateful')], what: 'marker(m5)' },
      { ...base, id: 'm4', createdAt: at(2, 9), entries: [entry('grateful'), entry('tired')], what: null },
      { ...base, id: 'm3', createdAt: at(1, 21), entries: [entry('anxious')], what: null },
      { ...base, id: 'm2', createdAt: at(1, 12), entries: [entry('grateful'), entry('anxious')], what: null },
      { ...base, id: 'm1', createdAt: at(1, 8), entries: [entry('tired'), entry('calm')], what: 'marker(m1)' },
    ];
  }

  it.each(['en', 'es'])('lists the month by date with a counts line in %s', async (lang) => {
    await i18n.changeLanguage(lang);
    mockState.checkIns = monthFixtures();
    const tree = render();
    showMonth(tree);
    const all = texts(tree);
    const counts = i18n.t('history.mostNamed', {
      list: ['Grateful\u00a0(3)', 'Tired\u00a0(2)', 'Anxious\u00a0(2)'].join(', '),
    });
    expect(all).toContain(counts);
    expect(all).toContain(i18n.t('history.checkInCount', { count: 5 }));
    const dayFmt = new Intl.DateTimeFormat(lang, { weekday: 'long', month: 'long', day: 'numeric' });
    const now = new Date();
    const cap = (s: string) => s.charAt(0).toLocaleUpperCase(lang) + s.slice(1);
    const day2 = cap(dayFmt.format(new Date(now.getFullYear(), now.getMonth(), 2)));
    const day1 = cap(dayFmt.format(new Date(now.getFullYear(), now.getMonth(), 1)));
    expect(all.indexOf(day2)).toBeGreaterThan(-1);
    expect(all.indexOf(day1)).toBeGreaterThan(all.indexOf(day2));
    // The calendar header names the month; the list does not repeat it.
    const monthYear = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).format(now);
    expect(all.filter((x) => x.toLowerCase() === monthYear.toLowerCase())).toHaveLength(1);
    expect(all).toContain(i18n.t('history.share'));
    act(() => tree.unmount());
    await i18n.changeLanguage('en');
  });

  it('deepens a day with each check-in, and by the picked feeling alone', () => {
    const [m5, m4, , , m1] = monthFixtures();
    const fear = { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'fear.anxious.shallow-breath' };
    // Day 2 holds two check-ins, one of them with fear; day 1 holds one.
    mockState.checkIns = [m5, { ...m4, entries: [fear] }, m1];
    const tree = render();
    showMonth(tree);
    expect(texts(tree)).toContain(i18n.t('history.depth'));
    const colors = (day: number) => {
      const tile = tree.root.findAll((n) => n.props.day === day && Array.isArray(n.props.bands))[0];
      const stops = tile.findAllByType(Stop).map((s) => s.props.stopColor);
      const fills = tile.findAllByType(View).map((v) => StyleSheet.flatten(v.props.style)?.backgroundColor);
      return new Set(stops.length ? stops : fills.filter(Boolean));
    };
    const joy = coreColor('joy', 'light')!;
    const fearColor = coreColor('fear', 'light')!;
    expect(colors(1)).toEqual(new Set([depthColor(joy, light, 1)]));
    expect(colors(2)).toEqual(new Set([depthColor(joy, light, 2), depthColor(fearColor, light, 2)]));
    const key = tree.root.findByProps({
      accessibilityRole: 'button',
      accessibilityLabel: i18n.t('history.keyItem', { name: 'Fear', count: 1 }),
    });
    act(() => key.props.onPress());
    expect(colors(2)).toEqual(new Set([depthColor(fearColor, light, 1)]));
    act(() => tree.unmount());
  });

  it('colors each day by share and lets the key show one feeling at a time', () => {
    const [m5, , m3] = monthFixtures();
    const fear = { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'fear.anxious.shallow-breath' };
    // Day 2 holds joy; day 1 holds joy and fear.
    mockState.checkIns = [m5, { ...m3, entries: [fear, ...m3.entries] }];
    const tree = render();
    showMonth(tree);
    // Every day here holds one check-in, so each color sits at the first depth.
    const joy = depthColor(coreColor('joy', 'light')!, light, 1);
    const fearColor = depthColor(coreColor('fear', 'light')!, light, 1);
    const washes = (day: number) => {
      const tile = tree.root.findAll((n) => n.props.day === day && Array.isArray(n.props.bands))[0];
      const stops = tile.findAllByType(Stop).map((s) => s.props.stopColor as string);
      if (stops.length) return [...new Set(stops)];
      return tile
        .findAllByType(View)
        .map((v) => StyleSheet.flatten(v.props.style) ?? {})
        .filter((st) => [joy, fearColor].includes(st.backgroundColor as string))
        .map((st) => st.backgroundColor);
    };
    expect(washes(1)).toEqual([joy, fearColor]);
    expect(washes(2)).toEqual([joy]);
    // Color is never the only cue: the day speaks its feelings.
    expect(dayCells(tree)[0].props.accessibilityLabel).toMatch(/1 check-in, Joy, Fear$/);

    const key = (name: string) =>
      tree.root.findByProps({
        accessibilityRole: 'button',
        accessibilityLabel: i18n.t('history.keyItem', { name, count: name === 'Joy' ? 2 : 1 }),
      });
    act(() => key('Fear').props.onPress());
    expect(key('Fear').props.accessibilityState).toEqual({ selected: true });
    expect(washes(1)).toEqual([fearColor]);
    expect(washes(2)).toEqual([]);
    act(() => key('Fear').props.onPress());
    expect(washes(2)).toEqual([joy]);
    act(() => tree.unmount());
  });

  it('opens a month row in the detail sheet', () => {
    mockState.checkIns = monthFixtures();
    const tree = render();
    showMonth(tree);
    const rows = tree.root.findAll((node) => !!node.props.onLongPress && !!node.props.accessibilityHint);
    act(() => rows[rows.length - 1].props.onPress());
    expect(field(tree, 'context.what').props.value).toBe('marker(m1)');
    act(() => tree.unmount());
  });

  it('shares every check-in in the month under its month and year', async () => {
    mockState.checkIns = [...monthFixtures(), fixtures()[2]];
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.dismissedAction,
      activityType: undefined,
    });
    const tree = render();
    showMonth(tree);
    // The month on screen is what the page opens on.
    const button = tree.root.findByProps({ label: i18n.t('history.share') });
    act(() => button.props.onPress());
    await send(tree);
    const message: string = share.mock.calls[0][0].message!;
    const monthYear = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date());
    expect(message).toContain(i18n.t('share.heading', { range: monthYear }));
    expect(message).toContain('marker(m1)');
    expect(message).toContain('marker(m5)');
    // Last year's check-in is in another month.
    expect(message).not.toContain('Anxious · Shallow-breath');
    act(() => tree.unmount());
  });

  it('says so plainly for an empty month and goes back to a day when one is tapped', () => {
    mockState.checkIns = monthFixtures();
    const tree = render();
    showMonth(tree);
    const previous = tree.root.findByProps({ accessibilityLabel: i18n.t('history.previousMonth') });
    act(() => previous.props.onPress());
    const all = texts(tree);
    expect(all).toContain(i18n.t('history.emptyMonth'));
    expect(all).not.toContain(i18n.t('history.share'));
    // Still in Month after moving between months.
    const monthTab = tree.root.findByProps({ accessibilityRole: 'tab', accessibilityLabel: i18n.t('history.viewMonth') });
    expect(monthTab.props.accessibilityState).toEqual({ selected: true });
    // Tapping a calendar day shows that day.
    const calendar = tree.root.findAll((node) => typeof node.props.onSelect === 'function')[0];
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    act(() => calendar.props.onSelect(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`));
    expect(monthTab.props.accessibilityState).toEqual({ selected: false });
    expect(texts(tree)).toContain('marker(m1)');
    expect(texts(tree)).not.toContain('marker(m5)');
    act(() => tree.unmount());
  });
});

describe('History second pass', () => {
  it('opens on a one-week strip and shows the whole month from the switch', () => {
    mockState.checkIns = fixtures();
    const tree = render();
    expect(dayCells(tree)).toHaveLength(7);
    expect(tree.root.findAllByProps({ accessibilityLabel: i18n.t('history.previousWeek') }).length).toBeGreaterThan(0);
    showMonth(tree);
    expect(dayCells(tree).length).toBeGreaterThanOrEqual(28);
    expect(tree.root.findAllByProps({ accessibilityLabel: i18n.t('history.previousMonth') }).length).toBeGreaterThan(0);
    showView(tree, 'history.viewDay');
    expect(dayCells(tree)).toHaveLength(7);
    act(() => tree.unmount());
  });

  it('pages the strip by week', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 16, 12, 0));
    mockState.checkIns = fixtures();
    const tree = render();
    try {
      const previous = tree.root.findByProps({ accessibilityLabel: i18n.t('history.previousWeek') });
      act(() => previous.props.onPress());
      expect(texts(tree)).toContain('Wednesday, December 9');
      const next = tree.root.findByProps({ accessibilityLabel: i18n.t('history.nextWeek') });
      act(() => next.props.onPress());
      act(() => next.props.onPress());
      expect(texts(tree)).toContain('Wednesday, December 23');
    } finally {
      act(() => tree.unmount());
      jest.useRealTimers();
    }
  });

  it('opens settings from the gear', () => {
    mockState.checkIns = fixtures();
    const tree = render();
    expect(texts(tree)).not.toContain(i18n.t('settings.language'));
    const gear = tree.root.findByProps({ accessibilityRole: 'button', accessibilityLabel: i18n.t('settings.label') });
    act(() => gear.props.onPress());
    expect(texts(tree)).toContain(i18n.t('settings.language'));
    pressText(tree, i18n.t('settings.done'));
    expect(texts(tree)).not.toContain(i18n.t('settings.language'));
    act(() => tree.unmount());
  });

  it('offers only share scopes that hold check-ins', async () => {
    jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
    mockState.checkIns = fixtures();
    const tree = render();
    const always = [i18n.t('shareSheet.everything'), i18n.t('shareSheet.chooseDates')];
    expect(await shareScope(tree, null)).toEqual([
      i18n.t('history.shareThisDay'),
      i18n.t('history.shareThisWeek'),
      i18n.t('history.shareThisMonth'),
      ...always,
    ]);
    // Pick an empty day in this month, outside this week.
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const far = now.getDate() > 14 ? 1 : 28;
    showMonth(tree);
    const calendar = tree.root.findAll((node) => typeof node.props.onSelect === 'function')[0];
    act(() => calendar.props.onSelect(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(far)}`));
    expect(await shareScope(tree, null)).toEqual([i18n.t('history.shareThisMonth'), ...always]);
    act(() => tree.unmount());
  });

  it('gives each card one spoken label with commas', () => {
    const [entry] = fixtures();
    mockState.checkIns = [entry];
    const tree = render();
    const row = tree.root.findAll((node) => node.props.accessibilityHint === i18n.t('history.openHint'))[0];
    const time = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(new Date(entry.createdAt));
    expect(row.props.accessibilityLabel).toContain(time);
    expect(row.props.accessibilityLabel).toContain('Excited, Joy, Racing-heart, Who: Sam, Got good news');
    expect(row.props.accessibilityLabel).not.toContain('·');
    act(() => tree.unmount());
  });

  it('shares one check-in from the detail sheet', async () => {
    const [entry, other] = fixtures();
    mockState.checkIns = [entry, other];
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
    const tree = render();
    openFirstRow(tree);
    const button = tree.root.findByProps({ label: i18n.t('detail.share') });
    act(() => button.props.onPress());
    await send(tree);
    const message: string = share.mock.calls[0][0].message!;
    expect(message).toContain('Got good news');
    expect(message).not.toContain('Frustrated');
    act(() => tree.unmount());
  });
});

describe('Adding a check-in from History', () => {
  const onAdd = jest.fn();
  const screen = (show: { day: string } | null = null) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <HistoryScreen onAdd={onAdd} show={show} />
    </SafeAreaProvider>
  );
  const add = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAllByProps({ label: i18n.t('history.add') });

  it('offers it on today and past days, and not on days to come', () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 16, 12, 0) });
    mockState.checkIns = [];
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => { tree = TestRenderer.create(screen()); });
    try {
      const day = (key: string) => {
        const calendar = tree.root.findAll((node) => typeof node.props.onSelect === 'function')[0];
        act(() => calendar.props.onSelect(key));
      };
      day('2026-12-14');
      act(() => add(tree)[0].props.onPress());
      expect(onAdd).toHaveBeenLastCalledWith('2026-12-14');
      day('2026-12-17');
      expect(add(tree)).toHaveLength(0);
    } finally {
      act(() => tree.unmount());
      jest.useRealTimers();
    }
  });

  it('shows the day a check-in was saved to', () => {
    mockState.checkIns = fixtures();
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => { tree = TestRenderer.create(screen()); });
    act(() => tree.update(screen({ day: '2020-05-06' })));
    expect(texts(tree)).toContain('Wednesday, May 6');
    act(() => tree.unmount());
  });
});

describe('People and places', () => {
  const entry = (coreId: string, nuance: string) => ({
    coreId, nuanceId: `${coreId}.${nuance}`, symptomId: `${coreId}.${nuance}.x`,
  });
  const fear = entry('fear', 'anxious');
  const joy = entry('joy', 'grateful');
  const make = (id: string, day: number, who: string | null, feeling: typeof joy): CheckIn => {
    const now = new Date();
    return {
      id,
      createdAt: new Date(now.getFullYear(), now.getMonth(), day, 9).toISOString(),
      direction: 'inside-out',
      entries: [feeling],
      who,
      what: `marker(${id})`,
      where: null,
    };
  };
  const list = () => [
    make('s3', 2, 'Sam', joy), make('s2', 2, 'sam', fear), make('m1', 2, 'Mom', fear),
    make('s1', 1, 'Sam and Mom', fear), make('n1', 1, null, entry('anger', 'annoyed')),
  ];
  const pill = (tree: TestRenderer.ReactTestRenderer, label: string) =>
    tree.root.findAll((n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === label)[0];
  const markers = (tree: TestRenderer.ReactTestRenderer) => texts(tree).filter((x) => x.startsWith('marker('));

  it('narrows the calendar, the key and the list to one person, then to a feeling', async () => {
    mockState.checkIns = list();
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
    const tree = render();
    showMonth(tree);
    expect(markers(tree)).toHaveLength(5);
    // Two mentions are not enough to show.
    expect(texts(tree)).not.toContain('Mom');

    act(() => pill(tree, 'Sam, in 3 check-ins').props.onPress());
    expect(markers(tree)).toEqual(['marker(s3)', 'marker(s2)', 'marker(s1)']);
    expect(texts(tree)).toContain('Sam: 3 of 5 check-ins');
    // Anger keeps its place in the key, off, with nothing to show.
    expect(pill(tree, i18n.t('history.keyItem', { name: 'Anger', count: 0 })).props.accessibilityState.disabled).toBe(true);
    // Off, but its words are never faded: they have to stay readable.
    const off = pill(tree, i18n.t('history.keyItem', { name: 'Anger', count: 0 }));
    for (const word of off.findAllByType(Text)) {
      for (let n: TestRenderer.ReactTestInstance | null = word; n && n !== off.parent; n = n.parent) {
        const style = typeof n.props.style === 'function' ? n.props.style({ pressed: false }) : n.props.style;
        expect(StyleSheet.flatten(style)?.opacity ?? 1).toBe(1);
      }
    }
    const tile = tree.root.findAll((n) => n.props.day === 2 && Array.isArray(n.props.bands))[0];
    expect(tile.props.checkIns).toBe(2);
    // The spoken label still counts the whole day.
    expect(tile.props.label).toContain('3 check-ins');

    act(() => pill(tree, i18n.t('history.keyItem', { name: 'Fear', count: 2 })).props.onPress());
    expect(markers(tree)).toEqual(['marker(s2)', 'marker(s1)']);
    expect(texts(tree)).toContain('Sam, Fear: 2 of 5 check-ins');

    const button = tree.root.findByProps({ label: i18n.t('history.share') });
    act(() => button.props.onPress());
    await send(tree);
    const message: string = share.mock.calls[0][0].message!;
    expect(message.split('\n')[0]).toMatch(/, Sam, Fear$/);
    expect(message).not.toContain('marker(s3)');

    pressText(tree, i18n.t('history.showAll'));
    expect(markers(tree)).toHaveLength(5);
    act(() => tree.unmount());
  });

  it('explains itself before anyone comes up three times, and stays away without names', () => {
    mockState.checkIns = list().slice(1);
    let tree = render();
    showMonth(tree);
    expect(texts(tree)).toContain(i18n.t('history.peoplePlacesEmpty'));
    act(() => tree.unmount());
    mockState.checkIns = [make('n', 1, null, joy)];
    tree = render();
    showMonth(tree);
    expect(texts(tree)).not.toContain(i18n.t('history.peoplePlaces'));
    act(() => tree.unmount());
  });
});
