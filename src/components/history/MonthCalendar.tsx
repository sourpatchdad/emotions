import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { ChevronLeft, ChevronRight } from '../ui/Icons';
import { useTranslation } from 'react-i18next';
import { HIT, figures, motion, radius, space, type, ui, type Palette } from '../../theme';
import MonthTile, { type Band } from './MonthTile';
import type { CalendarLayout } from './calendarLayout';
import { dayKey, keyToDate, monthCells, sameMonth, weekRange, weekdayInitials, type MonthRef } from './dates';
import { useFadeOnChange } from '../ui/useFadeOnChange';
import { useReduceMotion } from '../ui/useReduceMotion';

const DOT = 6;
const NUMERAL = 34;
/** Smallest day a thumb should have to hit: 44 pt on iOS, 48 dp on Android. */
export const CELL_MIN = Platform.select({ ios: 44, default: 48 });
const NO_DOTS: string[] = [];
const NO_BANDS: Band[] = [];

export type MonthCalendarProps = {
  palette: Palette;
  locale: string;
  weekStart: 0 | 1;
  month: MonthRef;
  todayKey: string;
  selectedKey: string;
  layout: CalendarLayout;
  /** False shows one week (the selected day's) with dots, true the whole month in color. */
  expanded: boolean;
  /** Dot colors per day key, most recent check-in first, at most three. */
  dotsByDay: Map<string, string[]>;
  /** The feelings named each day of the month, in wheel order. */
  bandsByDay: Map<string, Band[]>;
  /**
   * What the squares show when the month is narrowed to a person or place. The spoken labels
   * keep the whole day, so a day is never said to be empty when it is not.
   */
  narrowed: { bandsByDay: Map<string, Band[]>; countByDay: Map<string, number> } | null;
  /** Shows only the days that hold this core emotion. */
  highlight: string | null;
  /** Check-in counts per day key, for accessibility labels. */
  countByDay: Map<string, number>;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onSelect: (key: string) => void;
};

type Cell = { key: string; day: number; date: Date } | null;

type DayCellProps = {
  palette: Palette;
  dayKeyValue: string;
  day: number;
  label: string;
  selected: boolean;
  isToday: boolean;
  dots: string[];
  onSelect: (key: string) => void;
};

const DayCell = memo(function DayCell({
  palette: p,
  dayKeyValue,
  day,
  label,
  selected,
  isToday,
  dots,
  onSelect,
}: DayCellProps) {
  const strong = selected || isToday;
  return (
    <Pressable
      onPress={() => onSelect(dayKeyValue)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={styles.cell}
    >
      <View
        style={[
          styles.numeral,
          selected && { backgroundColor: p.surface, borderColor: p.ink, borderWidth: 1.5 },
        ]}
      >
        <Text style={[type.callout, strong && ui.strong, figures, { color: p.ink }]}>{day}</Text>
        {isToday && !selected && <View style={[styles.todayBar, { backgroundColor: p.ink }]} />}
      </View>
      <View style={styles.dots}>
        {dots.map((c, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: c }]} />
        ))}
      </View>
    </Pressable>
  );
});

type WeekRowProps = {
  palette: Palette;
  week: Cell[];
  labels: string[];
  /** The selected day key when it falls in this week, else null. */
  selectedKey: string | null;
  /** Today's key when it falls in this week, else null. */
  todayKey: string | null;
  dotsByDay: Map<string, string[]>;
  onSelect: (key: string) => void;
};

const WeekRow = memo(function WeekRow({
  palette,
  week,
  labels,
  selectedKey,
  todayKey,
  dotsByDay,
  onSelect,
}: WeekRowProps) {
  return (
    <View style={styles.row}>
      {week.map((c, i) =>
        c ? (
          <DayCell
            key={c.key}
            palette={palette}
            dayKeyValue={c.key}
            day={c.day}
            label={labels[i]}
            selected={c.key === selectedKey}
            isToday={c.key === todayKey}
            dots={dotsByDay.get(c.key) ?? NO_DOTS}
            onSelect={onSelect}
          />
        ) : (
          <View key={`pad-${i}`} style={styles.cell} />
        ),
      )}
    </View>
  );
});

/**
 * Animates its own height to whatever its content measures, so expanding the week strip to the
 * month grid (and back) eases instead of jumping. Layout work only, and only on toggle or month
 * change, never on scroll. With Reduce Motion the height lands at once.
 */
function EasedHeight({ children }: { children: React.ReactNode }) {
  const reduce = useReduceMotion();
  const height = useRef(new Animated.Value(0)).current;
  const measured = useRef<number | null>(null);
  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const next = e.nativeEvent.layout.height;
      const first = measured.current == null;
      if (measured.current === next) return;
      measured.current = next;
      height.stopAnimation();
      if (first || reduce) {
        height.setValue(next);
        return;
      }
      Animated.timing(height, {
        toValue: next,
        duration: motion.base,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }).start();
    },
    [height, reduce],
  );
  useEffect(() => () => height.stopAnimation(), [height]);
  return (
    <Animated.View style={[styles.clip, measured.current != null && { height }]}>
      <View onLayout={onLayout}>{children}</View>
    </Animated.View>
  );
}

function MonthCalendar(props: MonthCalendarProps) {
  const {
    palette: p, locale, weekStart, month, todayKey, selectedKey, layout, expanded, dotsByDay, bandsByDay, highlight,
    narrowed, countByDay, onSelect,
  } = props;
  const { t } = useTranslation();

  const monthLabel = useMemo(() => {
    const raw = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
      new Date(month.year, month.month, 1),
    );
    // Spanish month names are lowercase mid-sentence; a heading starts with a capital.
    return raw.charAt(0).toLocaleUpperCase(locale) + raw.slice(1);
  }, [locale, month.year, month.month]);

  const initials = useMemo(() => weekdayInitials(locale, weekStart), [locale, weekStart]);

  // The week strip follows the selected day; it may cross into the next or previous month.
  const weekStartKey = dayKey(weekRange(keyToDate(selectedKey), weekStart).start);

  // The grid depends only on the month (or week) and the week start; selection within it never rebuilds it.
  const weeks = useMemo(() => {
    if (!expanded) {
      const start = keyToDate(weekStartKey);
      const row: Cell[] = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        return { key: dayKey(d), day: d.getDate(), date: d };
      });
      return [row];
    }
    const cells: Cell[] = monthCells(month, weekStart).map((d) =>
      d ? { key: dayKey(d), day: d.getDate(), date: d } : null,
    );
    const out: Cell[][] = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
    // month is a fresh object per navigation; year and month identify it.
  }, [expanded, weekStartKey, month.year, month.month, weekStart]);

  // Accessibility labels change with the check-in day set, not with selection.
  const labels = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' });
    return weeks.map((week) =>
      week.map((c) => {
        if (!c) return '';
        const date = fmt.format(c.date);
        const count = countByDay.get(c.key) ?? 0;
        if (count === 0) return t('a11y.dayEmpty', { date });
        const label = t('a11y.dayWithCheckIns', { date, count });
        // The month grid shows feelings as color, so it says their names too.
        const names = expanded ? bandsByDay.get(c.key)?.map((b) => b.name) : null;
        return names?.length ? `${label}, ${names.join(', ')}` : label;
      }),
    );
  }, [weeks, locale, countByDay, expanded, bandsByDay, t]);

  const [ty, tm] = todayKey.split('-').map(Number);
  const showsToday = expanded
    ? sameMonth(month, { year: ty, month: tm - 1 })
    : weeks[0].some((c) => c?.key === todayKey);
  const gridOpacity = useFadeOnChange(expanded ? `m:${month.year}-${month.month}` : `w:${weekStartKey}`);

  // On a narrow phone the columns reach past the text, so each day keeps a full touch target.
  const bleed = { marginHorizontal: -layout.bleed };

  const inWeek = (week: Cell[], key: string) => (week.some((c) => c?.key === key) ? key : null);

  return (
    <View>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[type.headline, figures, styles.monthName, { color: p.ink }]}>
          {monthLabel}
        </Text>
        {!showsToday && (
          <Pressable
            onPress={props.onToday}
            accessibilityRole="button"
            style={({ pressed }) => [styles.todayButton, pressed && styles.pressed]}
          >
            <Text style={[type.callout, ui.strong, { color: p.ink }]}>{t('history.today')}</Text>
          </Pressable>
        )}
        <Pressable
          onPress={props.onPrev}
          accessibilityRole="button"
          accessibilityLabel={t(expanded ? 'history.previousMonth' : 'history.previousWeek')}
          style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
        >
          <ChevronLeft size={16} color={p.ink} />
        </Pressable>
        <Pressable
          onPress={props.onNext}
          accessibilityRole="button"
          accessibilityLabel={t(expanded ? 'history.nextMonth' : 'history.nextWeek')}
          style={({ pressed }) => [styles.navButton, styles.navLast, pressed && styles.pressed]}
        >
          <ChevronRight size={16} color={p.ink} />
        </Pressable>
      </View>

      <View style={[styles.row, bleed]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {initials.map((w, i) => (
          <View key={i} style={styles.weekday}>
            <Text style={[type.caption, { color: p.inkSoft }]}>{w}</Text>
          </View>
        ))}
      </View>

      <View style={bleed}>
      <EasedHeight>
        <Animated.View style={{ opacity: gridOpacity }}>
          {expanded
            ? weeks.map((week, wi) => (
                <View key={wi} style={styles.row}>
                  {week.map((c, i) =>
                    c ? (
                      <MonthTile
                        key={c.key}
                        palette={p}
                        dayKeyValue={c.key}
                        day={c.day}
                        label={labels[wi][i]}
                        height={layout.tile}
                        isToday={c.key === todayKey}
                        isFuture={c.key > todayKey}
                        checkIns={(narrowed?.countByDay ?? countByDay).get(c.key) ?? 0}
                        bands={(narrowed?.bandsByDay ?? bandsByDay).get(c.key) ?? NO_BANDS}
                        highlight={highlight}
                        onSelect={onSelect}
                      />
                    ) : (
                      <View key={`pad-${i}`} style={styles.cell} />
                    ),
                  )}
                </View>
              ))
            : weeks.map((week, wi) => (
                <WeekRow
                  key={wi}
                  palette={p}
                  week={week}
                  labels={labels[wi]}
                  selectedKey={inWeek(week, selectedKey)}
                  todayKey={inWeek(week, todayKey)}
                  dotsByDay={dotsByDay}
                  onSelect={onSelect}
                />
              ))}
        </Animated.View>
      </EasedHeight>
      </View>
    </View>
  );
}

export default memo(MonthCalendar);

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: space.xs,
  },
  monthName: {
    flex: 1,
  },
  todayButton: {
    minHeight: HIT,
    paddingHorizontal: space.md,
    justifyContent: 'center',
  },
  navButton: {
    width: HIT,
    height: HIT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Centers the last chevron under the gear above it.
  navLast: { marginRight: -space.md },
  pressed: { opacity: 0.5 },
  clip: { overflow: 'hidden' },
  row: { flexDirection: 'row' },
  weekday: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    paddingTop: space.xs,
    paddingBottom: space.sm,
  },
  cell: {
    width: `${100 / 7}%`,
    minHeight: CELL_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 1,
  },
  numeral: {
    minWidth: NUMERAL,
    minHeight: NUMERAL,
    paddingHorizontal: space.xs,
    borderRadius: radius.control,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBar: {
    position: 'absolute',
    bottom: 4,
    width: 12,
    height: 2,
    borderRadius: 1,
  },
  dots: {
    flexDirection: 'row',
    height: DOT,
    marginTop: 1,
    gap: 3,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
});
