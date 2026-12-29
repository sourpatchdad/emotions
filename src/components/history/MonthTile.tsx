import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { figures, type, ui, type Palette } from '../../theme';

/** One core emotion and how often it was named in a day or a month. */
export type Band = { coreId: string; name: string; count: number; color: string };

/** The number's line and the space under the block; the block takes the rest of the row. */
const NUMBER_LINE = type.footnote.lineHeight;
const ROW_GAP = 6;

export type MonthTileProps = {
  palette: Palette;
  dayKeyValue: string;
  day: number;
  label: string;
  height: number;
  isToday: boolean;
  isFuture: boolean;
  bands: Band[];
  highlight: string | null;
  onSelect: (key: string) => void;
};

/**
 * A day in the month grid: its number, and under it a block in the colors of the feelings
 * named that day. Feelings stack downward in the wheel's order, each as tall as its share of
 * the day, so across always means days and down always means feelings. The number stays on
 * paper, where it reads at full contrast whatever the day held.
 */
function MonthTile({
  palette: p,
  dayKeyValue,
  day,
  label,
  height,
  isToday,
  isFuture,
  bands,
  highlight,
  onSelect,
}: MonthTileProps) {
  // With a feeling picked in the key, its days fill whole and the rest go quiet.
  const shown = highlight ? bands.filter((b) => b.coreId === highlight) : bands;
  return (
    <Pressable
      onPress={() => onSelect(dayKeyValue)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.cell, { minHeight: height }, pressed && styles.pressed]}
    >
      <Text style={[type.footnote, isToday && ui.strong, figures, { color: isToday ? p.ink : p.inkSoft }]}>{day}</Text>
      <View
        style={[
          styles.block,
          { height: height - NUMBER_LINE - ROW_GAP },
          !isFuture && shown.length === 0 && { backgroundColor: p.surface },
          isToday && { borderWidth: 1.5, borderColor: p.ink, padding: 1.5 },
        ]}
      >
        <View style={styles.bands}>
          {shown.map((b) => (
            <View key={b.coreId} style={{ flex: b.count, backgroundColor: b.color }} />
          ))}
        </View>
      </View>
    </Pressable>
  );
}

export default memo(MonthTile);

const styles = StyleSheet.create({
  // The gap between tiles is inside the touch target.
  cell: { width: `${100 / 7}%`, paddingHorizontal: 2, paddingBottom: ROW_GAP, alignItems: 'center' },
  pressed: { opacity: 0.6 },
  block: { alignSelf: 'stretch', borderRadius: 6 },
  bands: { flex: 1, borderRadius: 6, overflow: 'hidden', gap: 1 },
});
