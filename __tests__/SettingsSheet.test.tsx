import React from 'react';
import { Linking, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import TestRenderer, { act } from 'react-test-renderer';

const mockStore = new Map<string, string>();
jest.mock('../src/settings/store', () => ({
  readSetting: (key: string) => mockStore?.get(key) ?? null,
  writeSetting: (key: string, value: string) => void mockStore.set(key, value),
}));

const mockReminders = {
  getReminder: jest.fn(async (): Promise<Reminder | null> => null),
  getReminderPermission: jest.fn(async (): Promise<string> => 'undetermined'),
  enableReminder: jest.fn(async (_reminder: Reminder): Promise<string> => 'scheduled'),
  disableReminder: jest.fn(async () => undefined),
  refreshReminderLanguage: jest.fn(async () => undefined),
};
let mockSupported = true;
jest.mock('../src/settings/reminders', () => Object.defineProperty({
  ...jest.requireActual('../src/settings/reminders'),
  getReminder: () => mockReminders.getReminder(),
  getReminderPermission: () => mockReminders.getReminderPermission(),
  enableReminder: (t: Reminder) => mockReminders.enableReminder(t),
  disableReminder: () => mockReminders.disableReminder(),
  refreshReminderLanguage: () => mockReminders.refreshReminderLanguage(),
}, 'remindersSupported', { get: () => mockSupported }));
jest.mock('../src/features/backup/files', () => ({ saveTextFile: jest.fn(), pickTextFile: jest.fn() }));

import app from '../app.json';
import i18n, { setLanguageChoice } from '../src/i18n';
import { en } from '../src/i18n/locales';
import { HelpSheet } from '../src/features/help/HelpSheet';
import { SettingsSheet } from '../src/features/settings/SettingsSheet';
import { setAppearance } from '../src/settings/appearance';
import type { Reminder } from '../src/settings/reminders';
import { ScrollColumn } from '../src/ui/ScrollColumn';
import { CheckInsProvider } from '../src/storage';
import { memoryStore } from './helpers/memoryStore';

// The stand-in phone has the 24-hour clock on. This one leaves it to the region.
jest.mock('expo-localization', () => ({ ...jest.requireActual('expo-localization'), getCalendars: () => [{ uses24hourClock: null }] }));

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const words = en.settings;
let tree: TestRenderer.ReactTestRenderer;

const texts = () => tree.root.findAllByType(Text).map((n) => [n.props.children].flat().join(''));
const headings = () =>
  tree.root.findAllByType(Text).filter((n) => n.props.accessibilityRole === 'header').map((n) => n.props.children);
const radios = (group: string) =>
  tree.root
    .find((n) => n.props.accessibilityRole === 'radiogroup' && n.props.accessibilityLabel === group)
    .findAll((n) => n.props.accessibilityRole === 'radio' && typeof n.props.onPress === 'function', { deep: false });
const checked = (group: string) =>
  radios(group).filter((r) => r.props.accessibilityState.checked).map((r) => r.props.accessibilityLabel);
const choose = (group: string, name: RegExp) =>
  act(async () => radios(group).find((r) => name.test(r.props.accessibilityLabel))!.props.onPress());
const button = (label: string) =>
  tree.root.findAll((n) => n.props.accessibilityLabel === label && n.props.accessibilityRole === 'button' && n.props.onPress)[0];

const page = (visible = true) => (
  <SafeAreaProvider initialMetrics={metrics}>
    <CheckInsProvider openStore={openStore}>
      <SettingsSheet visible={visible} onClose={jest.fn()} />
    </CheckInsProvider>
  </SafeAreaProvider>
);
const openStore = async () => memoryStore();
const render = () =>
  act(async () => {
    tree = TestRenderer.create(page());
  });

beforeEach(async () => {
  mockSupported = true;
  jest.clearAllMocks();
  mockReminders.getReminder.mockResolvedValue(null);
  mockReminders.getReminderPermission.mockResolvedValue('undetermined');
  mockReminders.enableReminder.mockResolvedValue('scheduled');
  setAppearance('device');
  await setLanguageChoice('device');
  await i18n.changeLanguage('en');
});
afterEach(() => act(() => tree.unmount()));

it('has every section, in order, and the version of the app', async () => {
  await render();
  expect(headings()).toEqual([
    words.label, words.appearance, words.language, words.reminder, words.checkIns, words.privacy, words.helpNow,
  ]);
  expect(texts()).toContain(`Somatic Canvas, version ${app.expo.version}`);
});

it('says who to turn to, and opens the phone only when asked', async () => {
  const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await render();
  expect(texts()).toContain(i18n.t('common.urgentHelp'));
  expect(texts()).toContain('In the United States or Canada, call or text 988, day or night.');
  expect(opened).not.toHaveBeenCalled();
  const press = (label: string) => act(async () => tree.root.find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function' && !!n.props.accessibilityRole).props.onPress());
  await press('Call 988');
  await press('Text 988');
  expect(opened.mock.calls).toEqual([['tel:988'], ['sms:988']]);
  opened.mockRejectedValueOnce(new Error('nothing calls here'));
  await press('Call 988');
  expect(texts()).toContain(i18n.t('common.crisisFailed'));
  opened.mockRestore();
});

it('leaves the reminder out where there are no notifications', async () => {
  mockSupported = false;
  await render();
  expect(headings()).not.toContain(words.reminder);
  expect(mockReminders.getReminderPermission).not.toHaveBeenCalled();
});

it('changes how the app looks and keeps the choice', async () => {
  await render();
  expect(checked(words.appearance)).toEqual([words.look.device]);
  await choose(words.appearance, /^Dark$/);
  expect(checked(words.appearance)).toEqual([words.look.dark]);
  expect(mockStore.get('settings.appearance')).toBe('dark');
});

it('switches the app to Spanish, with each language in its own words', async () => {
  await render();
  expect(radios(words.language).map((r) => r.props.accessibilityLabel)).toEqual([words.deviceLanguage, 'English', 'Español']);
  await choose(words.language, /^Español$/);
  expect(i18n.language).toBe('es');
  expect(mockStore.get('settings.language')).toBe('es');
  expect(checked('Idioma')).toEqual(['Español']);
  expect(radios('Idioma').map((r) => r.props.accessibilityLabel)).toContain('English');
  expect(mockReminders.refreshReminderLanguage).toHaveBeenCalled();
});

describe('the reminder', () => {
  const named = (label: string | RegExp) => tree.root.find((n) => typeof n.props.onPress === 'function' && !!n.props.accessibilityRole && (typeof label === 'string' ? n.props.accessibilityLabel === label : label.test(n.props.accessibilityLabel)));
  const press = (label: string | RegExp) => act(async () => named(label).props.onPress());
  /** Lets a column come to rest on a row. */
  const turn = (label: string, row: number, clock = 0) => act(async () => tree.root.findAll((n) => n.type === ScrollColumn && n.props.label === label)[clock].props.onChange(row));
  const last = () => mockReminders.enableReminder.mock.calls.at(-1)![0];

  it('is off, and asks for nothing yet', async () => {
    await render();
    expect(checked(words.reminder)).toEqual([words.off]);
    expect(radios(words.reminder).map((r) => r.props.accessibilityLabel)).toEqual([words.off, words.everyDay, words.eachDay]);
    expect(mockReminders.enableReminder).not.toHaveBeenCalled();
  });

  it('shows the time read back from the system, turns off, and comes back on at that time', async () => {
    mockReminders.getReminder.mockResolvedValue({ daily: 20 * 60 + 10 });
    mockReminders.getReminderPermission.mockResolvedValue('granted');
    await render();
    expect(checked(words.reminder)).toEqual([words.everyDay]);
    expect(named(/^Time: 8:10\sPM$/)).toBeTruthy();
    await choose(words.reminder, /^Off$/);
    expect(mockReminders.disableReminder).toHaveBeenCalled();
    expect(checked(words.reminder)).toEqual([words.off]);
    await choose(words.reminder, /^Every day$/);
    expect(last()).toEqual({ daily: 20 * 60 + 10 });
  });

  it('can be set to any minute', async () => {
    await render();
    await choose(words.reminder, /^Every day$/);
    expect(last()).toEqual({ daily: 9 * 60 });
    await press(/^Time: /);
    await turn('Hour', 7);
    await turn('Minute', 25);
    await turn('Morning or afternoon', 1);
    expect(last()).toEqual({ daily: 19 * 60 + 25 });
    expect(named(/^Time: 7:25\sPM$/)).toBeTruthy();
  });

  it('has a time for each day, and days without one', async () => {
    await render();
    await choose(words.reminder, /^Day by day$/);
    expect(last()).toEqual({ days: Array(7).fill(9 * 60) });
    await press('Sunday');
    await press('Saturday');
    await press(/^Wednesday, 9:00/);
    await turn('Minute', 45);
    expect(last()).toEqual({ days: [null, 540, 540, 585, 540, 540, null] });
    await press('Wednesday');
    await press('Wednesday');
    expect(last()).toEqual({ days: [null, 540, 540, 585, 540, 540, null] });
  });

  it('shows what the phone has when a change fails', async () => {
    mockReminders.getReminder.mockResolvedValue({ daily: 9 * 60 });
    mockReminders.getReminderPermission.mockResolvedValue('granted');
    mockReminders.enableReminder.mockRejectedValueOnce(new Error('no room'));
    await render();
    await choose(words.reminder, /^Day by day$/);
    expect(texts()).toContain(words.reminderFailed);
    expect(checked(words.reminder)).toEqual([words.everyDay]);
  });

  it("stays off and offers the device's settings when notifications are refused", async () => {
    mockReminders.enableReminder.mockResolvedValue('denied');
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await render();
    await choose(words.reminder, /^Every day$/);
    expect(checked(words.reminder)).toEqual([words.off]);
    expect(texts()).toContain(words.notificationsOff);
    act(() => button(words.openSettings).props.onPress());
    expect(open).toHaveBeenCalled();
  });
});

it('opens help only when asked, on top of settings', async () => {
  await render();
  const first = en.help.asks.find.q;
  // Settings holds it, so iOS can show one over the other.
  const help = () => tree.root.findByType(SettingsSheet).findByType(HelpSheet).props.visible;
  expect(help()).toBe(false);
  expect(texts()).not.toContain(first);
  act(() => button(en.help.title).props.onPress());
  expect(help()).toBe(true);
  expect(texts()).toContain(first);
});

it('starts nothing on its own while it is closed', async () => {
  await act(async () => {
    tree = TestRenderer.create(page(false));
  });
  expect(texts()).toEqual([]);
  expect([...mockStore.keys()].some((key) => key.startsWith('help.'))).toBe(false);
});
