import React from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { HIT, radius, space, type, ui, usePalette } from '../../theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'text';
  disabled?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

export function PillButton({ label, onPress, variant = 'primary', disabled, accessibilityHint, style }: Props) {
  const p = usePalette();
  const bg = variant === 'primary' ? p.ink : 'transparent';
  const fg = variant === 'primary' ? p.onInk : p.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={variant === 'text' ? 4 : 0}
      style={({ pressed }) => [
        styles.base,
        variant === 'text' ? styles.text : styles.pill,
        {
          backgroundColor: bg,
          borderColor: variant === 'outline' ? p.hair : 'transparent',
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
          transform: [{ scale: pressed && variant !== 'text' ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      <Text style={[type.callout, variant === 'primary' ? ui.semibold : ui.medium, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: HIT, alignItems: 'center', justifyContent: 'center' },
  pill: { borderRadius: radius.control, borderWidth: StyleSheet.hairlineWidth * 2, paddingHorizontal: space.xl },
  text: { paddingHorizontal: 0, minWidth: HIT },
});
