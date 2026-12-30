import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Image, Platform, Share, Text, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CheckIn } from '../src/domain/checkIn';

const mockSettings = new Map<string, string>();
jest.mock('../src/settings/store', () => ({
  // The language is read while this file is still loading.
  readSetting: (key: string) => mockSettings?.get(key) ?? null,
  writeSetting: (key: string, value: string) => !!mockSettings.set(key, value),
}));
const mockState = { checkIns: [] as CheckIn[] };
jest.mock('../src/storage', () => ({ useCheckIns: () => mockState }));
const mockFile = { send: jest.fn(), release: jest.fn(), make: jest.fn() };
const mockSendText = jest.fn();
jest.mock('../src/features/sharing/reportFile', () => ({
  FORMATS: ['picture', 'pdf', 'text'],
  PictureTooLongError: class extends Error {},
  opensShareSheet: () => true,
  makeReportFile: (...args: unknown[]) => mockFile.make(...args),
  sendText: (...args: unknown[]) => mockSendText(...args),
}));

import i18n from '../src/i18n';
import { PictureTooLongError } from '../src/features/sharing/reportFile';
import { ShareSheet } from '../src/features/sharing/ShareSheet';
import { broad, checkIn, feels, senses } from './helpers/shared';

const NOW = new Date(2026, 11, 29, 18, 0); // a Tuesday
const on = (id: string, month: number, day: number, more: Partial<CheckIn>) => checkIn(id, new Date(2026, month, day, 9, 5), more);
const LIST = [
  on('today', 11, 29, { entries: [feels('fear.worried'), broad('joy')], who: 'Sam', what: 'Long meeting', where: 'Office' }),
  on('week', 11, 28, { entries: [senses('body.tight-chest')] }),
  on('month', 11, 10, { what: 'Slow day', starred: true }),
  on('older', 9, 2, { entries: [feels('calm.okay')] }),
];
const metrics = { frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

let tree: TestRenderer.ReactTestRenderer;
const onClose = jest.fn();
const show = (ids?: readonly string[], visible = true) => (
  <SafeAreaProvider initialMetrics={metrics}>
    <ShareSheet visible={visible} ids={ids} what="Calm, 2026" onClose={onClose} />
  </SafeAreaProvider>
);
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(400)));
const start = async (ids?: readonly string[]) => {
  await act(async () => void (tree = TestRenderer.create(show(ids))));
  await settle();
};
const key = (name: string) => i18n.t(`shareSheet.${name}`);
const texts = () => tree.root.findAllByType(Text).map((x) => [x.props.children].flat().join('')).join('\n');
/** The pressable whose spoken name starts with `label`. */
const control = (label: string) =>
  tree.root.find((x) => typeof x.props.onPress === 'function' && !!x.props.accessibilityRole && String(x.props.accessibilityLabel ?? '').startsWith(label));
const press = async (label: string) => {
  await act(async () => control(label).props.onPress());
  await settle();
};
const asText = async () => {
  await press(key('format'));
  await press(key('text'));
};
const include = async (...fields: string[]) => {
  await press(key('include'));
  for (const f of fields) await press(key(`fields.${f}`));
  await press(key('include'));
};
const send = () => press(key('share'));
const sent = () => mockSendText.mock.calls.at(-1)![1] as string;

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  await i18n.changeLanguage('en');
  mockSettings.clear();
  mockState.checkIns = LIST;
  jest.clearAllMocks();
  mockSendText.mockResolvedValue('shared');
  mockFile.send.mockResolvedValue('shared');
  mockFile.make.mockImplementation(async () => ({
    pages: [{ uri: 'blob:1', words: 'page one' }, { uri: 'blob:2', words: 'page two' }], ratio: 1, send: mockFile.send, release: mockFile.release,
  }));
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

it('opens on this week with nothing personal on, and sends the text it shows', async () => {
  await start();
  await asText();
  expect(texts()).toContain(i18n.t('shareSheet.privacy', { count: 2 }));
  await send();
  expect(sent()).toContain('Feelings: Worried, Joy');
  expect(sent()).toContain('Body: Tight chest');
  expect(sent()).not.toMatch(/Slow day|Long meeting|Sam|Office|9:05/);
  expect(texts()).toContain('Not included: times, notes, people, places.');
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('shows the exact words before they go', async () => {
  await start();
  await asText();
  await include('notes');
  await act(async () => tree.root.findByType(TextInput).props.onChangeText('  For Tuesday  '));
  const shown = texts();
  await send();
  expect(shown).toContain(sent());
  expect(sent()).toContain('\nFor Tuesday\n');
  expect(sent()).toContain('Long meeting');
  expect(sent()).not.toContain('Sam');
});

it('narrows to a period, to starred ones and to a feeling', async () => {
  await start();
  await asText();
  await include('notes');
  await press(key('period'));
  await press(key('periods.all'));
  await press(key('starred'));
  await send();
  expect(sent()).toContain('Slow day');
  expect(sent()).not.toMatch(/Worried|Okay/);
  await press(key('starred'));
  await press(key('feelings'));
  await press('Joy');
  await send();
  expect(sent()).toContain('Feelings: Joy\n');
  expect(sent()).not.toMatch(/Worried|Slow day|Tight chest/);
});

it('does not share more when a period has none of a chosen feeling', async () => {
  await start();
  await press(key('period'));
  await press(key('periods.all'));
  await press(key('feelings'));
  await press('Calm');
  await press(key('period'));
  await press(key('periods.week'));
  expect(texts()).toContain(key('none'));
  expect(control(key('share')).props.disabled).toBe(true);
});

it('takes one check-in out, then all of them', async () => {
  await start();
  await asText();
  await press(key('checkIns'));
  await press('Mon, Dec 28, 2026');
  expect(control('Mon, Dec 28, 2026').props.accessibilityState).toEqual({ checked: false });
  expect(texts()).toContain('1 of 2');
  await send();
  expect(sent()).not.toContain('Tight chest');
  await press(key('chooseNone'));
  expect(texts()).toContain(key('nothing'));
  expect(control(key('share')).props.disabled).toBe(true);
  await press(key('chooseAll'));
  expect(texts()).toContain('2 of 2');
});

it('says how many are left with nothing to show', async () => {
  await start();
  await press(key('include'));
  await press(key('fields.sensations'));
  expect(texts()).toContain(i18n.t('shareSheet.leftOut', { count: 1 }));
  expect(texts()).toContain(i18n.t('shareSheet.privacy', { count: 1 }));
});

it('starts from the check-ins it is given, and leaves the marker alone', async () => {
  await start(['older', 'month']);
  expect(texts()).toContain('2 check-ins from your journal: Calm, 2026');
  await include('notes');
  expect(tree.root.findAll((x) => x.props.accessibilityLabel?.startsWith?.(`${key('period')},`))).toHaveLength(0);
  await asText();
  await send();
  expect(sent()).toMatch(/Okay[\s\S]*Slow day/);
  expect(mockSettings.size).toBe(0);
});

it('remembers no choice between openings', async () => {
  await start();
  await press(key('include'));
  for (const f of ['notes', 'people', 'places', 'times']) await press(key(`fields.${f}`));
  expect(texts()).toContain(key('everything'));
  await act(async () => tree.update(show(undefined, false)));
  await act(async () => tree.update(show()));
  await settle();
  expect(texts()).toContain('Dates, feelings, body sensations');
  expect(texts()).not.toContain(key('everything'));
});

describe('when the journal changes in another tab while this page is open', () => {
  const elsewhere = async (list: CheckIn[]) => {
    mockState.checkIns = list;
    await act(async () => tree.update(show(['today'])));
    await settle();
  };
  const changed = { ...LIST[0], what: 'Added later, private' };

  it('sends exactly the text that was shown', async () => {
    await start(['today']);
    await asText();
    await include('notes');
    await elsewhere([changed, ...LIST.slice(1)]);
    expect(texts()).toContain(key('older'));
    await send();
    expect(sent()).toContain('Long meeting');
    expect(sent()).not.toContain('Added later');
  });

  it.each(['picture', 'pdf'])('sends the %s that was shown, and makes no other', async (format) => {
    await start(['today']);
    await press(key('format'));
    await press(key(format));
    await include('notes');
    const made = mockFile.make.mock.calls.length;
    await elsewhere([changed, ...LIST.slice(1)]);
    expect(mockFile.make).toHaveBeenCalledTimes(made);
    await send();
    expect(mockFile.send).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mockFile.make.mock.calls.at(-1)![1])).not.toContain('Added later');
  });

  it('shows the newest when asked, also when it was deleted', async () => {
    await start(['today']);
    await asText();
    await include('notes');
    await elsewhere([changed, ...LIST.slice(1)]);
    await press(key('showNewest'));
    expect(texts()).toContain('Added later, private');
    expect(texts()).not.toContain(key('older'));
    await elsewhere(LIST.slice(1));
    await press(key('showNewest'));
    expect(texts()).toContain(key('none'));
    expect(control(key('share')).props.disabled).toBe(true);
  });

  it('says nothing when something else changed, or the list was only read again', async () => {
    await start(['today']);
    await elsewhere([{ ...LIST[0] }, { ...LIST[1], what: 'Other' }, ...LIST.slice(2)]);
    expect(texts()).not.toContain(key('older'));
  });
});

describe('since I last shared', () => {
  const offered = () => tree.root.findAll((x) => x.props.accessibilityLabel === key('periods.sinceLast')).length > 0;

  it('is not offered before a first share, then starts from the day of it', async () => {
    await start();
    await press(key('period'));
    expect(offered()).toBe(false);
    await asText();
    await send();
    expect([...mockSettings.values()]).toEqual(['2026-12-29']);
    act(() => tree.unmount());
    await start();
    await asText();
    await press(key('period'));
    await press(key('periods.sinceLast'));
    await send();
    expect(sent()).toContain('Worried');
    expect(sent()).not.toContain('Tight chest');
  });

  it.each(['cancelled', 'downloaded', 'opened'])('does not count one that was %s, and never says it was shared', async (result) => {
    mockSendText.mockResolvedValue(result);
    await start();
    await asText();
    await send();
    expect(mockSettings.size).toBe(0);
    expect(onClose).not.toHaveBeenCalled();
    expect(texts()).not.toMatch(/\bshared\b/i);
    expect(texts().includes(key('downloaded'))).toBe(result === 'downloaded');
    expect(control(key('share')).props.disabled).toBe(false);
  });

  it('does not count one that failed, and says so', async () => {
    mockSendText.mockRejectedValue(new Error('refused'));
    await start();
    await asText();
    await send();
    expect(texts()).toContain(key('failed'));
    expect(mockSettings.size).toBe(0);
  });
});

it('shows each page of a file, and frees it when something changes and when the page closes', async () => {
  await start();
  const page = () => tree.root.findByType(Image).props;
  expect(page()).toMatchObject({ source: { uri: 'blob:1' }, accessibilityLabel: 'page one' });
  await press(key('nextPage'));
  expect(page().source.uri).toBe('blob:2');
  await press(key('summary'));
  expect(mockFile.release).toHaveBeenCalledTimes(1);
  expect(mockFile.make.mock.calls.at(-1)![1].summary[0]).toBe('2 check-ins');
  await act(async () => tree.update(show(undefined, false)));
  expect(mockFile.release).toHaveBeenCalledTimes(2);
});

it('cannot send a file while a newer one is being made', async () => {
  await start();
  await act(async () => control(key('summary')).props.onPress());
  expect(control(key('share')).props.disabled).toBe(true);
  expect(texts()).toContain(key('preparing'));
  await settle();
  expect(control(key('share')).props.disabled).toBe(false);
});

it.each([['tooLong', () => new PictureTooLongError()], ['notMade', () => new Error('no canvas')]] as const)('says when a file is %s', async (problem, cause) => {
  mockFile.make.mockRejectedValue(cause());
  await start();
  expect(texts()).toContain(key(problem));
  expect(control(key('share')).props.disabled).toBe(true);
});

describe('on a phone', () => {
  const { sendText } = jest.requireActual('../src/features/sharing/reportFile');
  const os = Platform.OS;
  afterEach(() => void (Platform.OS = os));

  it.each([
    ['ios', Share.sharedAction, 'shared'],
    ['ios', Share.dismissedAction, 'cancelled'],
    ['android', Share.sharedAction, 'opened'],
  ] as const)('%s reporting %s means %s', async (platform, action, result) => {
    Platform.OS = platform as typeof os;
    jest.spyOn(Share, 'share').mockResolvedValue({ action } as never);
    await start();
    expect(await sendText('name', 'words')).toBe(result);
  });
});
