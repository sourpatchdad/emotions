import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { figures, type, ui, usePalette } from '../../theme';
import { Tap } from '../../ui/Tap';
import { dayColor } from '../../ui/dayColor';
import { labelColorOn } from '../wheel/wheelColors';

type Props = {
  dayKey: string;
  day: number;
  label: string;
  /** The colors of the feelings recorded that day, in the order of the wheel. */
  colors: readonly string[];
  /** Something was recorded, with or without a feeling. */
  recorded: boolean;
  selected: boolean;
  isToday: boolean;
  isFuture: boolean;
  onSelect: (key: string) => void;
};

/**
 * A day of the month, in the colors of its feelings. A day with only a note or a sensation has a
 * mark and no color, since no feeling was named.
 */
function MonthTile({ dayKey, day, label, colors, recorded, selected, isToday, isFuture, onSelect }: Props) {
  const p = usePalette();
  const fills = colors.map((c) => dayColor(c, p));
  const ink = fills.length > 0 ? labelColorOn(fills[0]) : isFuture ? p.inkSoft : p.ink;
  return (
    <Tap
      onPress={() => onSelect(dayKey)}
      disabled={isFuture}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: isFuture }}
      style={({ pressed }) => [styles.cell, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.square, { backgroundColor: isFuture ? 'transparent' : p.surface }]}>
        <View style={styles.bands}>
          {fills.map((c, i) => (
            <View key={i} style={{ flex: 1, backgroundColor: c }} />
          ))}
        </View>
        <Text maxFontSizeMultiplier={1.3} style={[type.footnote, isToday ? ui.strong : ui.regular, figures, styles.number, { color: ink }]}>
          {day}
        </Text>
        {recorded && fills.length === 0 ? <View style={[styles.mark, { backgroundColor: p.ink }]} /> : null}
      </View>
      {selected || isToday ? (
        <View style={[styles.outline, { borderColor: p.ink, borderWidth: selected ? 2 : 1 }]} />
      ) : null}
    </Tap>
  );
}

export default memo(MonthTile);

const GUTTER = 2;
const CORNER = 6;

const styles = StyleSheet.create({
  cell: { width: `${100 / 7}%`, aspectRatio: 1, minHeight: 44, padding: GUTTER },
  square: { flex: 1, borderRadius: CORNER, overflow: 'hidden' },
  bands: StyleSheet.absoluteFill,
  number: { marginLeft: 6, marginTop: 3 },
  mark: { position: 'absolute', right: 7, bottom: 7, width: 6, height: 6, borderRadius: 3 },
  // In the gutter, so an outlined day stays the size of the others.
  outline: { ...StyleSheet.absoluteFill, borderRadius: CORNER + GUTTER, pointerEvents: 'none' },
});
