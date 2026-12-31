import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { CheckIn } from '../../domain/checkIn';
import { EASE } from '../../ui/Unfold';
import { COLUMN } from '../../ui/layout';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { EntryPainting } from './EntryPainting';

/** The least room a page leaves under its words. */
export const FOOT = 262;
/** How far the sky begins behind the last of the words, where it is still nearly paper. */
const BEHIND = 38;
/** Any taller for its width, and too little of the place would be left in it. */
const TALLEST = 1.12;

/** A check-in's painting along the foot of its page. It takes the room the words leave, and comes after a long note. */
export function EntryFoot({ checkIn, words }: { checkIn: CheckIn; words: number }) {
  const reduceMotion = useReduceMotion();
  const window = useWindowDimensions();
  const [page, setPage] = useState({ width: 0, height: 0 });
  const ready = page.width > 0 && words > 0;
  const [shown] = useState(() => new Animated.Value(0));
  const still = useRef(reduceMotion);
  still.current = reduceMotion;
  useEffect(() => {
    if (!ready) return;
    const move = Animated.timing(shown, { toValue: 1, duration: still.current ? 0 : 320, easing: EASE, useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [ready, shown]);
  // The words keep to a column, and the painting reaches both edges of a wide page.
  const past = Platform.OS === 'web' ? 0 : Math.max(0, (window.width - COLUMN) / 2);
  const width = Math.round(page.width);
  const height = Math.round(Math.min(Math.max(page.height - words, FOOT) + BEHIND, width * TALLEST));
  return (
    <View
      pointerEvents="none"
      onLayout={(e) => {
        const { layout } = e.nativeEvent;
        setPage((was) => (was.width === layout.width && was.height === layout.height ? was : { width: layout.width, height: layout.height }));
      }}
      style={[styles.page, { left: -past, right: -past }]}
    >
      {ready ? (
        <Animated.View style={{ opacity: shown }}>
          <EntryPainting checkIn={checkIn} shape="foot" width={width} height={height} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'flex-end' },
});
