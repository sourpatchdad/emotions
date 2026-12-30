import React, { memo, useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { EMOTIONS } from '../../domain/vocabulary/emotions';
import { figures, space, type, ui, usePalette, type Palette } from '../../theme';
import { DayRing, RING_BOX } from '../journal/DayRing';
import { coreColor } from '../journal/coreColor';
import { keyToDate, shiftDays, weekdayInitials } from '../journal/dates';
import { Tap } from '../../ui/Tap';

/** How far back the week can be swiped. History goes further. */
const WEEKS = 104;
/** Weeks filled in on each side of the one on screen. The rest hold their place, empty. */
const NEAR = 2;
/** For this long after the list is sent to a week, only a finger may move it. */
const HOLD = 500;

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

/** One week of days, each with a soft ring in the colors of what was felt. Swipe for earlier weeks. */
export function WeekRings({ width, thisWeek, today, selected, week, onWeek, onSelect, byDay, picking, locale, weekStart }: Props) {
  const p = usePalette();
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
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
  const page = useRef(-1);
  const heldUntil = useRef(0);
  /** Where a new list starts on a phone. A browser takes no starting place, so it is sent there below. */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const start = useMemo(() => ({ x: width * index, y: 0 }), [thisWeek]);
  const listed = useRef('');
  useLayoutEffect(() => {
    const which = `${thisWeek} ${width}`;
    if (page.current === index && listed.current === which) return;
    page.current = index;
    listed.current = which;
    heldUntil.current = Date.now() + HOLD;
    list.current?.scrollTo({ x: width * index, animated: false });
  }, [index, width, thisWeek]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      // A hidden tab has no width, and nobody is swiping it.
      if (!e.nativeEvent.layoutMeasurement.width) return;
      const i = Math.round(e.nativeEvent.contentOffset.x / width);
      if (i === page.current || !weeks[i]) return;
      if (Date.now() < heldUntil.current) {
        list.current?.scrollTo({ x: width * page.current, animated: false });
        return;
      }
      page.current = i;
      onWeek(weeks[i]);
    },
    [onWeek, weeks, width],
  );

  const key = picking.join();
  // On the narrowest phones the rings shrink a little, so neighbors never touch.
  const box = Math.min(RING_BOX, Math.floor((width - space.md * 2) / 7));
  return (
    // Every week keeps its place in the list, filled in or not. Safari on some iPhones remembers which
    // page it is on by counting them, so a list that adds and drops pages slides away on its own.
    <ScrollView
      // A new week starts a new list. Handed to the old one, a browser scrolls to keep last week in
      // view, which reads as a swipe.
      key={thisWeek}
      ref={list}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      contentOffset={start}
      onTouchStart={() => {
        heldUntil.current = 0;
      }}
      onScroll={onScroll}
      scrollEventThrottle={32}
      style={styles.list}
    >
      {weeks.map((first, w) => (
        <View key={first} style={[styles.week, { width }]}>
          {Math.abs(w - index) <= NEAR
            ? initials.map((initial, i) => {
                const day = shiftDays(first, i);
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
              })
            : null}
        </View>
      ))}
    </ScrollView>
  );
}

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
  const named = [...(feelings?.cores ?? []), ...(picking ? picking.split(',') : [])].join();
  // In the wheel's order, each as long as its share of the day.
  const bands = useMemo(() => {
    const cores = named.split(',');
    return EMOTIONS.map((e) => ({
      color: coreColor(e.id, p.scheme) ?? p.inkFaint,
      count: cores.filter((c) => c === e.id).length,
    })).filter((b) => b.count > 0);
  }, [named, p]);
  const checkIns = feelings?.checkIns ?? 0;
  const spoken = dayFmt.format(date);
  return (
    <Tap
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
        <DayRing palette={p} bands={bands} selected={on} future={future} size={box} />
        <Text maxFontSizeMultiplier={1.1} style={[type.footnote, on ? ui.strong : ui.medium, figures, { color: p.ink }]}>
          {date.getDate()}
        </Text>
      </View>
    </Tap>
  );
});

const styles = StyleSheet.create({
  list: { flexGrow: 0 },
  week: { flexDirection: 'row', paddingHorizontal: space.md },
  day: { flex: 1, alignItems: 'center' },
  ring: { alignItems: 'center', justifyContent: 'center' },
});
