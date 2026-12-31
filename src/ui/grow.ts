import { EASE_CSS, GLIDE } from './ease';

/** Takes an element from one height to another in a browser. Without a height to go to at the end, it is free again. */
export function grow(el: HTMLElement, from: number, to: number, fade?: 'in' | 'out'): Animation {
  el.style.overflow = 'hidden';
  const seen = fade ? getComputedStyle(el).opacity : undefined;
  const move = el.animate(
    [
      { height: `${from}px`, ...(fade && { opacity: fade === 'in' && from === 0 ? 0 : seen }) },
      { height: `${to}px`, ...(fade && { opacity: fade === 'in' ? 1 : 0 }) },
    ],
    { duration: GLIDE, easing: EASE_CSS, fill: 'both' },
  );
  return move;
}
