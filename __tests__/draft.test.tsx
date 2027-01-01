import React from 'react';
import { Alert, AppState } from 'react-native';
import { act } from 'react-test-renderer';
import CheckInScreen from '../src/features/checkin/CheckInScreen';
import { readDraft } from '../src/features/checkin/draft';
import { NoteSheet } from '../src/features/checkin/NoteSheet';
import EmotionWheel from '../src/features/wheel/EmotionWheel';
import i18n from '../src/i18n';
import { show } from './helpers/screen';

jest.mock('../src/settings/store', () => {
  const kept = new Map<string, string>();
  return { kept, readSetting: (key: string) => kept.get(key) ?? null, writeSetting: (key: string, value: string) => !!kept.set(key, value) };
});
const { kept: mockSettings } = jest.requireMock<{ kept: Map<string, string> }>('../src/settings/store');
jest.mock('../src/features/wheel/EmotionWheel', () => ({ __esModule: true, default: () => null }));
jest.mock('../src/features/sharing/ShareSheet', () => ({ ShareSheet: () => null }));

const KEY = 'unsaved.new';
const keep = ({ at, ...draft }: { at: string } & Record<string, unknown>) => mockSettings.set(KEY, JSON.stringify({ at, value: JSON.stringify(draft) }));
const NOW = new Date(2026, 5, 10, 21, 0);
const text = { who: '', what: '', where: '' };

beforeEach(() => mockSettings.clear());

it('brings back what was picked and written before the app closed, and forgets it once saved', async () => {
  jest.useFakeTimers();
  let page = await show(<CheckInScreen />);
  await act(async () => page.root.findByType(EmotionWheel).props.onPick('feeling', 'joy.grateful'));
  await act(async () => page.root.findAllByType(NoteSheet)[0].props.onText('what', 'Half a thought'));
  act(() => jest.advanceTimersByTime(500));
  await page.close();

  page = await show(<CheckInScreen />);
  expect([...page.root.findByType(EmotionWheel).props.picked]).toEqual(['joy.grateful']);
  expect(page.root.findAllByType(NoteSheet)[0].props.text.what).toBe('Half a thought');
  await page.press(i18n.t('checkIn.save'));
  expect(mockSettings.get(KEY)).toBe('');
  expect([...page.store.all.values()][0]).toMatchObject({ what: 'Half a thought', entries: [{ nuanceId: 'joy.grateful' }] });
  await page.close();
  jest.useRealTimers();
});

it('keeps the time it was started when it is found much later', () => {
  keep({ picks: { feelings: ['joy'] }, text, when: null, at: new Date(2026, 5, 9, 8, 30).toISOString() });
  expect(readDraft(NOW)?.when).toEqual({ day: '2026-06-09', minutes: 510 });
  keep({ picks: { feelings: ['joy'] }, text, when: null, at: new Date(2026, 5, 10, 20, 50).toISOString() });
  expect(readDraft(NOW)?.when).toBeNull();
});

it('is for when it was begun, not for now, when the app stayed open all night', async () => {
  jest.useFakeTimers({ now: new Date(2026, 5, 9, 22, 0) });
  const listen = jest.spyOn(AppState, 'addEventListener');
  listen.mockClear();
  const page = await show(<CheckInScreen />);
  const come = (state: 'background' | 'active') => act(async () => listen.mock.calls.forEach(([, told]) => (told as (s: string) => void)(state)));
  await act(async () => page.root.findByType(EmotionWheel).props.onPick('feeling', 'joy.grateful'));
  act(() => jest.advanceTimersByTime(500));
  await come('background');
  jest.setSystemTime(new Date(2026, 5, 9, 22, 40));
  await come('active');
  expect(readDraft()?.when).toBeNull();
  jest.setSystemTime(new Date(2026, 5, 10, 7, 30));
  await come('active');
  await page.press(i18n.t('checkIn.save'));
  expect(new Date([...page.store.all.values()][0].createdAt)).toEqual(new Date(2026, 5, 9, 22, 0));
  await page.close();
  jest.useRealTimers();
});

it('lets go of a time nobody chose, once what it was for is taken back', async () => {
  keep({ picks: { feelings: ['joy.grateful'] }, text, when: null, at: new Date(2026, 5, 9, 22, 0).toISOString() });
  const page = await show(<CheckInScreen />);
  const pick = (id: string) => act(async () => page.root.findByType(EmotionWheel).props.onPick('feeling', id));
  const note = () => page.root.findAllByType(NoteSheet)[0].props;
  expect(note().when).toEqual({ day: '2026-06-09', minutes: 22 * 60 });
  await pick('joy.grateful');
  await pick('joy.excited');
  expect(note().when).toBeNull();
  // One the person chose stays.
  await act(async () => note().onWhen({ day: '2026-06-08', minutes: 600 }));
  await pick('joy.excited');
  expect(note().when).toEqual({ day: '2026-06-08', minutes: 600 });
  await page.close();
});

it('still knows that nobody chose the time after the app closed again', () => {
  keep({ picks: { feelings: ['joy'] }, text, when: { day: '2026-06-09', minutes: 510 }, begun: true, at: NOW.toISOString() });
  expect(readDraft(NOW)?.begun).toBe(true);
  keep({ picks: { feelings: ['joy'] }, text, when: { day: '2026-06-09', minutes: 510 }, at: NOW.toISOString() });
  expect(readDraft(NOW)?.begun).toBeUndefined();
});

it.each([['nothing', ''], ['half a file', '{"picks":'], ['another shape', '[1]'], ['words it does not know', JSON.stringify({ at: '2026-06-10', value: '{"picks":{"feelings":["x.y",3]},"text":{"what":5}}' })]])('reads %s as no draft', (_case, raw) => {
  mockSettings.set(KEY, raw);
  expect(readDraft(NOW)).toBeNull();
});

describe('a draft and another day', () => {
  const wheel = (page: Awaited<ReturnType<typeof show>>) => page.root.findByType(EmotionWheel).props;

  it('asks before a day from the journal takes the place of what was started', async () => {
    const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const page = await show(<CheckInScreen />);
    await act(async () => wheel(page).onPick('feeling', 'joy.grateful'));
    await page.update(<CheckInScreen day="2026-03-04" visit={1} />);
    expect(ask).toHaveBeenCalledTimes(1);
    expect([...wheel(page).picked]).toEqual(['joy.grateful']);
    expect(page.texts()).not.toContain(i18n.t('checkIn.titlePast'));
    await act(async () => ask.mock.calls[0][2]?.[1].onPress?.());
    expect([...wheel(page).picked]).toEqual([]);
    expect(page.texts()).toContain(i18n.t('checkIn.titlePast'));
    ask.mockRestore();
    await page.close();
  });
});
