import React from 'react';
import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { HIT, bubble, radius, type, ui, usePalette } from '../theme';
import { Tap } from './Tap';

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
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={variant === 'text' ? 4 : bubble.slop.button}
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
      <Text style={[type.callout, styles.label, variant === 'primary' ? ui.strong : ui.medium, { color: fg }]}>{label}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  pill: { borderRadius: radius.control, borderWidth: StyleSheet.hairlineWidth * 2, ...bubble.button },
  label: { textAlign: 'center' },
  text: { paddingHorizontal: 0, minHeight: HIT, minWidth: HIT },
});
