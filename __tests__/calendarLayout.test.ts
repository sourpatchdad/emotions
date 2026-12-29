import { calendarLayout } from '../src/components/history/calendarLayout';

// Window width and height, side insets, and the platform's touch minimum.
const WINDOWS: [string, number, number, number, number][] = [
  ['iPhone SE, first size', 320, 568, 0, 44],
  ['iPhone SE', 375, 667, 0, 44],
  ['iPhone', 390, 844, 0, 44],
  ['iPhone Pro Max', 430, 932, 0, 44],
  ['small Android', 360, 640, 0, 48],
  ['tall Android', 412, 915, 0, 48],
  ['folded phone', 344, 882, 0, 48],
  ['tablet', 820, 1180, 0, 48],
  ['phone on its side', 844, 390, 94, 44],
];

it.each(WINDOWS)('gives every day a full touch target on a %s', (_name, w, h, insets, min) => {
  const { bleed, cell, tile } = calendarLayout(w, h, insets, min);
  expect(cell).toBeGreaterThanOrEqual(min);
  expect(tile).toBeGreaterThanOrEqual(min);
  // The grid never runs off the page.
  expect(cell * 7).toBeLessThanOrEqual(w - insets + 0.001);
  expect(bleed).toBeLessThanOrEqual(16);
});

it('keeps the grid on the text column once the phone is wide enough', () => {
  expect(calendarLayout(390, 844, 0, 44).bleed).toBe(0);
  expect(calendarLayout(390, 844, 0, 48).bleed).toBe(0);
});

it('makes every day a square', () => {
  for (const [, w, h, insets, min] of WINDOWS.filter(([, , height]) => height >= 480)) {
    const { cell, tile } = calendarLayout(w, h, insets, min);
    expect(tile).toBe(cell);
  }
});

it('keeps rows short when the phone is on its side', () => {
  expect(calendarLayout(844, 390, 94, 44).tile).toBe(44);
});
