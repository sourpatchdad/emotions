import { pageWith, pagesOf } from '../src/features/patterns/pages';

it('puts three on a page, and a long one with shorter ones from further on', () => {
  expect(pagesOf([60, 60, 60, 60, 60], 200, 4, 3)).toEqual([[0, 1, 2], [3, 4]]);
  expect(pagesOf([100, 90, 100, 40, 50, 60], 200, 4, 3)).toEqual([[0, 3, 4], [1, 2], [5]]);
});

it('never puts more on a page than fits', () => {
  expect(pagesOf([98, 98], 200, 4, 3)).toEqual([[0, 1]]);
  expect(pagesOf([99, 98], 200, 4, 3)).toEqual([[0], [1]]);
});

it('gives one that is wider than the page a page of its own', () => {
  expect(pagesOf([250, 60, 60], 200, 4, 3)).toEqual([[0], [1, 2]]);
  expect(pagesOf([], 200, 4, 3)).toEqual([]);
});

it('knows which page something is on', () => {
  expect(pageWith([[0, 1], [2]], 2)).toBe(1);
  expect(pageWith([[0, 1], [2]], -1)).toBe(0);
});
