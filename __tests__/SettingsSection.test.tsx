import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Linking, Text } from 'react-native';

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockStore.get(key) ?? null,
    setItemSync: (key: string, value: string) => {
      mockStore.set(key, value);
    },
  },
}));

const mockReminders = {
  getReminder: jest.fn(async (): Promise<string | null> => null),
  getReminderPermission: jest.fn(async (): Promise<string> => 'undetermined'),
  enableReminder: jest.fn(async (_time: string): Promise<string> => 'scheduled'),
  disableReminder: jest.fn(async () => undefined),
  refreshReminderLanguage: jest.fn(async () => undefined),
};
jest.mock('../src/settings/reminders', () => ({
  ...jest.requireActual('../src/settings/reminders'),
  remindersSupported: true,
  getReminder: () => mockReminders.getReminder(),
  getReminderPermission: () => mockReminders.getReminderPermission(),
  enableReminder: (t: string) => mockReminders.enableReminder(t),
  disableReminder: () => mockReminders.disableReminder(),
  refreshReminderLanguage: () => mockReminders.refreshReminderLanguage(),
}));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));

import i18n from '../src/i18n';
import { SettingsSection } from '../src/components/settings/SettingsSection';

let tree: TestRenderer.ReactTestRenderer;

function radios(groupLabel: string) {
  const group = tree.root.find((n) => n.props.accessibilityRole === 'radiogroup' && n.props.accessibilityLabel === groupLabel);
  return group.findAll((n) => n.props.accessibilityRole === 'radio' && typeof n.props.onPress === 'function', { deep: false });
}

function checked(groupLabel: string) {
  return radios(groupLabel)
    .filter((r) => r.props.accessibilityState.checked)
    .map((r) => r.props.accessibilityLabel);
}

function texts() {
  return tree.root.findAllByType(Text).map((t) => t.props.children);
}

async function render() {
  await act(async () => {
    tree = TestRenderer.create(<SettingsSection />);
  });
}

beforeEach(async () => {
  mockStore.clear();
  jest.clearAllMocks();
  mockReminders.getReminder.mockResolvedValue(null);
  mockReminders.getReminderPermission.mockResolvedValue('undetermined');
  mockReminders.enableReminder.mockResolvedValue('scheduled');
  await i18n.changeLanguage('en');
});
afterEach(() => act(() => tree?.unmount()));

it('shows the reminder off and the phone language chosen by default', async () => {
  await render();
  expect(checked('Daily reminder')).toEqual(['Off']);
  expect(checked('Language')).toEqual(['Phone setting']);
  expect(radios('Daily reminder')).toHaveLength(4);
});

it('shows the scheduled time read back from the system', async () => {
  mockReminders.getReminder.mockResolvedValue('evening');
  mockReminders.getReminderPermission.mockResolvedValue('granted');
  await render();
  expect(checked('Daily reminder')[0]).toMatch(/^Evening, /);
});

it('turns the reminder on at a chosen time', async () => {
  await render();
  const morning = radios('Daily reminder').find((r) => /^Morning/.test(r.props.accessibilityLabel))!;
  await act(async () => morning.props.onPress());
  expect(mockReminders.enableReminder).toHaveBeenCalledWith('morning');
  expect(checked('Daily reminder')[0]).toMatch(/^Morning, /);
});

it('keeps the reminder off and offers settings when notifications are refused', async () => {
  mockReminders.enableReminder.mockResolvedValue('denied');
  const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  await render();
  const evening = radios('Daily reminder').find((r) => /^Evening/.test(r.props.accessibilityLabel))!;
  await act(async () => evening.props.onPress());
  expect(checked('Daily reminder')).toEqual(['Off']);
  expect(texts()).toContain('Notifications are off for this app.');
  const button = tree.root.find((n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === 'Open settings');
  act(() => button.props.onPress());
  expect(open).toHaveBeenCalled();
});

it('switches the app to Spanish and saves the choice', async () => {
  await render();
  const spanish = radios('Language').find((r) => r.props.accessibilityLabel === 'Español')!;
  await act(async () => spanish.props.onPress());
  expect(i18n.language).toBe('es');
  expect(mockStore.get('settings.language')).toBe('es');
  expect(checked('Idioma')).toEqual(['Español']);
  expect(mockReminders.refreshReminderLanguage).toHaveBeenCalled();
  await act(async () => {
    await i18n.changeLanguage('en');
  });
});
