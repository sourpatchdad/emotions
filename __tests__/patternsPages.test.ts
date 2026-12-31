import { pageWith, pagesOf } from '../src/features/patterns/pages';

it('puts as many on a page as fit, and never cuts one', () => {
  expect(pagesOf([100, 90, 100, 50, 60, 40], 200, 4)).toEqual([[0, 1], [2, 3], [4, 5]]);
  expect(pagesOf([98, 98], 200, 4)).toEqual([[0, 1]]);
  expect(pagesOf([99, 98], 200, 4)).toEqual([[0], [1]]);
});

it('gives one that is wider than the page a page of its own', () => {
  expect(pagesOf([250, 60, 60], 200, 4)).toEqual([[0], [1, 2]]);
  expect(pagesOf([], 200, 4)).toEqual([]);
  expect(pagesOf([90, 90, 90], Infinity, 4)).toEqual([[0, 1, 2]]);
});

it('knows which page something is on', () => {
  expect(pageWith([[0, 1], [2]], 2)).toBe(1);
  expect(pageWith([[0, 1], [2]], -1)).toBe(0);
});
