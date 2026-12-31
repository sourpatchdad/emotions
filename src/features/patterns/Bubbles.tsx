import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { type, ui, usePalette } from '../../theme';
import { useFrame } from '../../ui/layout';
import { Tap } from '../../ui/Tap';
import { Dot } from './Words';

type Props = {
  items: readonly { id: string; label: string; /** Its color stands before its name. */ feeling?: boolean }[];
  picked: string | null;
  onPick: (id: string) => void;
};

/** Choices close together, every row filled to its edges. The one in use has an ink outline. */
export function Bubbles({ items, picked, onPick }: Props) {
  const p = usePalette();
  const { width } = useFrame();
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
            style={({ pressed }) => [styles.reach, width < 340 && styles.third, pressed && styles.pressed]}
          >
            <View style={[styles.bubble, slim && styles.slim, { borderColor: on ? p.ink : p.hair, backgroundColor: on ? p.surface : 'transparent' }]}>
              {feeling ? <Dot id={id} size={9} /> : null}
              <Text numberOfLines={1} style={[slim ? type.slim : [type.footnote, ui.medium], styles.label, { color: p.ink }]}>{label}</Text>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 4 },
  reach: { flexGrow: 1, minHeight: 34, justifyContent: 'center', maxWidth: '45%' },
  third: { flexBasis: '30%' },
  bubble: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 7, borderWidth: 1, borderRadius: 15 },
  slim: { gap: 4, paddingHorizontal: 4 },
  label: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
