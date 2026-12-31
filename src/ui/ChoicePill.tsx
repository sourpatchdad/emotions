import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { bubble, figures, radius, type, ui, usePalette } from '../theme';
import { ChevronRight } from './Icons';
import { Tap } from './Tap';

type Props = {
  label: string;
  selected: boolean;
  /** One of several that can be on together, each on or off. */
  check?: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** How often it came up, after the label. */
  count?: number;
  /** A feeling's color, as a dot before its name. */
  dot?: string;
  /** An icon before the label. */
  mark?: React.ReactNode;
  /** For a pill that opens more choices under it. */
  expanded?: boolean;
  /** For a whole sentence, which may take two lines and is never cut. */
  wraps?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

/** A shortcut that fills in an answer or narrows a list. The one in use has an ink outline, never an ink fill. */
export function ChoicePill({ label, selected, check, onPress, disabled, count, dot, mark, expanded, wraps, ...a11y }: Props) {
  const p = usePalette();
  return (
    <Tap
      accessibilityRole={check ? 'checkbox' : 'button'}
      accessibilityLabel={a11y.accessibilityLabel ?? label}
      accessibilityHint={a11y.accessibilityHint}
      accessibilityState={check ? { checked: selected, disabled: !!disabled } : { selected, disabled: !!disabled, expanded }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={bubble.slop.small}
      style={({ pressed }) => [
        styles.pill,
        {
          borderColor: selected ? p.ink : p.hair,
          backgroundColor: selected ? p.surface : 'transparent',
          opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
        },
      ]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : mark}
      <Text numberOfLines={wraps ? undefined : 1} style={[type.footnote, ui.medium, styles.label, { color: p.ink }]}>
        {label}
      </Text>
      {count == null ? null : <Text style={[type.footnote, figures, { color: p.inkSoft }]}>{count}</Text>}
      {expanded == null ? null : (
        <View style={{ transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }}>
          <ChevronRight size={12} color={p.inkSoft} />
        </View>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  pill: {
    ...bubble.small,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: bubble.gap,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
  label: { flexShrink: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
