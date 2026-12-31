import React, { act } from 'react';
import { feelingEntry, sensationEntry, type CheckIn } from '../src/domain/checkIn';
import PatternsScreen from '../src/features/patterns/PatternsScreen';
import i18n from '../src/i18n';
import { made, show } from './helpers/screen';
import { memoryStore } from './helpers/memoryStore';

jest.mock('../src/storage/openStore', () => ({}));
// Things land at once here. How they move on the way is in unfold.test.tsx.
jest.mock('../src/ui/useReduceMotion', () => ({ useReduceMotion: () => true }));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => ({ width: 375, height: 800, scale: 2, fontScale: 1 }) }));

const t = (key: string, options = {}) => i18n.t(key, options) as string;
const at = (month: number, day: number, words: string[], over: Partial<CheckIn> = {}, hour = 9) =>
  made(`${month}-${day}-${hour}`, new Date(2026, month - 1, day, hour), { entries: words.map((id) => (id.startsWith('body.') ? sensationEntry(id) : feelingEntry(id))), ...over });

const JUNE = [
  at(6, 15, ['joy.grateful', 'body.warm-chest'], { who: 'Mom', where: 'Home', what: 'Called Mom.' }, 20),
  at(6, 15, ['fear.anxious', 'body.tight-chest'], { who: 'Sam', where: 'Work', what: 'A long meeting.' }),
  at(6, 12, ['fear.anxious', 'body.tight-jaw'], { who: 'Sam', where: 'Work' }),
  at(6, 10, ['fear.anxious'], { where: 'The car' }, 20),
  at(6, 3, ['fear.anxious', 'body.trembling']),
  at(6, 1, ['fear.anxious', 'body.tight-chest']),
];
const MAY = at(5, 20, ['sadness.lonely'], { what: 'Quiet house.' });

let page: Awaited<ReturnType<typeof show>>;
const open = async (all: CheckIn[]) => (page = await show(<PatternsScreen />, all));
const text = () => page.texts().join('\n');
const day = (n: number) => new RegExp(`June ${n}, `);
const chest = () => t('patterns.spotShows', { spot: 'Chest' });
const rows = () => page.root.findAll((n) => typeof n.props.side === 'string' && n.props.checkIn).length;

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 5, 15, 21) });
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await page.close();
  jest.useRealTimers();
});

it('opens on this month, with its feelings and what was felt where', async () => {
  await open([...JUNE, MAY]);
  expect(page.texts()).toEqual(expect.arrayContaining(['June', 'All of June', 'Anxious', 'Grateful', 'Tight jaw', 'Tight chest, Warm chest', 'Trembling', 'Whole body', 'Tap a day or feeling']));
  expect(page.texts()).not.toContain('Lonely');
  expect(page.has('Monday, June 15, 2 check-ins, Anxious, Grateful')).toBe(true);
  expect(rows()).toBe(0);
});

it('opens a day, a place on that day, and the month again', async () => {
  await open([...JUNE, MAY]);
  await page.press(day(15));
  expect(page.texts()).toEqual(expect.arrayContaining(['Mon, June 15', 'Check-ins on this day', 'Morning', 'Evening', 'Called Mom.']));
  expect(rows()).toBe(2);
  await page.press(chest());
  expect(page.texts()).toEqual(expect.arrayContaining(['Mon, June 15', 'What you felt in your chest']));
  await page.press(chest());
  expect(page.texts()).toContain('Check-ins on this day');
  await page.press(day(15));
  expect(page.texts()).toContain('All of June');
  // They know now.
  expect(page.texts()).not.toContain('Tap a day or feeling');
});

it('says so when there is nothing on a day or at a place', async () => {
  await open([...JUNE, MAY]);
  await page.press(day(2));
  expect(page.texts()).toContain('Nothing saved on this day.');
  await page.press(day(10));
  expect(page.texts()).toContain('Anxious');
  await page.press(chest());
  expect(page.texts()).toContain('Nothing saved here on this day.');
  await page.press('Grateful');
  await page.press(t('patterns.spotShows', { spot: 'Face' }));
  expect(page.texts()).toContain('Grateful was not saved here in June.');
});

it('opens a feeling with when, where and who with, and stays on it when a place is tapped', async () => {
  await open([...JUNE, MAY]);
  await page.press('Anxious');
  expect(text()).toContain('5 times');
  expect(page.texts()).toEqual(expect.arrayContaining(['When', 'Morning', '4 of 5 times', 'Where', 'Work', 'Who with', 'Sam', 'Days you felt anxious', 'Mon 15']));
  expect(rows()).toBe(3);
  await page.press(chest());
  expect(text()).toContain('Chest');
  expect(page.texts()).toEqual(expect.arrayContaining(['Days you felt anxious here', '2 of 5 times']));
  expect(page.texts()).not.toContain('Who with');
  expect(rows()).toBe(2);
});

it('shows the rest of a long list when asked, and leads to the same ones in the journal', async () => {
  await open(JUNE);
  await page.press('Anxious');
  const [more] = page.root.findAll((n) => n.props.accessibilityState?.expanded === false && n.props.accessibilityLabel === 'Show 2 more');
  expect(more).toBeTruthy();
  await page.press('See in Journal');
  expect(page.shell.showInJournal).toHaveBeenCalledWith({ feeling: 'fear.anxious', from: '2026-06-01', to: '2026-06-30' }, 'patterns');
  expect(page.shell.openCheckIn).not.toHaveBeenCalled();
});

it('leaves out when and where until a feeling has come up a few times', async () => {
  await open([JUNE[1], JUNE[2]]);
  await page.press('Anxious');
  expect(page.texts()).toContain('Days you felt anxious');
  expect(page.texts()).not.toContain('Who with');
});

it('goes to another month, keeps the feeling, and shows them all', async () => {
  await open([...JUNE, MAY]);
  await page.press('Anxious');
  await page.press('Earlier month');
  expect(page.texts()).toEqual(expect.arrayContaining(['May', 'Lonely', 'Nothing saved in May.']));
  expect(text()).toContain('Not saved');
  await page.press(`May. ${t('journal.chooseMonth')}`);
  await page.press('All time');
  expect(text()).toContain('5 times');
  await page.press('June. Shows this month.');
  expect(page.texts()).toContain('All of June');
});

it('starts on the last month with something in it', async () => {
  await open([MAY]);
  expect(page.texts()).toContain('All of May');
});

it('does the same in Spanish', async () => {
  await i18n.changeLanguage('es');
  await open([...JUNE, MAY]);
  expect(page.texts()).toEqual(expect.arrayContaining(['Patrones', 'Junio', 'Todo junio', 'Todo el cuerpo']));
  await page.press('Ansiedad');
  expect(page.texts()).toEqual(expect.arrayContaining(['Días en que sentiste ansiedad', 'Con quién', '4 de 5 veces', 'Lun 15']));
});

it('keeps many feelings on one line, and shows them all in place of the calendar', async () => {
  const many = ['joy.grateful', 'fear.anxious', 'low.drained', 'joy.playful', 'sadness.lonely', 'anger.frustrated', 'connection.loved'];
  await open(many.map((id, i) => at(6, i + 1, [id])));
  // How wide things are is only known once they are drawn.
  const drawn = page.root.findAll((n) => typeof n.type === 'string' && !!n.props.onLayout);
  await act(async () => drawn.forEach((n) => n.props.onLayout({ nativeEvent: { layout: { width: 343, height: 44 } } })));
  expect(page.has('More feelings')).toBe(true);
  expect(page.has('Feelings before these')).toBe(true);
  await page.press('All 7 feelings');
  // They take the place of the calendar, which comes back when one is picked.
  expect(page.has('Calendar')).toBe(true);
  await act(async () => page.root.findAll((n) => n.props.accessibilityLabel === 'Lonely' && typeof n.props.onPress === 'function').at(-1)!.props.onPress());
  expect(page.has('Calendar')).toBe(false);
  expect(page.has('All 7 feelings')).toBe(true);
  expect(text()).toContain('1 time');
});

it('leads to a first check-in when there is none', async () => {
  await open([]);
  expect(page.texts()).toEqual(['Patterns', t('patterns.empty'), t('patterns.emptyHint'), t('journal.checkIn')]);
  await page.press(t('journal.checkIn'));
  expect(page.shell.checkInOn).toHaveBeenCalledWith('2026-06-15');
});

it('says what is wrong when what is saved cannot be read', async () => {
  const store = memoryStore([]);
  store.list = () => Promise.reject(new Error('closed'));
  page = await show(<PatternsScreen />, [], store);
  expect(page.texts()).toEqual(['Patterns', t('common.storageBlockedDevice')]);
});
