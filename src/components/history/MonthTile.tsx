import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { figures, type, ui, type Palette } from '../../theme';
import { labelColorOn } from '../../../components/EmotionWheel';
import { blendStops, depthColor } from './dayDepth';

/** One core emotion and how often it was named in a day or a month. */
export type Band = {
  coreId: string;
  name: string;
  /** Times it was named. */
  count: number;
  /** Check-ins that named it. */
  checkIns: number;
  color: string;
};

/** Half the space between two squares. It belongs to the touch target. */
const GUTTER = 2;
const CORNER = 4;

export type MonthTileProps = {
  palette: Palette;
  dayKeyValue: string;
  day: number;
  label: string;
  /** Height of the cell; the same as its width, so the day is a square. */
  height: number;
  isToday: boolean;
  isFuture: boolean;
  /** Check-ins that day. */
  checkIns: number;
  bands: Band[];
  highlight: string | null;
  onSelect: (key: string) => void;
};

/**
 * A day in the month grid: a square in the colors of the feelings named that day, with its
 * number in the corner. Feelings run downward in the wheel's order, each as tall as its
 * share of the day and fading into the next, so no hard edge cuts through the number. The
 * whole square deepens with each check-in. A past day without
 * check-ins is pressed paper, and a day to come is only an outline.
 */
function MonthTile({
  palette: p,
  dayKeyValue,
  day,
  label,
  height,
  isToday,
  isFuture,
  checkIns,
  bands,
  highlight,
  onSelect,
}: MonthTileProps) {
  // With a feeling picked in the key, its days fill whole, at the depth of its own check-ins.
  const shown = highlight ? bands.filter((b) => b.coreId === highlight) : bands;
  const depth = highlight ? shown[0]?.checkIns ?? 0 : checkIns;
  const fills = shown.map((b) => depthColor(b.color, p, depth));
  const empty = fills.length === 0;
  const numberColor = empty ? (isToday ? p.ink : p.inkSoft) : labelColorOn(fills[0]);
  return (
    <Pressable
      onPress={() => onSelect(dayKeyValue)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.cell, { minHeight: height }, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.square,
          empty
            ? isFuture
              ? { borderWidth: 1, borderColor: p.hair }
              : { backgroundColor: p.surface }
            : { backgroundColor: fills[fills.length - 1] },
        ]}
      >
        {fills.length > 1 && (
          <Svg style={styles.fade} width="100%" height="100%">
            <Defs>
              <LinearGradient id={`day-${dayKeyValue}`} x1="0" y1="0" x2="0" y2="1">
                {blendStops(shown.map((b, i) => ({ color: fills[i], share: b.count }))).map((s, i) => (
                  <Stop key={i} offset={s.offset} stopColor={s.color} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#day-${dayKeyValue})`} />
          </Svg>
        )}
        <Text style={[type.footnote, isToday ? ui.strong : ui.medium, figures, styles.number, { color: numberColor }]}>
          {day}
        </Text>
      </View>
      {isToday && <View style={[styles.today, { borderColor: p.ink }]} />}
    </Pressable>
  );
}

export default memo(MonthTile);

const styles = StyleSheet.create({
  cell: { width: `${100 / 7}%`, padding: GUTTER },
  pressed: { opacity: 0.6 },
  square: { flexGrow: 1, borderRadius: CORNER, overflow: 'hidden' },
  fade: StyleSheet.absoluteFill,
  number: { marginLeft: 6, marginTop: 3 },
  // Drawn in the gutter, so today's square stays the size of the others.
  today: { ...StyleSheet.absoluteFill, borderWidth: 2, borderRadius: CORNER + GUTTER, pointerEvents: 'none' },
});
