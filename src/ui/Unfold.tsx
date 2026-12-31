import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useReduceMotion } from './useReduceMotion';

/** Slows into place, and starts gently enough that no single frame covers much of the way. */
export const EASE = Easing.bezier(0.25, 0.6, 0.3, 1);
const OPEN = 360;
const FADE = 260;

/** Opens to the height of what is in it and closes again, so what is below moves along instead of jumping. */
export function Unfold({ open, gap = 0, children }: { open: boolean; /** The gap of what it stands in, which it opens and closes too. */ gap?: number; children: React.ReactNode }) {
  const still = useReduceMotion();
  const [at] = useState(() => new Animated.Value(open ? 1 : 0));
  const [height, setHeight] = useState(0);
  // Between the two the height is set. Open, it is free, so what is inside can grow by itself.
  const [state, setState] = useState<'open' | 'closed' | 'moving'>(open ? 'open' : 'closed');
  const [was, setWas] = useState(open);
  // What it held stays while it closes.
  const [kept, keep] = useState(children);
  if (open && kept !== children) keep(children);
  if (was !== open) {
    setWas(open);
    setState('moving');
  }
  const ready = height > 0;
  useEffect(() => {
    if (state !== 'moving' || (open && !ready)) return;
    const move = Animated.timing(at, { toValue: open ? 1 : 0, duration: still ? 0 : OPEN, easing: EASE, useNativeDriver: false });
    move.start(({ finished }) => {
      if (finished) setState(open ? 'open' : 'closed');
    });
    return () => move.stop();
  }, [open, ready, state, still, at]);
  if (state === 'closed' && !open) return null;
  return (
    <Animated.View style={[{ marginTop: -gap }, state === 'open' ? null : { overflow: 'hidden', opacity: at, height: at.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }]}>
      <View style={{ paddingTop: gap }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>{open ? children : kept}</View>
    </Animated.View>
  );
}

/** How visible something is: it fades in again each time `key` changes. */
export function useFade(key: string): Animated.Value {
  const still = useReduceMotion();
  const [shown] = useState(() => new Animated.Value(1));
  const last = useRef(key);
  useLayoutEffect(() => {
    if (last.current === key) return;
    last.current = key;
    if (still) return;
    shown.setValue(0);
    const move = Animated.timing(shown, { toValue: 1, duration: FADE, easing: EASE, useNativeDriver: true });
    move.start();
    // Stopped half way it would stay faint.
    return () => {
      move.stop();
      shown.setValue(1);
    };
  }, [key, still, shown]);
  return shown;
}
