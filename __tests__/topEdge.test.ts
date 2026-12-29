import { closeTop, topEdge } from '../src/components/ui/topEdge';

const pro15 = {
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)',
  standalone: true, screenHeight: 852, windowWidth: 393, windowHeight: 852,
};

test('keeps clear of the Dynamic Island when the phone reports nothing', () => {
  expect(topEdge(0, pro15)).toBeGreaterThanOrEqual(59);
  expect(topEdge(0, { ...pro15, screenHeight: 912, windowHeight: 912 })).toBe(68);
  expect(topEdge(0, { ...pro15, screenHeight: 667, windowHeight: 667 })).toBe(20);
});

test('believes the phone when it reports an edge', () => {
  expect(topEdge(59, pro15)).toBe(59);
});

test('adds nothing where the page already starts below the status bar', () => {
  expect(topEdge(0, { ...pro15, windowHeight: 793 })).toBe(0);
  expect(topEdge(0, { ...pro15, standalone: false })).toBe(0);
  expect(topEdge(0, { ...pro15, windowWidth: 852, windowHeight: 393 })).toBe(0);
  expect(topEdge(0, { ...pro15, userAgent: 'Mozilla/5.0 (Linux; Android 16)' })).toBe(0);
});

test('sits close under the camera without touching it, and leaves other phones alone', () => {
  // The island ends 11 points above what iOS reports.
  for (const top of [59, 62, 68]) expect(closeTop(top) - (top - 11)).toBe(3);
  expect(closeTop(20)).toBe(20);
  expect(closeTop(0)).toBe(0);
});
