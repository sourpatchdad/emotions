import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import i18n from '../i18n';

// One local notification a day, scheduled on the phone. Nothing leaves the
// device and the text never carries entry content. The schedule itself is the
// only record: the current time is read back from the scheduled request.

export type ReminderTime = 'morning' | 'afternoon' | 'evening';

export const REMINDER_TIMES: Record<ReminderTime, { hour: number; minute: number }> = {
  morning: { hour: 9, minute: 0 },
  afternoon: { hour: 14, minute: 0 },
  evening: { hour: 20, minute: 0 },
};

export const REMINDER_ORDER: readonly ReminderTime[] = ['morning', 'afternoon', 'evening'];

export const REMINDER_ID = 'daily-reminder';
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

function scheduledTime(trigger: unknown): { hour: number; minute: number } | null {
  const t = trigger as
    | { type?: string; hour?: number; minute?: number; dateComponents?: { hour?: number; minute?: number } }
    | null;
  if (!t) return null;
  if (t.type === 'daily' && typeof t.hour === 'number') return { hour: t.hour, minute: t.minute ?? 0 };
  if (t.type === 'calendar' && typeof t.dateComponents?.hour === 'number') {
    return { hour: t.dateComponents.hour, minute: t.dateComponents.minute ?? 0 };
  }
  return null;
}

/** The time the daily reminder is scheduled for, or null when it is off. */
export async function getReminder(): Promise<ReminderTime | null> {
  if (!remindersSupported) return null;
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  const request = requests.find((r) => r.identifier === REMINDER_ID);
  if (!request) return null;
  const at = scheduledTime(request.trigger);
  if (at) {
    const match = REMINDER_ORDER.find((k) => REMINDER_TIMES[k].hour === at.hour && REMINDER_TIMES[k].minute === at.minute);
    if (match) return match;
  }
  const saved = request.content.data?.time;
  return typeof saved === 'string' && (REMINDER_ORDER as readonly string[]).includes(saved)
    ? (saved as ReminderTime)
    : null;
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

async function schedule(time: ReminderTime): Promise<void> {
  await ensureChannel();
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
  const { hour, minute } = REMINDER_TIMES[time];
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { body: i18n.t('reminders.body'), sound: false, data: { time } },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: REMINDER_CHANNEL_ID,
    },
  });
}

/**
 * Turns the daily reminder on at a preset time, asking for permission first
 * when the system still allows it. A refusal leaves the reminder off.
 */
export function enableReminder(time: ReminderTime): Promise<EnableResult> {
  return serial(async () => {
    let status = await Notifications.getPermissionsAsync();
    if (!isGranted(status) && status.canAskAgain) {
      status = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: false, allowSound: false },
      });
    }
    if (!isGranted(status)) {
      await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
      return 'denied';
    }
    await schedule(time);
    return 'scheduled';
  });
}

export function disableReminder(): Promise<void> {
  return serial(() => Notifications.cancelScheduledNotificationAsync(REMINDER_ID));
}

/**
 * Reschedules an existing reminder so its text and channel name follow the
 * current app language. Does nothing when the reminder is off.
 */
export function refreshReminderLanguage(): Promise<void> {
  if (!remindersSupported) return Promise.resolve();
  return serial(async () => {
    const time = await getReminder();
    if (!time) return;
    if (!isGranted(await Notifications.getPermissionsAsync())) return;
    await schedule(time);
  });
}
