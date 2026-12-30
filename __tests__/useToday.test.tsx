import React from 'react';
import { AppState } from 'react-native';
import { act } from 'react-test-renderer';
import CheckInScreen from '../src/features/checkin/CheckInScreen';
import i18n from '../src/i18n';
import { show } from './helpers/screen';

jest.mock('../src/features/wheel/EmotionWheel', () => ({ __esModule: true, default: () => null }));
jest.mock('../src/features/sharing/ShareSheet', () => ({ ShareSheet: () => null }));

let page: Awaited<ReturnType<typeof show>>;
let comeBack: () => void;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  jest.useFakeTimers({ now: new Date(2026, 9, 22, 9, 40) });
  const heard: ((state: string) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, hear: (state: string) => void) => {
    heard.push(hear);
    return { remove: jest.fn() };
  }) as never);
  comeBack = () => heard.forEach((hear) => hear('active'));
  page = await show(<CheckInScreen />);
});
afterEach(async () => {
  await page.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const part = (name: string) => page.root.findAll((n) => n.props.accessibilityLabel === name && 'disabled' in n.props)[0].props;

it('knows it is evening when the app comes back after a morning', async () => {
  expect(page.texts()).toContain('Thursday morning');
  expect(part('Evening').disabled).toBe(true);
  jest.setSystemTime(new Date(2026, 9, 22, 18, 5));
  await act(async () => comeBack());
  expect(page.texts()).toContain('Thursday evening');
  expect(part('Evening').disabled).toBe(false);
});

it('moves on by itself while the screen stays open', async () => {
  await act(async () => void jest.advanceTimersByTime(3 * 60 * 60 * 1000));
  expect(page.texts()).toContain('Thursday afternoon');
  expect(part('Afternoon').disabled).toBe(false);
  expect(part('Evening').disabled).toBe(true);
});
