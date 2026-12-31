import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { HIT_CLOSE, type, ui, usePalette } from '../../theme';
import { useFrame } from '../../ui/layout';
import { Tap } from '../../ui/Tap';
import { Dot } from './Words';

type Props = {
  items: readonly { id: string; label: string; /** Its color stands before its name. */ feeling?: boolean }[];
  picked: string | null;
  onPick: (id: string) => void;
};

/** Choices close together, every row filled to its edges, and every name in full. The one in use has an ink outline. */
export function Bubbles({ items, picked, onPick }: Props) {
  const p = usePalette();
  const { width } = useFrame();
  const { fontScale } = useWindowDimensions();
  // On a narrow phone they are a little slimmer, so four still stand in a row.
  const slim = width < 386;
  return (
    <View style={styles.all}>
      {items.map(({ id, label, feeling }) => {
        const on = picked === id;
        return (
          <Tap
            key={id}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            onPress={() => onPick(id)}
            hitSlop={{ top: 2, bottom: 2 }}
            style={({ pressed }) => [styles.reach, width < 340 && styles.third, fontScale > 1.15 && styles.large, pressed && styles.pressed]}
          >
            <View style={[styles.bubble, slim && styles.slim, { borderColor: on ? p.ink : p.hair, backgroundColor: on ? p.surface : 'transparent' }]}>
              {feeling ? <Dot id={id} size={9} /> : null}
              <Text style={[slim ? type.slim : [type.footnote, ui.medium], styles.label, { color: p.ink }]}>{label}</Text>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 4 },
  // One alone in the last row does not stretch across it.
  reach: { flexGrow: 1, minWidth: HIT_CLOSE, minHeight: HIT_CLOSE, justifyContent: 'center', maxWidth: '49%' },
  // Three in a row, except where a longer name needs the room.
  third: { minWidth: '30%' },
  // Large text needs all the room there is.
  large: { maxWidth: '100%' },
  bubble: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 7, paddingVertical: 2, borderWidth: 1, borderRadius: 19 },
  slim: { gap: 4, paddingHorizontal: 4 },
  label: { flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.6 },
});
