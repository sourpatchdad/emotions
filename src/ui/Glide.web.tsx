import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { View } from 'react-native';
import type { GlideProps } from './Glide';
import { grow } from './grow';
import { isBlending } from './blend';
import { useReduceMotion } from './useReduceMotion';

/** Goes from one height to the next, and what is below moves along. The browser draws every frame of it by itself. */
export function Glide({ id, hold = 'top', children }: GlideProps) {
  const reduce = useReduceMotion();
  const still = reduce || isBlending();
  const outer = useRef<React.ComponentRef<typeof View>>(null);
  const inner = useRef<React.ComponentRef<typeof View>>(null);
  const kept = useRef<{ id: string; height: number; move: Animation | null }>({ id, height: 0, move: null });

  useLayoutEffect(() => {
    const k = kept.current;
    if (k.id === id) return;
    k.id = id;
    const box = outer.current as unknown as HTMLElement;
    const to = (inner.current as unknown as HTMLElement).getBoundingClientRect().height;
    // Changed again on the way, it goes on from where it is.
    const from = k.move ? box.getBoundingClientRect().height : k.height;
    k.height = to;
    k.move?.cancel();
    k.move = null;
    box.style.overflow = '';
    if (still || from === 0 || Math.abs(to - from) < 1) return;
    const move = (k.move = grow(box, from, to));
    move.onfinish = () => {
      if (k.move !== move) return;
      k.move = null;
      move.cancel();
      box.style.overflow = '';
    };
  });
  useEffect(() => {
    const k = kept.current;
    return () => k.move?.cancel();
  }, []);

  return (
    <View ref={outer} style={{ justifyContent: hold === 'bottom' ? 'flex-end' : 'flex-start' }}>
      <View
        ref={inner}
        style={{ flexShrink: 0 }}
        onLayout={({ nativeEvent: { layout } }) => {
          kept.current.height = layout.height;
        }}
      >
        {children}
      </View>
    </View>
  );
}
