/** Which things stand together, by their place in the list, when each page is `room` wide. Nothing is cut in two, and one that is wider has a page of its own. */
export function pagesOf(widths: readonly number[], room: number, gap: number): number[][] {
  const pages: number[][] = [];
  let left = 0;
  widths.forEach((width, i) => {
    if (i > 0 && width + gap <= left + 0.5) {
      pages[pages.length - 1].push(i);
      left -= width + gap;
    } else {
      pages.push([i]);
      left = room - width;
    }
  });
  return pages;
}

/** The page something is on, or the first. */
export const pageWith = (pages: readonly (readonly number[])[], i: number): number => Math.max(0, pages.findIndex((page) => page.includes(i)));
