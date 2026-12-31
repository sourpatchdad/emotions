import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { EASE } from './Unfold';
import { useReduceMotion } from './useReduceMotion';

const OUT = 100;
const PAUSE = 80;
const IN = 300;
const GLIDE = 360;

type Held = { id: string; node: React.ReactNode };
type SwapProps = {
  /** Names what it holds. Another name is another thing. */
  id: string;
  /** For a ground: the next one is there at once, and the last one fades away over it. */
  ground?: boolean;
  /** What it holds is as tall as it is. */
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/** What was here fades out before what takes its place fades in, so two things are never read at once. */
export function Swap({ id, ground, fill, style, children }: SwapProps) {
  const still = useReduceMotion();
  const [now, setNow] = useState<Held>({ id, node: children });
  const [old, setOld] = useState<Held | null>(null);
  if (now.id !== id) {
    setOld(still ? null : now);
    setNow({ id, node: children });
  } else if (now.node !== children) {
    setNow({ id, node: children });
  }
  return (
    <View style={style}>
      <Layer key={now.id} late={old !== null && !ground} fill={fill}>
        {now.node}
      </Layer>
      {old && old.id !== now.id ? (
        <Layer key={old.id} gone slow={ground} fill={fill} onGone={() => setOld(null)}>
          {old.node}
        </Layer>
      ) : null}
    </View>
  );
}

type LayerProps = { gone?: boolean; late?: boolean; slow?: boolean; fill?: boolean; onGone?: () => void; children: React.ReactNode };

function Layer({ gone = false, late = false, slow, fill, onGone, children }: LayerProps) {
  const [shown] = useState(() => new Animated.Value(late ? 0 : 1));
  const there = useRef<boolean | null>(!late);
  const done = useRef(onGone);
  useEffect(() => {
    done.current = onGone;
  });
  useEffect(() => {
    if (there.current === !gone) return;
    const move = gone
      ? Animated.timing(shown, { toValue: 0, duration: slow ? IN : OUT, easing: EASE, useNativeDriver: true })
      : Animated.timing(shown, { toValue: 1, delay: PAUSE, duration: IN, easing: EASE, useNativeDriver: true });
    there.current = !gone;
    move.start(({ finished }) => {
      if (finished && gone) done.current?.();
    });
    return () => {
      move.stop();
      // Stopped on the way, it is neither here nor gone, and whatever comes next finishes it.
      there.current = null;
    };
  }, [gone, slow, shown]);
  return (
    <Animated.View
      {...(gone ? ({ 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const) : null)}
      style={[gone ? [styles.over, fill && styles.whole] : fill && styles.fill, { opacity: shown, pointerEvents: gone ? 'none' : 'box-none' }]}
    >
      {children}
    </Animated.View>
  );
}

type GlideProps = {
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

const styles = StyleSheet.create({
  over: { position: 'absolute', top: 0, left: 0, right: 0 },
  whole: { bottom: 0 },
  fill: { flexGrow: 1 },
  own: { flexShrink: 0 },
});
