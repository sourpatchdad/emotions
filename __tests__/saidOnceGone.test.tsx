import React from 'react';
import { AccessibilityInfo } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { useSaidOnceGone } from '../src/ui/News';

let news: ReturnType<typeof useSaidOnceGone>;
function Screen() {
  news = useSaidOnceGone();
  return null;
}

// The phone in these tests is an iPhone.
it('says it was saved once the page has gone and VoiceOver is back on the one under it, and only once', () => {
  jest.useFakeTimers();
  const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  said.mockClear();
  act(() => void TestRenderer.create(<Screen />));
  news.say('Saved on this device.', true);
  jest.advanceTimersByTime(300);
  news.gone();
  expect(said).not.toHaveBeenCalled();
  jest.advanceTimersByTime(3000);
  expect(said.mock.calls).toEqual([['Saved on this device.']]);
  news.say('Check-in deleted.', false);
  expect(said).toHaveBeenLastCalledWith('Check-in deleted.');
  // iOS never said that the page was gone.
  news.say('Saved on this device.', true);
  jest.advanceTimersByTime(3000);
  expect(said).toHaveBeenCalledTimes(3);
  said.mockRestore();
  jest.useRealTimers();
});
