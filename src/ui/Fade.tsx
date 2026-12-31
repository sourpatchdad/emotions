import React, { useEffect, useRef, useState } from 'react';
import { Animated, type ViewProps } from 'react-native';
import { EASE, FADE, MELT_EASE, isFresh, type Turn } from './ease';
import { useReduceMotion } from './useReduceMotion';

export type FadeProps = ViewProps & {
  shown?: boolean;
  /** Not there yet when it is first drawn, so it fades in. */
  arrives?: boolean;
  /** Fades in again with each turn. */
  turn?: Turn;
  ms?: number;
  wait?: number;
  /** As gently at the end as at the start, for a whole page. */
  soft?: boolean;
  /** How far below its place it stands while it is not shown. */
  rise?: number;
  onDone?: () => void;
};

/** Comes and goes by fading. Fade.web.tsx does the same in a browser, where the browser itself has to draw the frames. */
export function Fade({ shown = true, arrives = false, turn, ms = FADE, wait = 0, soft = false, rise = 0, onDone, style, ...rest }: FadeProps) {
  const still = useReduceMotion();
  const [at] = useState(() => new Animated.Value(!still && (arrives || isFresh(turn)) ? 0 : shown ? 1 : 0));
  const last = useRef<{ shown: boolean | null; turn?: string }>({ shown: shown && !arrives && !isFresh(turn), turn: turn?.key });
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const was = last.current;
    const again = was.turn !== turn?.key;
    if (was.shown === shown && !again) return;
    last.current = { shown, turn: turn?.key };
    if (again) at.setValue(0);
    const move = Animated.timing(at, { toValue: shown ? 1 : 0, delay: still ? 0 : wait, duration: still ? 0 : ms, easing: soft ? MELT_EASE : EASE, useNativeDriver: true });
    move.start(({ finished }) => {
      if (finished) done.current?.();
    });
    return () => {
      move.stop();
      // Stopped on the way, it is neither here nor gone, and whatever comes next finishes it.
      last.current = { shown: null, turn: turn?.key };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the times are those of when it began
  }, [shown, turn?.key, still, at]);
  return (
    <Animated.View {...rest} style={[style, { opacity: at }, rise > 0 && { transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) }] }]} />
  );
}
