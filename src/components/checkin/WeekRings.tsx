import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { EMOTIONS } from '../../data/emotions';
import { figures, space, type, ui, usePalette, type Palette } from '../../theme';
import { coreColor } from '../history/coreColor';
import { keyToDate, shiftDays, weekdayInitials } from '../history/dates';

/** How far back the week can be swiped. History goes further. */
const WEEKS = 104;

export type DayFeelings = { cores: string[]; checkIns: number };

type Props = {
  width: number;
  /** First day of the week that holds today. */
  thisWeek: string;
  today: string;
  selected: string;
  /** First day of the week on screen. */
  week: string;
  onWeek: (start: string) => void;
  onSelect: (day: string) => void;
  /** Every feeling named on a day, by core emotion. */
  byDay: ReadonlyMap<string, DayFeelings>;
  /** Core emotions on the wheel now. They fill in the selected day before it is saved. */
  picking: string[];
  locale: string;
  weekStart: 0 | 1;
};

/** One week of days, each a small wheel in the colors of what was felt. Swipe for earlier weeks. */
export function WeekRings({ width, thisWeek, today, selected, week, onWeek, onSelect, byDay, picking, locale, weekStart }: Props) {
  const p = usePalette();
  const list = useRef<FlatList<string>>(null);
  const weeks = useMemo(
    () => Array.from({ length: WEEKS }, (_, i) => shiftDays(thisWeek, (i - WEEKS + 1) * 7)),
    [thisWeek],
  );
  const initials = useMemo(() => weekdayInitials(locale, weekStart), [locale, weekStart]);
  const dayFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }),
    [locale],
  );

  const index = Math.max(0, weeks.indexOf(week));
  /** The page the list is on, so a week the finger chose is not scrolled to again. */
  const page = useRef(index);
  const lastWidth = useRef(width);
  useEffect(() => {
    if (page.current === index && lastWidth.current === width) return;
    page.current = index;
    lastWidth.current = width;
    list.current?.scrollToIndex({ index, animated: false });
  }, [index, width]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const i = Math.round(e.nativeEvent.contentOffset.x / width);
      if (i === page.current || !weeks[i]) return;
      page.current = i;
      onWeek(weeks[i]);
    },
    [onWeek, weeks, width],
  );

  const key = picking.join();
  // On the narrowest phones the rings shrink a little, so neighbors never touch.
  const box = Math.min(BOX, Math.floor((width - space.md * 2) / 7));
  return (
    <FlatList
      // A new week starts a new list. Handed to the old one, a browser scrolls to keep last week in
      // view, which reads as a swipe.
      key={thisWeek}
      ref={list}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      data={weeks}
      keyExtractor={(start) => start}
      initialScrollIndex={index}
      initialNumToRender={1}
      maxToRenderPerBatch={2}
      windowSize={3}
      getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      onScroll={onScroll}
      scrollEventThrottle={32}
      style={styles.list}
      renderItem={({ item }) => (
        <View style={[styles.week, { width }]}>
          {initials.map((initial, i) => {
            const day = shiftDays(item, i);
            const on = day === selected;
            return (
              <Day
                key={day}
                day={day}
                box={box}
                initial={initial}
                palette={p}
                on={on}
                future={day > today}
                feelings={byDay.get(day)}
                picking={on ? key : ''}
                dayFmt={dayFmt}
                onSelect={onSelect}
              />
            );
          })}
        </View>
      )}
    />
  );
}

const BOX = 46;
const R = 17;
const ROUND = 2 * Math.PI * R;

type DayProps = {
  day: string;
  /** Side of the square the ring is drawn in. */
  box: number;
  initial: string;
  palette: Palette;
  on: boolean;
  future: boolean;
  feelings: DayFeelings | undefined;
  picking: string;
  dayFmt: Intl.DateTimeFormat;
  onSelect: (day: string) => void;
};

const Day = memo(function Day({ day, box, initial, palette: p, on, future, feelings, picking, dayFmt, onSelect }: DayProps) {
  const { t } = useTranslation();
  const date = keyToDate(day);
  const cores = [...(feelings?.cores ?? []), ...(picking ? picking.split(',') : [])];
  // In the wheel's order, each as long as its share of the day.
  const parts = EMOTIONS.map((e) => ({ id: e.id, n: cores.filter((c) => c === e.id).length })).filter((x) => x.n > 0);
  const gap = parts.length > 1 ? 3 : 0;
  let from = 0;
  const arcs = parts.map(({ id, n }) => {
    const length = (n / cores.length) * ROUND;
    const arc = { id, length: Math.max(1, length - gap), from };
    from += length;
    return arc;
  });
  const checkIns = feelings?.checkIns ?? 0;
  const spoken = dayFmt.format(date);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        future
          ? spoken
          : checkIns > 0
            ? t('a11y.dayWithCheckIns', { date: spoken, count: checkIns })
            : t('a11y.dayEmpty', { date: spoken })
      }
      accessibilityState={{ selected: on, disabled: future }}
      disabled={future}
      onPress={() => onSelect(day)}
      style={({ pressed }) => [styles.day, { opacity: future ? 0.42 : pressed ? 0.6 : 1 }]}
    >
      <Text maxFontSizeMultiplier={1.2} style={[type.caption, on && ui.strong, { color: on ? p.ink : p.inkSoft }]}>
        {initial}
      </Text>
      <View style={[styles.ring, { width: box, height: box }]}>
        <Svg width={box} height={box} viewBox={`${-BOX / 2} ${-BOX / 2} ${BOX} ${BOX}`} style={StyleSheet.absoluteFill}>
          {arcs.length === 0 ? (
            <Circle r={R} fill="none" stroke={p.ink} strokeOpacity={0.16} strokeWidth={1.4} />
          ) : (
            arcs.map((arc) => (
              <Circle
                key={arc.id}
                r={R}
                fill="none"
                stroke={coreColor(arc.id, p.scheme) ?? p.inkFaint}
                strokeWidth={6}
                strokeDasharray={[arc.length, ROUND]}
                strokeDashoffset={-arc.from}
                transform="rotate(-90)"
              />
            ))
          )}
          {on ? <Circle r={BOX / 2 - 1} fill="none" stroke={p.ink} strokeWidth={1.6} /> : null}
        </Svg>
        <Text maxFontSizeMultiplier={1.1} style={[type.footnote, on ? ui.strong : ui.medium, figures, { color: p.ink }]}>
          {date.getDate()}
        </Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  list: { flexGrow: 0 },
  week: { flexDirection: 'row', paddingHorizontal: space.md },
  day: { flex: 1, alignItems: 'center' },
  ring: { alignItems: 'center', justifyContent: 'center' },
});
