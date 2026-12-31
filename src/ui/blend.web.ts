import { flushSync } from 'react-dom';

const STILL = '(prefers-reduced-motion: reduce)';
let blending = false;
export const isBlending = (): boolean => blending;

export const part = (name: 'list' | 'strip'): object | null => ({ viewTransitionName: name });

/**
 * Makes a change that redraws much of a page. The browser keeps a picture of the page as it was and fades it into the
 * page as it is, so however long the new one takes to draw, nothing stutters or jumps (its times are in
 * public/index.html). An older browser just moves each part on its own.
 */
export function blend(change: () => void): void {
  if (blending || !document.startViewTransition || matchMedia(STILL).matches) return change();
  const passing = document.startViewTransition(() => {
    blending = true;
    try {
      flushSync(change);
    } finally {
      blending = false;
    }
  });
  // Another one took its place, or the page went out of sight. The change is made all the same.
  passing.ready.catch(() => undefined);
}
