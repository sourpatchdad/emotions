import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Alert, Share, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CheckIn } from '../src/db/types';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 2, fontScale: 1 }),
}));

const mockState = { checkIns: [] as CheckIn[], error: null as Error | null, remove: jest.fn() };

jest.mock('../src/db', () => ({
  useCheckIns: () => ({
    ready: true,
    error: mockState.error,
    checkIns: mockState.checkIns,
    save: jest.fn(),
    remove: mockState.remove,
  }),
}));

// Synthetic labels: the last path segment, capitalized ("joy.excited" -> "Excited").
jest.mock('../src/data/lookup', () => ({
  labelFor: (id: string) => {
    const last = id.split('.').pop() ?? id;
    return last.charAt(0).toUpperCase() + last.slice(1);
  },
}));

import i18n from '../src/i18n';
import HistoryScreen from '../src/screens/HistoryScreen';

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
    expect(all).toContain('With Sam');
    expect(all).toContain('At Home');
    expect(all).toContain('Got good news');
    expect(all).toContain('2 check-ins');
    // Last year's check-in belongs to another day.
    expect(all).not.toContain('Anxious');
    expect(all).toContain('Share this day');
    act(() => tree.unmount());
  });

  it('shows the empty state when there is no history', () => {
    mockState.checkIns = [];
    const tree = render();
    const all = texts(tree);
    expect(all).toContain('No check-ins yet.');
    expect(all).toContain('Your check-ins will show up here, by day.');
    expect(all).not.toContain('Share this day');
    act(() => tree.unmount());
  });
});

afterEach(() => {
  mockState.error = null;
  mockState.remove.mockReset();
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
    const button = tree.root.findByProps({ label: i18n.t('history.shareDay') });
    expect(share).not.toHaveBeenCalled();
    await button.props.onPress();
    await button.props.onPress();
    expect(alert).not.toHaveBeenCalled();
    await button.props.onPress();
    expect(alert).toHaveBeenCalledWith(i18n.t('history.shareError'), i18n.t('history.tryAgain'));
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
      const previous = tree.root.findByProps({ accessibilityLabel: i18n.t('history.previousMonth') });
      act(() => previous.props.onPress());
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
    const previous = tree.root.findByProps({ accessibilityLabel: i18n.t('history.previousMonth') });
    act(() => previous.props.onPress());
    expect(texts(tree)).toContain('Frustrated');
    expect(texts(tree)).not.toContain('Excited');
    await tree.root.findByProps({ label: i18n.t('history.shareDay') }).props.onPress();
    const message = share.mock.calls[0][0].message;
    expect(message).toContain('Frustrated');
    expect(message).not.toContain('Got good news');
    expect(message).toContain(String(lastMonth.getFullYear()));
    act(() => tree.unmount());
  });

  it.each(['en', 'es'])('shares only entries inside the selected %s week', async (lang) => {
    await i18n.changeLanguage(lang);
    const today = new Date();
    const start = lang === 'es' ? 1 : 0;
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
    await tree.root.findByProps({ label: i18n.t('history.shareWeek') }).props.onPress();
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
    await tree.root.findByProps({ label: i18n.t('history.shareWeek') }).props.onPress();
    const expected = new Intl.DateTimeFormat('en', {
      weekday: 'long', month: 'long', day: 'numeric',
    }).format(new Date(entry.createdAt));
    expect(share.mock.calls[0][0].message).toContain(expected);
    act(() => tree.unmount());
  });
});
