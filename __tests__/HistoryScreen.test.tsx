import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CheckIn } from '../src/db/types';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 2, fontScale: 1 }),
}));

const mockState: { checkIns: CheckIn[] } = { checkIns: [] };

jest.mock('../src/db', () => ({
  useCheckIns: () => ({
    ready: true,
    error: null,
    checkIns: mockState.checkIns,
    save: jest.fn(),
    remove: jest.fn(() => Promise.resolve()),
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
