import { useEffect, useRef } from 'react';
import { useReduceMotion } from './useReduceMotion';

/** Scrolls a page to its top when its tab is tapped while it is already open. `taps` counts those taps. */
export function useToTop(taps: number, scroll: (animated: boolean) => void): void {
  const still = useReduceMotion();
  const last = useRef(taps);
  useEffect(() => {
    if (last.current === taps) return;
    last.current = taps;
    scroll(!still);
  });
}
