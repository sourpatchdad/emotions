import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Direction } from '../../domain/types';
import { bubble, radius, space, type, ui, usePalette } from '../../theme';
import { Tap } from '../../ui/Tap';

export function DirectionToggle({ value, onChange }: { value: Direction; onChange: (d: Direction) => void }) {
  const p = usePalette();
  const { t } = useTranslation();
  const options: { key: Direction; label: string }[] = [
    { key: 'inside-out', label: t('direction.insideOut') },
    { key: 'outside-in', label: t('direction.outsideIn') },
  ];
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('direction.label')}
      style={[styles.track, { borderColor: p.hair }]}
    >
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Tap
            key={o.key}
            hitSlop={bubble.slop.button}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => !on && onChange(o.key)}
            style={({ pressed }) => [
              styles.option,
              { backgroundColor: on ? p.ink : 'transparent', opacity: pressed && !on ? 0.6 : 1 },
            ]}
          >
            <Text
              style={[type.footnote, on ? ui.strong : ui.medium, styles.label, { color: on ? p.onInk : p.inkSoft }]}
            >
              {o.label}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: 3,
    gap: 3,
  },
  option: {
    flex: 1,
    minHeight: bubble.button.minHeight,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    // The pill's round ends already hold the label off the edge.
    paddingHorizontal: space.xs,
  },
  label: { textAlign: 'center' },
});
