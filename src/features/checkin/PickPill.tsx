import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { bubble, radius, type, ui, usePalette } from '../../theme';
import { ChevronRight, CloseIcon } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';

type Props = {
  name: string;
  /** A feeling's color. A sensation has none: color means a feeling. */
  color?: string | null;
  /** Hollow while a closer word may still take its place. */
  hollow?: boolean;
  removeLabel: string;
  /** Opens instead of taking away. */
  edit?: boolean;
  onRemove: () => void;
};

/** One thing picked, with a way to take it back. */
export function PickPill({ name, color, hollow, edit, removeLabel, onRemove }: Props) {
  const p = usePalette();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={removeLabel}
      onPress={onRemove}
      hitSlop={bubble.slop.small}
      style={({ pressed }) => [styles.pill, { backgroundColor: p.surface, borderColor: p.hair, opacity: pressed ? 0.6 : 1 }]}
    >
      {color === undefined ? null : (
        <View style={[styles.dot, { borderColor: color ?? p.inkFaint, backgroundColor: hollow ? 'transparent' : (color ?? p.inkFaint) }]} />
      )}
      <Text style={[type.callout, ui.medium, { color: p.ink }]}>{name}</Text>
      {edit ? <ChevronRight size={12} color={p.inkSoft} /> : <CloseIcon color={p.inkSoft} />}
    </Tap>
  );
}

const styles = StyleSheet.create({
  pill: { ...bubble.small, flexDirection: 'row', alignItems: 'center', gap: bubble.gap, borderRadius: radius.control, borderWidth: 1.5 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
});
