import { useCallback, useState } from 'react';
import { Animated, type ViewProps } from 'react-native';
import { MELT, MELT_EASE } from './ease';

export type Slide = {
  /** For everything that moves along. */
  by: Pick<ViewProps, 'style'> & { ref?: (el: unknown) => (() => void) | void };
  /** Moves it in from this far to the side, and from where it is when it is on its way already. */
  slide: (from: number) => void;
};

/** Glides sideways into place. useSlide.web.ts does the same in a browser, where the browser itself has to draw the frames. */
export function useSlide(still: boolean): Slide {
  const [state] = useState(() => {
    const at = new Animated.Value(0);
    // `useNativeDriver` moves it apart from the app's code, which hears of it only here.
    const now = { x: 0 };
    at.addListener(({ value }) => void (now.x = value));
    return { at, now };
  });
  const slide = useCallback(
    (from: number) => {
      if (still) return;
      state.at.setValue(from + state.now.x);
      Animated.timing(state.at, { toValue: 0, duration: MELT, easing: MELT_EASE, useNativeDriver: true }).start();
    },
    [still, state],
  );
  return { by: { style: { transform: [{ translateX: state.at }] } as unknown as ViewProps['style'] }, slide };
}
