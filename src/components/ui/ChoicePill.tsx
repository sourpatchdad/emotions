import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { HIT, radius, space, type, ui, usePalette } from '../../theme';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
};

/** A shortcut that fills in an answer. The one in use has an ink outline, never an ink fill. */
export function ChoicePill({ label, selected, onPress, disabled }: Props) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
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
      <Text numberOfLines={1} style={[type.footnote, ui.medium, { color: p.ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: HIT,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
});
