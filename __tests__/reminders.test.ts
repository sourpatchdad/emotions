// Daily reminder scheduling against a mocked expo-notifications.

const mockScheduled: { identifier: string; content: any; trigger: any }[] = [];
let mockPermission = { granted: false, canAskAgain: true, status: 'undetermined' };
let mockRequestResult = { granted: true, canAskAgain: true, status: 'granted' };

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => mockPermission),
  requestPermissionsAsync: jest.fn(async () => {
    mockPermission = mockRequestResult;
    return mockRequestResult;
  }),
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async (req: any) => {
    mockScheduled.push({ identifier: req.identifier, content: req.content, trigger: req.trigger });
    return req.identifier;
  }),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    for (let i = mockScheduled.length - 1; i >= 0; i--) if (mockScheduled[i].identifier === id) mockScheduled.splice(i, 1);
  }),
  getAllScheduledNotificationsAsync: jest.fn(async () => mockScheduled.slice()),
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly' },
}));

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: () => null, setItemSync: () => undefined },
}));

import * as Notifications from 'expo-notifications';
import i18n from '../src/i18n';
import {
  REMINDER_ID,
  dayReminderId,
  disableReminder,
  enableReminder,
  getReminder,
  getReminderPermission,
  refreshReminderLanguage,
} from '../src/settings/reminders';

const N = Notifications as jest.Mocked<typeof Notifications>;

beforeEach(async () => {
  mockScheduled.length = 0;
  mockPermission = { granted: false, canAskAgain: true, status: 'undetermined' };
  mockRequestResult = { granted: true, canAskAgain: true, status: 'granted' };
  jest.clearAllMocks();
  await i18n.changeLanguage('en');
});

describe('daily reminder', () => {
  it('sets a foreground handler when the module loads', () => {
    jest.isolateModules(() => {
      require('../src/settings/reminders');
    });
    expect(N.setNotificationHandler).toHaveBeenCalledTimes(1);
  });

  it('asks for permission, then schedules one daily notification', async () => {
    await expect(enableReminder({ daily: 20 * 60 })).resolves.toBe('scheduled');
    expect(N.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(mockScheduled).toHaveLength(1);
    const [req] = mockScheduled;
    expect(req.identifier).toBe(REMINDER_ID);
    expect(req.trigger).toEqual(expect.objectContaining({ type: 'daily', hour: 20, minute: 0 }));
    expect(req.content.body).toBe('Take a moment to notice how you feel.');
  });

  it('replaces the previous time instead of adding a second reminder', async () => {
    await enableReminder({ daily: 9 * 60 });
    await enableReminder({ daily: 14 * 60 });
    expect(mockScheduled).toHaveLength(1);
    expect(mockScheduled[0].trigger.hour).toBe(14);
    expect(N.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it('reads the current time back from the schedule', async () => {
    await expect(getReminder()).resolves.toBeNull();
    await enableReminder({ daily: 9 * 60 });
    await expect(getReminder()).resolves.toEqual({ daily: 9 * 60 });
  });

  it('reads back an iOS calendar trigger', async () => {
    mockScheduled.push({
      identifier: REMINDER_ID,
      content: { data: {} },
      trigger: { type: 'calendar', repeats: true, dateComponents: { hour: 14, minute: 0 } },
    });
    await expect(getReminder()).resolves.toEqual({ daily: 14 * 60 });
  });

  const WEEK = { days: [null, 7 * 60 + 15, 7 * 60 + 15, 12 * 60, null, 21 * 60 + 5, 0] };

  it('has one notification for each day with its own time, and none on the others', async () => {
    await enableReminder({ daily: 9 * 60 });
    await enableReminder(WEEK);
    expect(mockScheduled.map(({ trigger: { type, weekday, hour, minute } }) => [type, weekday, hour, minute])).toEqual([
      ['weekly', 2, 7, 15],
      ['weekly', 3, 7, 15],
      ['weekly', 4, 12, 0],
      ['weekly', 6, 21, 5],
      ['weekly', 7, 0, 0],
    ]);
    await expect(getReminder()).resolves.toEqual(WEEK);
    await enableReminder({ daily: 8 * 60 + 30 });
    expect(mockScheduled.map((x) => x.identifier)).toEqual([REMINDER_ID]);
  });

  it('reads the days back from an iPhone, which calls each a calendar trigger', async () => {
    mockScheduled.push({ identifier: dayReminderId(3), content: {}, trigger: { type: 'calendar', repeats: true, dateComponents: { weekday: 4, hour: 18, minute: 45 } } });
    await expect(getReminder()).resolves.toEqual({ days: [null, null, null, 18 * 60 + 45, null, null, null] });
  });

  it('cancels every day, and rewrites every day in another language', async () => {
    await enableReminder(WEEK);
    await i18n.changeLanguage('es');
    await refreshReminderLanguage();
    await expect(getReminder()).resolves.toEqual(WEEK);
    expect(new Set(mockScheduled.map((x) => x.content.body))).toEqual(new Set(['Tómate un momento para notar cómo te sientes.']));
    await disableReminder();
    expect(mockScheduled).toEqual([]);
  });

  it('cancels the reminder', async () => {
    await enableReminder({ daily: 9 * 60 });
    await disableReminder();
    expect(mockScheduled).toHaveLength(0);
    await expect(getReminder()).resolves.toBeNull();
  });

  it('stays off when permission is refused', async () => {
    mockRequestResult = { granted: false, canAskAgain: false, status: 'denied' };
    await expect(enableReminder({ daily: 9 * 60 })).resolves.toBe('denied');
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(mockScheduled).toHaveLength(0);
    await expect(getReminderPermission()).resolves.toBe('denied');
  });

  it('does not ask again once the system has said no', async () => {
    mockPermission = { granted: false, canAskAgain: false, status: 'denied' };
    await expect(enableReminder({ daily: 9 * 60 })).resolves.toBe('denied');
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('writes the text in the app language and rewrites it when the language changes', async () => {
    await i18n.changeLanguage('es');
    await enableReminder({ daily: 9 * 60 });
    expect(mockScheduled[0].content.body).toBe('Tómate un momento para notar cómo te sientes.');
    await i18n.changeLanguage('en');
    await refreshReminderLanguage();
    expect(mockScheduled).toHaveLength(1);
    expect(mockScheduled[0].content.body).toBe('Take a moment to notice how you feel.');
    expect(mockScheduled[0].trigger.hour).toBe(9);
  });

  it('never puts anything but the generic line in the notification', async () => {
    await enableReminder({ daily: 20 * 60 });
    const { content } = mockScheduled[0];
    expect(Object.keys(content).sort()).toEqual(['body', 'sound']);
  });
});
