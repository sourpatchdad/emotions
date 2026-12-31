import React, { useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { MELT, MELT_CSS } from '../ui/ease';
import { TopStrip } from '../ui/TopStrip';
import { useReduceMotion } from '../ui/useReduceMotion';
import type { PageProps } from './Page';
import { InFrontContext } from './shell';

type Coming = { el: HTMLElement; under: HTMLElement | null; move: Animation | null; done: () => void };

/** The page in front, and the one it came in over. */
let front: Coming | null = null;

/**
 * What one tab shows. The next page comes in over the last one, which stays whole under it until it is covered, so there is
 * never an empty moment between them. The web also leaves a page behind another tab in reach of the Tab key. This takes it
 * out until it is back.
 */
export function Page({ ground, children }: PageProps) {
  const here = useIsFocused();
  const still = useReduceMotion();
  /** Covered by another page, and out of sight. */
  const [away, setAway] = useState(!here);
  if (here && away) setAway(false);
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const leave = useRef(() => setAway(true));

  useLayoutEffect(() => {
    const el = box.current as unknown as HTMLElement | null;
    if (!here || !el || front?.el === el) return;
    const last = front;
    const done = leave.current;
    if (!last || still) {
      last?.move?.cancel();
      last?.done();
      front = { el, under: null, move: null, done };
      return;
    }
    // Back before the last page had covered this one: what could still be seen of it is where it goes on from.
    const from = last.under === el && last.move ? 1 - Number(getComputedStyle(last.el).opacity) : 0;
    last.move?.cancel();
    const move = el.animate([{ opacity: from }, { opacity: 1 }], { duration: MELT, easing: MELT_CSS, fill: 'backwards' });
    const now: Coming = { el, under: last.el, move, done };
    front = now;
    move.onfinish = () => {
      now.move = null;
      if (front === now) last.done();
    };
    // Another tab was opened on the way. That one covers both.
    move.oncancel = () => {
      if (front && front.el !== last.el) last.done();
    };
  }, [here, still]);
  useLayoutEffect(() => {
    const el = box.current as unknown as HTMLElement | null;
    return () => {
      if (front?.el === el) front = null;
    };
  }, []);

  return (
    <InFrontContext.Provider value={here}>
      <View aria-hidden={!here} style={[styles.page, { pointerEvents: here ? 'auto' : 'none' }, away && styles.away]}>
        <View ref={box} style={[styles.page, { backgroundColor: ground }]}>{children}</View>
        <TopStrip color={ground} />
      </View>
    </InFrontContext.Provider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  // Out of reach, but still as far down the page as it was left.
  away: { visibility: 'hidden' } as object,
});
