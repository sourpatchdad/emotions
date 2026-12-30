import { createElement } from 'react';

/** Safari samples a strip only when it is taller than 10 points. */
const HEIGHT = 12;

/**
 * Keeps the title sharp in the home screen app. From iOS 26 on, Safari blurs and fades the top of a
 * page under the clock, unless something solid is fixed to its top edge; then it paints the clock's
 * strip in that color. This is that something. Its background is cut to text it does not have, so
 * it covers nothing on the page.
 */
export function TopStrip({ color }: { color: string }) {
  return createElement('div', {
    'aria-hidden': true,
    'data-top-strip': true,
    style: {
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      height: HEIGHT,
      zIndex: 1,
      pointerEvents: 'none',
      backgroundColor: color,
      WebkitBackgroundClip: 'text',
      backgroundClip: 'text',
    },
  });
}
