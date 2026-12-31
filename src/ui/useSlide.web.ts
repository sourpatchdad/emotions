import { useCallback, useState } from 'react';
import { MELT, MELT_CSS } from './ease';
import type { Slide } from './useSlide';

/** Glides sideways into place. The browser draws every frame of it by itself. */
export function useSlide(still: boolean): Slide {
  const [parts] = useState(() => new Set<HTMLElement>());
  const [by] = useState<Slide['by']>(() => ({
    ref: (el) => {
      if (!el) return;
      parts.add(el as HTMLElement);
      return () => void parts.delete(el as HTMLElement);
    },
  }));
  const slide = useCallback(
    (from: number) => {
      if (still) return;
      const first = parts.values().next().value;
      const now = first ? new DOMMatrixReadOnly(getComputedStyle(first).transform).m41 : 0;
      for (const el of parts) {
        const before = el.getAnimations();
        el.animate({ transform: [`translateX(${from + now}px)`, 'none'] }, { duration: MELT, easing: MELT_CSS });
        before.forEach((a) => a.cancel());
      }
    },
    [still, parts],
  );
  return { by, slide };
}
