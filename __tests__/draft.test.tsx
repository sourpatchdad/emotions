import React from 'react';
import { Alert } from 'react-native';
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

const KEY = 'checkin.draft';
const keep = (draft: object) => mockSettings.set(KEY, JSON.stringify(draft));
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

it.each([['nothing', ''], ['half a file', '{"picks":'], ['another shape', '[1]'], ['words it does not know', '{"picks":{"feelings":["x.y",3]},"text":{"what":5}}']])('reads %s as no draft', (_case, raw) => {
  mockSettings.set(KEY, raw);
  expect(readDraft(NOW)).toBeNull();
});

describe('a draft that is not this one', () => {
  const wheel = (page: Awaited<ReturnType<typeof show>>) => page.root.findByType(EmotionWheel).props;

  it('leaves the draft another tab is keeping', async () => {
    jest.useFakeTimers();
    const page = await show(<CheckInScreen />);
    keep({ picks: {}, text: { ...text, what: 'Written in the other tab' }, when: null, at: NOW.toISOString() });
    const theirs = mockSettings.get(KEY);
    await act(async () => wheel(page).onPick('feeling', 'joy.grateful'));
    act(() => jest.advanceTimersByTime(500));
    await page.press(i18n.t('checkIn.save'));
    expect(mockSettings.get(KEY)).toBe(theirs);
    await page.close();
    jest.useRealTimers();
  });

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
