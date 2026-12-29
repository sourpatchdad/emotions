import { topEdge } from '../src/components/ui/topEdge';

const pro15 = {
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)',
  standalone: true, screenWidth: 393, screenHeight: 852, windowWidth: 393, windowHeight: 852,
};

test('keeps clear of the Dynamic Island when the phone reports nothing', () => {
  expect(topEdge(0, pro15)).toBeGreaterThanOrEqual(59);
  expect(topEdge(0, { ...pro15, screenHeight: 912, windowHeight: 912 })).toBe(68);
  expect(topEdge(0, { ...pro15, screenWidth: 375, screenHeight: 667, windowHeight: 667 })).toBe(20);
  // Display Zoom makes the same phone count fewer points.
  expect(topEdge(0, { ...pro15, screenWidth: 320, screenHeight: 693, windowWidth: 320, windowHeight: 693 })).toBe(62);
});

test('adds nothing where the page already starts below the status bar', () => {
  expect(topEdge(0, { ...pro15, windowHeight: 793 })).toBe(0);
});

test('does not trust an edge smaller than the notch', () => {
  expect(topEdge(20, pro15)).toBe(62);
});

test('believes the phone when it reports an edge', () => {
  expect(topEdge(59, pro15)).toBe(59);
});

test('adds nothing in a browser, on its side or on another phone', () => {
  expect(topEdge(0, { ...pro15, standalone: false })).toBe(0);
  expect(topEdge(0, { ...pro15, windowWidth: 852, windowHeight: 393 })).toBe(0);
  expect(topEdge(0, { ...pro15, userAgent: 'Mozilla/5.0 (Linux; Android 16)' })).toBe(0);
});
