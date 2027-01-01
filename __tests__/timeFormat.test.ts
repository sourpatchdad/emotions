import { timeFormat } from '../src/i18n/locale';
import { clockOf } from '../src/ui/entry/TimeColumns';

let mockSwitch: boolean | null = null;
jest.mock('expo-localization', () => ({ ...jest.requireActual('expo-localization'), getCalendars: () => [{ uses24hourClock: mockSwitch }] }));

const at = (locale: string, hour: number) => timeFormat(locale).format(new Date(2026, 0, 5, hour, 5)).replace(/\s/g, ' ');

it('follows the 24-hour switch of the phone over what the region does', () => {
  mockSwitch = true;
  expect(at('en-US', 21)).toBe('21:05');
  expect(at('en-US', 0)).toBe('00:05');
  expect(clockOf('es-US').halves).toBeNull();
  mockSwitch = false;
  expect(at('es-ES', 21)).toMatch(/^9:05 p/);
  expect(at('en-US', 0)).toBe('12:05 AM');
  expect(clockOf('es-ES').halves).toHaveLength(2);
});

it('leaves it to the region where the phone does not say', () => {
  mockSwitch = null;
  expect(at('en-US', 21)).toBe('9:05 PM');
  expect(at('es-ES', 21)).toBe('21:05');
});
