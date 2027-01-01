import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { EASE, GLIDE } from './ease';
import { useReduceMotion } from './useReduceMotion';

export type UnfoldProps = {
  open: boolean;
  /** The gap of what it stands in, which it opens and closes too. */
  gap?: number;
  children: React.ReactNode;
};

/** Opens to the height of what is in it and closes again, so what is below moves along instead of jumping. */
export function Unfold({ open, gap = 0, children }: UnfoldProps) {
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
    const move = Animated.timing(at, { toValue: open ? 1 : 0, duration: still ? 0 : GLIDE, easing: EASE, useNativeDriver: false });
    move.start(({ finished }) => {
      if (finished) setState(open ? 'open' : 'closed');
    });
    return () => move.stop();
  }, [open, ready, state, still, at]);
  if (state === 'closed' && !open) return null;
  return (
    // What is closing is only looked at. A button in it would still do what it did before.
    <Animated.View pointerEvents={open ? 'auto' : 'none'} accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'} style={[{ marginTop: -gap }, state === 'open' ? null : { alignSelf: 'stretch', overflow: 'hidden', opacity: at, height: at.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }]}>
      {/* A phone measures what stands in a box of no height as having none, and then it would never open. So it stands apart until it is open. */}
      <View style={[{ paddingTop: gap }, state === 'open' ? null : styles.apart]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>{open ? children : kept}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ apart: { position: 'absolute', top: 0, left: 0, right: 0 } });
