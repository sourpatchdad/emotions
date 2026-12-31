import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { EASE, GLIDE } from './ease';
import { useReduceMotion } from './useReduceMotion';

export type GlideProps = {
  /** Names what it holds. When it changes, the height goes to that of the next thing instead of jumping there. */
  id: string;
  /** Which edge what it holds stays with on the way. */
  hold?: 'top' | 'bottom';
  children: React.ReactNode;
};

/** Goes from one height to the next, and what is below moves along. At rest its height is its own. */
export function Glide({ id, hold = 'top', children }: GlideProps) {
  const still = useReduceMotion();
  const inner = useRef<React.ComponentRef<typeof View>>(null);
  const [at] = useState(() => new Animated.Value(0));
  const [moving, setMoving] = useState(false);
  const kept = useRef<{ id: string; height: number; move: Animated.CompositeAnimation | null }>({ id, height: 0, move: null });

  const go = (to: number) => {
    const k = kept.current;
    if (!k.move && Math.abs(to - k.height) < 1) return;
    // Changed again on the way: it goes on from where it is.
    if (k.move) k.move.stop();
    else at.setValue(k.height);
    k.height = to;
    setMoving(true);
    const move = Animated.timing(at, { toValue: to, duration: GLIDE, easing: EASE, useNativeDriver: false });
    k.move = move;
    move.start(({ finished }) => {
      if (!finished) return;
      k.move = null;
      setMoving(false);
    });
  };

  useLayoutEffect(() => {
    const k = kept.current;
    if (k.id === id) return;
    k.id = id;
    // Before it is drawn, so the new height is never seen for a frame.
    const box = inner.current?.getBoundingClientRect?.();
    if (box && box.height > 0 && k.height > 0 && !still) go(box.height);
  });
  useEffect(() => {
    const k = kept.current;
    return () => k.move?.stop();
  }, []);

  return (
    <Animated.View style={moving ? { height: at, overflow: 'hidden', justifyContent: hold === 'bottom' ? 'flex-end' : 'flex-start' } : null}>
      <View
        ref={inner}
        style={styles.own}
        onLayout={({ nativeEvent: { layout } }) => {
          if (!kept.current.move) kept.current.height = layout.height;
          else if (Math.abs(layout.height - kept.current.height) >= 1) go(layout.height);
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ own: { flexShrink: 0 } });
