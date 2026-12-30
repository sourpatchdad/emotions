import React, { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { Animated, Platform, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { usePalette } from '../../theme';
import { useReduceMotion } from '../useReduceMotion';
import { ringColors, type Band } from './bands';

const at = (r: number, turn: number) => {
  const a = (turn - 0.25) * 2 * Math.PI;
  return `${(r * Math.cos(a)).toFixed(3)} ${(r * Math.sin(a)).toFixed(3)}`;
};

type Props = {
  bands: readonly Band[];
  /** Something was recorded, with or without a feeling. */
  recorded: boolean;
  selected?: boolean;
  size: number;
  /** A check-in was just saved to this day, so its color settles in once. */
  fresh?: boolean;
};

const R = 17;
const THICK = 5;

/**
 * A day as a hollow ring in the colors of what was named. An empty day is a thin line of the same
 * size, and nothing more is said about it.
 */
export const DayRing = memo(function DayRing({ bands, recorded, selected, size, fresh }: Props) {
  const p = usePalette();
  const reduce = useReduceMotion();
  const colors = useMemo(() => ringColors(bands, p), [bands, p]);
  const grow = useRef(new Animated.Value(1)).current;
  useLayoutEffect(() => {
    if (!fresh || reduce) return;
    grow.setValue(0);
    const run = Animated.spring(grow, { toValue: 1, stiffness: 120, damping: 20, mass: 1, useNativeDriver: Platform.OS !== 'web' });
    run.start();
    return () => run.stop();
  }, [fresh, reduce, grow]);

  return (
    <View aria-hidden style={{ position: 'absolute', width: size, height: size }}>
      <Animated.View style={{ opacity: grow.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }), transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }] }}>
        <Svg width={size} height={size} viewBox="-23 -23 46 46">
          {colors.length === 0 ? (
            <Circle r={R} fill="none" stroke={recorded ? p.inkSoft : p.hair} strokeWidth={1.5} />
          ) : colors.length === 1 ? (
            <Circle r={R} fill="none" stroke={colors[0]} strokeWidth={THICK} />
          ) : (
            // Each piece runs a little under the next, so no paper shows through the joins.
            <G>
              {colors.map((c, i) => (
                <Path key={i} d={`M ${at(R, i / colors.length)} A ${R} ${R} 0 0 1 ${at(R, (i + 1.3) / colors.length)}`} fill="none" stroke={c} strokeWidth={THICK} />
              ))}
            </G>
          )}
        </Svg>
      </Animated.View>
      {selected ? (
        <Svg width={size} height={size} viewBox="-23 -23 46 46" style={{ position: 'absolute' }}>
          <Circle r={22} fill="none" stroke={p.ink} strokeWidth={1.5} />
        </Svg>
      ) : null}
    </View>
  );
});
