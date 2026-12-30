import React from 'react';
import { AppState, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ShellContext, type Shell } from '../src/app/shell';
import { feelingEntry, sensationEntry, type CheckIn } from '../src/domain/checkIn';
import { nameOf } from '../src/domain/vocabulary';
import PatternsScreen from '../src/features/patterns/PatternsScreen';
import i18n from '../src/i18n';
import { CheckInsProvider } from '../src/storage';
import type { CheckInStore } from '../src/storage/store';
import { memoryStore } from './helpers/memoryStore';

jest.mock('../src/storage/openStore', () => ({}));
let mockWidth = 375;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 800, scale: 2, fontScale: 1 }),
}));

const metrics = { frame: { x: 0, y: 0, width: 375, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const showInJournal = jest.fn();
const shell = { showInJournal, openSettings: jest.fn(), checkInOn: jest.fn() } as unknown as Shell;
let tree: TestRenderer.ReactTestRenderer;
let made = 0;

const checkIn = (day: string, words: string[], rest: Partial<CheckIn> = {}): CheckIn => ({
  id: String(++made),
  createdAt: new Date(`${day}T10:00`).toISOString(),
  direction: 'inside-out',
  entries: words.map((id) => (id.startsWith('body.') ? sensationEntry(id) : feelingEntry(id))),
  who: null,
  what: null,
  where: null,
  ...rest,
});
const times = (n: number, words: string[], rest: Partial<CheckIn> = {}) => Array.from({ length: n }, () => checkIn('2026-06-15', words, rest));

async function open(openStore: () => Promise<CheckInStore>) {
  await act(async () => {
    tree = TestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <ShellContext.Provider value={shell}>
          <CheckInsProvider openStore={openStore}>
            <PatternsScreen />
          </CheckInsProvider>
        </ShellContext.Provider>
      </SafeAreaProvider>,
    );
  });
}
const show = (all: CheckIn[]) => open(async () => memoryStore(all));

const texts = () => tree.root.findAllByType(Text).map((x) => [x.props.children].flat().join(''));
function press(label: string) {
  const [button] = tree.root.findAll((x) => x.props.accessibilityLabel === label && typeof x.props.onPress === 'function');
  if (!button) throw new Error(`No button reads "${label}"`);
  act(() => button.props.onPress());
}
const asked = () => {
  const [filter, from] = showInJournal.mock.calls.at(-1);
  expect(from).toBe('patterns');
  return filter;
};

const MONTH = { from: '2026-05-17', to: '2026-06-15' };

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-06-15T18:00') });
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
  mockWidth = 375;
  showInJournal.mockClear();
  await i18n.changeLanguage('en');
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const NINE = () => [
  ...times(5, ['fear.overwhelmed', 'body.tense-shoulders'], { who: 'Sam', where: 'Work', starred: true }),
  ...times(2, ['fear.overwhelmed']),
  ...times(2, [], { what: 'A note' }),
];

it('opens the journal on what a row counts', async () => {
  await show(NINE());
  expect(texts()).toEqual(expect.arrayContaining(['9 check-ins on 1 day', 'Out of 9 check-ins.', 'This shows what you recorded, not why.']));

  press('Overwhelmed, 7 of 9 check-ins. Shows them in the journal.');
  expect(asked()).toEqual({ ...MONTH, feeling: 'fear.overwhelmed' });
  press('Tense shoulders, 5 of 9 check-ins. Shows them in the journal.');
  expect(asked()).toEqual({ ...MONTH, sensation: 'body.tense-shoulders' });
  press('You chose “Tense shoulders” in five of the seven check-ins with “Overwhelmed.” Shows them in the journal.');
  expect(asked()).toEqual({ ...MONTH, feeling: 'fear.overwhelmed', sensation: 'body.tense-shoulders' });
  press('Morning, 9 of 9 check-ins. Shows them in the journal.');
  expect(asked()).toEqual({ ...MONTH, part: 'morning' });
  press('Sam, 5 of 9 check-ins. Shows them in the journal.');
  expect(asked()).toEqual({ ...MONTH, who: 'sam' });
  press('Work, 5 of 9 check-ins. Shows them in the journal.');
  expect(asked()).toEqual({ ...MONTH, where: 'work' });
  press('Starred, 5 of 9 check-ins. Shows them in the journal.');
  expect(asked()).toEqual({ ...MONTH, starred: true });
});

it('does the same in Spanish', async () => {
  await i18n.changeLanguage('es');
  await show(NINE());
  expect(texts()).toEqual(expect.arrayContaining(['9 registros en 1 día', 'De 9 registros.', 'Esto muestra lo que registraste, no el porqué.']));
  press('Agobio, 7 de 9 registros. Los muestra en el diario.');
  expect(asked()).toEqual({ ...MONTH, feeling: 'fear.overwhelmed' });
  press('Elegiste “Hombros tensos” en cinco de los siete registros con “Agobio”. Los muestra en el diario.');
  expect(asked()).toEqual({ ...MONTH, feeling: 'fear.overwhelmed', sensation: 'body.tense-shoulders' });
});

it('tells two feelings from the one recorded less, and opens the check-ins with both', async () => {
  await show([...times(3, ['fear.anxious', 'joy.excited']), ...times(9, ['fear.anxious']), ...times(1, ['joy.excited'])]);
  press('You chose “Anxious” in three of the four check-ins with “Excited.” Shows them in the journal.');
  expect(asked()).toEqual({ ...MONTH, feeling: 'joy.excited', alsoFeeling: 'fear.anxious' });
});

it('opens only the check-ins that kept to a broad word', async () => {
  await show(times(3, ['joy', 'body.trembling']));
  press('Just Joy, 3 of 3 check-ins. Shows them in the journal.');
  expect(asked()).toEqual({ ...MONTH, feeling: 'joy', broadOnly: true });
  expect(texts()).toContain('You chose “Trembling” in all three check-ins with “Just Joy.”');
});

it('changes the range, and leaves the dates out for all time', async () => {
  await show([checkIn('2026-06-15', ['joy.excited']), checkIn('2026-06-01', ['fear.anxious'])]);
  press('7 days');
  expect(texts()).toEqual(expect.arrayContaining(['1 check-in on 1 day', 'Out of 1 check-in.', 'Not recorded before June 9.']));
  press('All');
  press('Anxious, 1 of 2 check-ins. Shows them in the journal.');
  expect(asked()).toEqual({ feeling: 'fear.anxious' });
});

it('shows only counts when there are fewer than three check-ins', async () => {
  const few = i18n.t('patterns.few');
  await show(times(2, ['fear.anxious', 'body.trembling']));
  expect(texts()).toEqual(expect.arrayContaining([few, 'Anxious', 'Trembling']));
  expect(texts()).not.toContain(i18n.t('patterns.inBody'));
  act(() => tree.unmount());
  await show(times(3, ['fear.anxious']));
  expect(texts()).not.toContain(few);
});

it('starts a long list with six rows', async () => {
  const words = ['fear.anxious', 'joy.excited', 'joy.proud', 'joy.playful', 'joy.hopeful', 'joy.curious', 'joy.grateful', 'joy.inspired'];
  await show(words.map((w) => checkIn('2026-06-15', [w])));
  const rows = () => words.filter((w) => texts().includes(nameOf(w, 'en'))).length;
  expect(rows()).toBe(6);
  press('Show all 8');
  expect(rows()).toBe(8);
  press('Show fewer');
  expect(rows()).toBe(6);
});

it('says so when nothing was recorded, ever or in this range', async () => {
  await show([]);
  expect(texts()).toEqual(['Patterns', i18n.t('patterns.empty'), i18n.t('patterns.emptyHint'), i18n.t('journal.checkIn')]);
  press(i18n.t('journal.checkIn'));
  expect(shell.checkInOn).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
  await show([checkIn('2025-01-01', ['joy.excited'])]);
  expect(texts()).toContain('No check-ins in the last 30 days.');
  press('All');
  expect(texts()).toContain('1 check-in on 1 day');
});

it('shows only its title until storage answers, then says what is wrong', async () => {
  let fail: (e: Error) => void = () => undefined;
  await open(() => new Promise((_, reject) => (fail = reject)));
  expect(texts()).toEqual(['Patterns']);
  await act(async () => fail(new Error('closed')));
  expect(texts()).toEqual(['Patterns', i18n.t('common.storageBlockedDevice')]);
});

it('shows every section in a wide window too', async () => {
  await show(NINE());
  const phone = texts().sort();
  act(() => tree.unmount());
  mockWidth = 1200;
  await show(NINE());
  expect(texts().sort()).toEqual(phone);
});
