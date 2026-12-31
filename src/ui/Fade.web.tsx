import React, { useLayoutEffect, useRef } from 'react';
import { View } from 'react-native';
import type { FadeProps } from './Fade';
import { EASE_CSS, FADE, MELT_CSS, isFresh } from './ease';
import { isBlending } from './blend';
import { useReduceMotion } from './useReduceMotion';

/**
 * Comes and goes by fading. The browser moves it on its own, apart from the app's code, so it stays smooth while
 * a page is still being put together. It begins once what is in it has been drawn.
 */
export function Fade({ shown = true, arrives = false, turn, ms = FADE, wait = 0, soft = false, rise = 0, onDone, style, ...rest }: FadeProps) {
  const reduce = useReduceMotion();
  const still = reduce || isBlending();
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const move = useRef<Animation | null>(null);
  const last = useRef<{ shown: boolean; turn?: string } | null>(null);
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });
  useLayoutEffect(() => {
    const el = box.current as unknown as HTMLElement | null;
    const was = last.current ?? { shown: shown && !arrives && !isFresh(turn), turn: turn?.key };
    const again = was.turn !== turn?.key;
    last.current = { shown, turn: turn?.key };
    if (!el || (was.shown === shown && !again)) return;
    const place = (on: boolean) => ({ opacity: on ? 1 : 0, ...(rise > 0 && { transform: `translateY(${on ? 0 : rise}px)` }) });
    // On its way already, it goes on from where it is.
    const running = move.current && !again ? getComputedStyle(el) : null;
    const from = running ? { opacity: running.opacity, ...(rise > 0 && { transform: running.transform }) } : place(again ? false : was.shown);
    const next = el.animate([from, place(shown)], { duration: still ? 0 : ms, delay: still ? 0 : wait, easing: soft ? MELT_CSS : EASE_CSS, fill: 'both' });
    move.current?.cancel();
    move.current = next;
    next.onfinish = () => {
      if (move.current !== next) return;
      move.current = null;
      next.cancel();
      done.current?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the times are those of when it began
  }, [shown, turn?.key, still]);
  useLayoutEffect(() => () => move.current?.cancel(), []);
  return <View {...rest} ref={box} style={[style, { opacity: shown ? 1 : 0 }]} />;
}
