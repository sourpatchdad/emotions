import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import i18n from '../i18n';

// At most one local notification a day, scheduled on the phone. Nothing leaves the
// device and the text never carries entry content. The schedule itself is the
// only record: the times are read back from the scheduled requests.

/** Times as minutes after midnight, from Sunday to Saturday. Null is a day without one. */
export type DayTimes = readonly (number | null)[];
/** The same time every day, or a time for each day of the week. */
export type Reminder = { daily: number } | { days: DayTimes };

/** Where the clock starts before a time was ever picked. */
export const FIRST_TIME = 9 * 60;

export const REMINDER_ID = 'daily-reminder';
/** One request for each day of the week that has its own time. */
export const dayReminderId = (day: number) => `${REMINDER_ID}-${day}`;
const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;
const ALL_IDS = [REMINDER_ID, ...DAYS.map(dayReminderId)];
export const REMINDER_CHANNEL_ID = 'daily-reminder';

/** Local notifications exist on iOS and Android only. */
export const remindersSupported = Platform.OS === 'ios' || Platform.OS === 'android';

export type ReminderPermission = 'granted' | 'undetermined' | 'denied';
export type EnableResult = 'scheduled' | 'denied';

if (remindersSupported) {
  // A reminder that arrives while the app is open goes to the notification
  // list without a banner: the person is already here.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

// Serialize every change so quick taps cannot interleave a cancel and a schedule.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

function isGranted(status: Notifications.NotificationPermissionsStatus): boolean {
  return status.granted || status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

function toPermission(status: Notifications.NotificationPermissionsStatus): ReminderPermission {
  if (isGranted(status)) return 'granted';
  return status.canAskAgain ? 'undetermined' : 'denied';
}

export async function getReminderPermission(): Promise<ReminderPermission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

/** Minutes after midnight, as the system wrote them down. An iPhone calls both kinds a calendar trigger. */
function scheduledTime(trigger: unknown): number | null {
  const t = trigger as { hour?: number; minute?: number; dateComponents?: { hour?: number; minute?: number } } | null;
  const at = t?.dateComponents ?? t;
  return typeof at?.hour === 'number' ? at.hour * 60 + (at.minute ?? 0) : null;
}

/** When the reminder comes, or null when it is off. */
export async function getReminder(): Promise<Reminder | null> {
  if (!remindersSupported) return null;
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  const timeOf = (id: string) => scheduledTime(requests.find((r) => r.identifier === id)?.trigger);
  const daily = timeOf(REMINDER_ID);
  if (daily !== null) return { daily };
  const days = DAYS.map((day) => timeOf(dayReminderId(day)));
  return days.some((at) => at !== null) ? { days } : null;
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  // Android lets an app rename an existing channel, so this also follows the
  // app language.
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: i18n.t('reminders.channelName'),
    description: i18n.t('reminders.channelDescription'),
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: null,
    showBadge: false,
  });
}

async function cancelAll(): Promise<void> {
  for (const id of ALL_IDS) await Notifications.cancelScheduledNotificationAsync(id);
}

async function schedule(reminder: Reminder): Promise<void> {
  await ensureChannel();
  await cancelAll();
  const add = (identifier: string, at: number, day?: number) => {
    const time = { hour: Math.floor(at / 60), minute: at % 60, channelId: REMINDER_CHANNEL_ID };
    return Notifications.scheduleNotificationAsync({
      identifier,
      content: { body: i18n.t('reminders.body'), sound: false },
      trigger:
        day === undefined
          ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...time }
          : // The system counts the days of the week from 1, and Sunday is the first.
            { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: day + 1, ...time },
    });
  };
  if ('daily' in reminder) return void (await add(REMINDER_ID, reminder.daily));
  for (const day of DAYS) {
    const at = reminder.days[day];
    if (at !== null) await add(dayReminderId(day), at, day);
  }
}

/**
 * Turns the reminder on at these times, in the place of any there were, asking for permission first
 * when the system still allows it. A refusal leaves the reminder off.
 */
export function enableReminder(reminder: Reminder): Promise<EnableResult> {
  return serial(async () => {
    let status = await Notifications.getPermissionsAsync();
    if (!isGranted(status) && status.canAskAgain) {
      status = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: false, allowSound: false },
      });
    }
    if (!isGranted(status)) {
      await cancelAll();
      return 'denied';
    }
    await schedule(reminder);
    return 'scheduled';
  });
}

export function disableReminder(): Promise<void> {
  return serial(cancelAll);
}

/**
 * Reschedules an existing reminder so its text and channel name follow the
 * current app language. Does nothing when the reminder is off.
 */
export function refreshReminderLanguage(): Promise<void> {
  if (!remindersSupported) return Promise.resolve();
  return serial(async () => {
    const reminder = await getReminder();
    if (!reminder) return;
    if (!isGranted(await Notifications.getPermissionsAsync())) return;
    await schedule(reminder);
  });
}
