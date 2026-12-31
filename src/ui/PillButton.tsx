import React from 'react';
import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { HIT, bubble, radius, type, ui, usePalette } from '../theme';
import { Tap } from './Tap';

type Props = {
  label: string;
  onPress: () => void;
  /** `soft` is a quiet gray, for a way on that should not weigh as much as an outline. */
  variant?: 'primary' | 'outline' | 'soft' | 'text';
  /** Beside a title or under a list, where the usual size would weigh too much. */
  small?: boolean;
  /** For a button that opens and closes something. */
  expanded?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

export function PillButton({ label, onPress, variant = 'primary', small, expanded, disabled, accessibilityHint, style }: Props) {
  const p = usePalette();
  const bg = variant === 'primary' ? p.ink : variant === 'soft' ? p.surface : 'transparent';
  const fg = variant === 'primary' ? p.onInk : p.ink;
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, ...(expanded !== undefined && { expanded }) }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={variant === 'text' ? 4 : small ? bubble.slop.small : bubble.slop.button}
      style={({ pressed }) => [
        styles.base,
        variant === 'text' ? styles.text : [styles.pill, small && bubble.small],
        {
          backgroundColor: bg,
          borderColor: variant === 'outline' ? p.hair : 'transparent',
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
          transform: [{ scale: pressed && variant !== 'text' ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      <Text style={[small ? type.footnote : type.callout, styles.label, variant === 'primary' ? ui.strong : ui.medium, { color: fg }]}>{label}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  pill: { borderRadius: radius.control, borderWidth: StyleSheet.hairlineWidth * 2, ...bubble.button },
  label: { textAlign: 'center' },
  text: { paddingHorizontal: 0, minHeight: HIT, minWidth: HIT },
});
