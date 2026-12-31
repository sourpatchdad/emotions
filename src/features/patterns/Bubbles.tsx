import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { HIT_CLOSE, type, ui, usePalette } from '../../theme';
import { useFrame } from '../../ui/layout';
import { Tap } from '../../ui/Tap';
import { Dot } from './Words';

export type Item = { id: string; label: string; /** Its color stands before its name. */ feeling?: boolean };
type Props = { /** Rows a little closer, so six of them are no taller than a month. */ close?: boolean; items: readonly Item[]; picked: string | null; onPick: (id: string) => void; };

/** Between two of them. */
export const BETWEEN = 4;

/** Choices close together in the middle, each as wide as its name, so a short last row looks like the others. */
export function Bubbles({ close, items, picked, onPick }: Props) {
  const { width } = useFrame();
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.all}>
      {items.map((item) => (
        <Bubble key={item.id} item={item} on={picked === item.id} onPick={onPick} style={[styles.among, width < 340 && styles.third, fontScale > 1.15 && styles.large, close && styles.close]} />
      ))}
    </View>
  );
}

type BubbleProps = { item: Item; on: boolean; onPick: (id: string) => void; style?: StyleProp<ViewStyle> };

/** One of them. The one in use has an ink outline. */
export function Bubble({ item: { id, label, feeling }, on, onPick, style }: BubbleProps) {
  const p = usePalette();
  const { width } = useFrame();
  // On a narrow phone they are a little slimmer, so four still stand in a row.
  const slim = width < 386;
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={() => onPick(id)}
      hitSlop={{ top: 2, bottom: 2 }}
      style={({ pressed }) => [styles.reach, style, pressed && styles.pressed]}
    >
      <View style={[styles.bubble, slim && styles.slim, { borderColor: on ? p.ink : p.hair, backgroundColor: on ? p.surface : 'transparent' }]}>
        {feeling ? <Dot id={id} size={9} /> : null}
        <Text style={[slim ? type.slim : [type.footnote, ui.medium], styles.label, { color: p.ink }]}>{label}</Text>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  all: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: BETWEEN },
  reach: { minWidth: HIT_CLOSE, minHeight: HIT_CLOSE, justifyContent: 'center' },
  close: { marginVertical: -1 },
  among: { maxWidth: '49%' },
  // Three in a row, except where a longer name needs the room.
  third: { minWidth: '30%' },
  // Large text needs all the room there is.
  large: { maxWidth: '100%' },
  bubble: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 7, paddingVertical: 2, borderWidth: 1, borderRadius: 19 },
  slim: { gap: 4, paddingHorizontal: 4 },
  label: { flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.6 },
});
