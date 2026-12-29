import { reachOf, webState } from '../src/components/ui/tapWeb';
import { HIT, bubble } from '../src/theme';

test('a bubble answers a tap past its edges in a browser', () => {
  const { small, button } = bubble.slop;
  expect(reachOf(small)).toEqual({ top: -8, bottom: -8, left: -3, right: -3 });
  expect(reachOf(4)).toEqual({ top: -4, bottom: -4, left: -4, right: -4 });
  expect(reachOf(undefined)).toBeNull();
  expect(bubble.small.minHeight + small.top + small.bottom).toBe(HIT);
  expect(bubble.button.minHeight + button.top + button.bottom).toBe(HIT);
  // In rows that wrap, the lower bubble's target takes part of the gap. 44 points stay for the one above.
  expect(small.top + bubble.small.minHeight + bubble.rowGap - small.top).toBeGreaterThanOrEqual(44);
  expect(small.left + small.right).toBeLessThanOrEqual(bubble.gap);
});

test('a browser hears what is chosen', () => {
  expect(webState('tab', { selected: true })).toEqual({ 'aria-selected': true });
  expect(webState('button', { selected: false, disabled: true })).toEqual({ 'aria-pressed': false });
  expect(webState('radio', { checked: true })).toEqual({ 'aria-checked': true });
  expect(webState('button', { expanded: true })).toEqual({ 'aria-expanded': true });
  expect(webState('button', undefined)).toEqual({});
});
