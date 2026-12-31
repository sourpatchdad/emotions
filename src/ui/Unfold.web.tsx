import React, { useLayoutEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { UnfoldProps } from './Unfold';
import { grow } from './grow';
import { isBlending } from './blend';
import { useReduceMotion } from './useReduceMotion';

/** Opens to the height of what is in it and closes again. The browser draws every frame of it by itself. */
export function Unfold({ open, gap = 0, children }: UnfoldProps) {
  const reduce = useReduceMotion();
  const still = reduce || isBlending();
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const move = useRef<Animation | null>(null);
  const last = useRef(open);
  // What it held stays while it closes.
  const [kept, keep] = useState(children);
  const [there, setThere] = useState(open);
  if (open && kept !== children) keep(children);
  if (open && !there) setThere(true);
  if (!open && there && still) setThere(false);
  useLayoutEffect(() => {
    if (last.current === open) return;
    last.current = open;
    const el = box.current as unknown as HTMLElement | null;
    // What is closing is only looked at. A button in it would still do what it did before.
    if (el) el.inert = !open;
    if (!el || still) {
      move.current?.cancel();
      move.current = null;
      if (el) el.style.overflow = '';
      return;
    }
    const whole = (el.firstElementChild as HTMLElement).getBoundingClientRect().height;
    // Changed again on the way, it goes on from where it is.
    const from = move.current ? el.getBoundingClientRect().height : open ? 0 : whole;
    const next = grow(el, from, open ? whole : 0, open ? 'in' : 'out');
    move.current?.cancel();
    move.current = next;
    next.onfinish = () => {
      if (move.current !== next) return;
      move.current = null;
      if (!open) return setThere(false);
      next.cancel();
      el.style.overflow = '';
    };
  }, [open, still]);
  useLayoutEffect(() => () => move.current?.cancel(), []);
  if (!open && (!there || still)) return null;
  return (
    <View ref={box} style={{ marginTop: -gap }}>
      <View style={{ paddingTop: gap, flexShrink: 0 }}>{open ? children : kept}</View>
    </View>
  );
}
