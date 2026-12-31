import { flushSync } from 'react-dom';
import { MELT, MELT_CSS } from './ease';

const STILL = '(prefers-reduced-motion: reduce)';
let blending = false;
export const isBlending = (): boolean => blending;

export const part = (name: 'list' | 'strip'): object | null => ({ viewTransitionName: name });

/**
 * Makes a change that redraws much of a page. The browser keeps a picture of the page as it was and fades it into the
 * page as it is, so however long the new one takes to draw, nothing stutters or jumps (its times are in
 * public/index.html). An older browser just moves each part on its own.
 *
 * `edge` says where the list begins. When the change moves it, what is on both pictures of the list goes there as one, and the
 * strip comes out from under what is over it.
 */
export function blend(change: () => void, edge?: () => number): void {
  if (blending || !document.startViewTransition || matchMedia(STILL).matches) return change();
  const before = edge?.() ?? 0;
  let by = 0;
  const passing = document.startViewTransition(() => {
    blending = true;
    try {
      flushSync(change);
      by = (edge?.() ?? 0) - before;
    } finally {
      blending = false;
    }
  });
  // Another one took its place, or the page went out of sight. The change is made all the same.
  passing.ready.then(
    () => slide(by),
    () => undefined,
  );
}

let sliding: Animation[] = [];

function slide(by: number) {
  const page = document.documentElement;
  // It would move the pictures of the next change too.
  sliding.forEach((a) => a.cancel());
  sliding = [];
  page.toggleAttribute('data-slides', Math.abs(by) >= 1);
  if (Math.abs(by) < 1) return;
  for (const name of ['list', 'strip']) {
    const move = (picture: 'old' | 'new', from: number, to: number) =>
      void sliding.push(page.animate({ transform: [`translateY(${from}px)`, `translateY(${to}px)`] }, { duration: MELT, easing: MELT_CSS, fill: 'both', pseudoElement: `::view-transition-${picture}(${name})` }));
    move('old', 0, by);
    move('new', -by, 0);
  }
}
