/**
 * Which things stand together, by their place in the list, when each page is `room` wide and holds up to `most`. The first one left opens a
 * page, and the next ones that leave it full join it, so a long name goes with short ones. One that is wider than a page has its own.
 */
export function pagesOf(widths: readonly number[], room: number, gap: number, most: number): number[][] {
  const fits = (page: readonly number[]) => page.reduce((sum, i) => sum + widths[i] + gap, -gap) <= room + 0.5;
  /** The page filled up to `most`, with the ones that come first, or null. */
  const fill = (page: number[], left: readonly number[]): number[] | null => {
    if (page.length === most) return page;
    for (const [k, i] of left.entries()) {
      const full = fits([...page, i]) ? fill([...page, i], left.slice(k + 1)) : null;
      if (full) return full;
    }
    return null;
  };
  const pages: number[][] = [];
  let left = widths.map((_, i) => i);
  while (left.length > 0) {
    const [first, ...rest] = left;
    let page = fill([first], rest);
    if (!page) {
      page = [first];
      for (const i of rest) if (page.length < most && fits([...page, i])) page.push(i);
    }
    pages.push(page);
    left = left.filter((i) => !page.includes(i));
  }
  return pages;
}

/** The page something is on, or the first. */
export const pageWith = (pages: readonly (readonly number[])[], i: number): number => Math.max(0, pages.findIndex((page) => page.includes(i)));
