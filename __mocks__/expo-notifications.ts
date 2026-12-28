// Jest stand-in for the native notifications module. Screens that only render
// the settings block need nothing scheduled; reminders.test.ts mocks it in full.
export const setNotificationHandler = jest.fn();
export const getPermissionsAsync = jest.fn(async () => ({ status: 'undetermined', granted: false, canAskAgain: true }));
export const requestPermissionsAsync = jest.fn(async () => ({ status: 'denied', granted: false, canAskAgain: false }));
export const setNotificationChannelAsync = jest.fn(async () => null);
export const scheduleNotificationAsync = jest.fn(async () => 'daily-reminder');
export const cancelScheduledNotificationAsync = jest.fn(async () => undefined);
export const getAllScheduledNotificationsAsync = jest.fn(async () => []);
export const IosAuthorizationStatus = { PROVISIONAL: 3 };
export const AndroidImportance = { DEFAULT: 3 };
export const SchedulableTriggerInputTypes = { DAILY: 'daily' };
