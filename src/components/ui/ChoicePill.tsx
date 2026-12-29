import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { HIT, figures, radius, space, type, ui, usePalette } from '../../theme';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** How often it came up, after the label. */
  count?: number;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

/** A shortcut that fills in an answer or narrows a list. The one in use has an ink outline, never an ink fill. */
export function ChoicePill({ label, selected, onPress, disabled, count, ...a11y }: Props) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y.accessibilityLabel ?? label}
      accessibilityHint={a11y.accessibilityHint}
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        {
          borderColor: selected ? p.ink : p.hair,
          backgroundColor: selected ? p.surface : 'transparent',
          opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
        },
      ]}
    >
      <Text numberOfLines={1} style={[type.footnote, ui.medium, styles.label, { color: p.ink }]}>
        {label}
      </Text>
      {count == null ? null : <Text style={[type.footnote, figures, { color: p.inkSoft }]}>{count}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: HIT,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
  label: { flexShrink: 1 },
});
