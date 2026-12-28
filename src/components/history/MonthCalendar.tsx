import React, { memo, useMemo } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from '../ui/Icons';
import { useTranslation } from 'react-i18next';
import { HIT, radius, space, type, ui, type Palette } from '../../theme';
import { dayKey, monthCells, sameMonth, weekdayInitials, type MonthRef } from './dates';
import { useFadeOnChange } from '../ui/useFadeOnChange';

const DOT = 6;
const NUMERAL = 34;
const CELL_MIN = Platform.select({ ios: 44, default: 48 });
const NO_DOTS: string[] = [];


export type MonthCalendarProps = {
  palette: Palette;
  locale: string;
  weekStart: 0 | 1;
  month: MonthRef;
  todayKey: string;
  selectedKey: string;
  /** Dot colors per day key, most recent check-in first, at most three. */
  dotsByDay: Map<string, string[]>;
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
        <Text style={[type.callout, strong && ui.semibold, styles.tabular, { color: p.ink }]}>{day}</Text>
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

function MonthCalendar(props: MonthCalendarProps) {
  const { palette: p, locale, weekStart, month, todayKey, selectedKey, dotsByDay, countByDay, onSelect } = props;
  const { t } = useTranslation();

  const monthLabel = useMemo(() => {
    const raw = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
      new Date(month.year, month.month, 1),
    );
    // Spanish month names are lowercase mid-sentence; a heading starts with a capital.
    return raw.charAt(0).toLocaleUpperCase(locale) + raw.slice(1);
  }, [locale, month.year, month.month]);

  const initials = useMemo(() => weekdayInitials(locale, weekStart), [locale, weekStart]);

  // The grid depends only on the month and the week start; selection never rebuilds it.
  const weeks = useMemo(() => {
    const cells: Cell[] = monthCells(month, weekStart).map((d) =>
      d ? { key: dayKey(d), day: d.getDate(), date: d } : null,
    );
    const out: Cell[][] = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
    // month is a fresh object per navigation; year and month identify it.
  }, [month.year, month.month, weekStart]);

  // Accessibility labels change with the check-in day set, not with selection.
  const labels = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' });
    return weeks.map((week) =>
      week.map((c) => {
        if (!c) return '';
        const date = fmt.format(c.date);
        const count = countByDay.get(c.key) ?? 0;
        return count > 0 ? t('a11y.dayWithCheckIns', { date, count }) : t('a11y.dayEmpty', { date });
      }),
    );
  }, [weeks, locale, countByDay, t]);

  const [ty, tm] = todayKey.split('-').map(Number);
  const onCurrentMonth = sameMonth(month, { year: ty, month: tm - 1 });
  const gridOpacity = useFadeOnChange(`${month.year}-${month.month}`);

  const inWeek = (week: Cell[], key: string) => (week.some((c) => c?.key === key) ? key : null);

  return (
    <View>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[type.headline, styles.monthName, { color: p.ink }]}>
          {monthLabel}
        </Text>
        {!onCurrentMonth && (
          <Pressable
            onPress={props.onToday}
            accessibilityRole="button"
            style={({ pressed }) => [styles.todayButton, pressed && styles.pressed]}
          >
            <Text style={[type.callout, ui.semibold, { color: p.ink }]}>{t('history.today')}</Text>
          </Pressable>
        )}
        <Pressable
          onPress={props.onPrev}
          accessibilityRole="button"
          accessibilityLabel={t('history.previousMonth')}
          style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
        >
          <ChevronLeft size={16} color={p.ink} />
        </Pressable>
        <Pressable
          onPress={props.onNext}
          accessibilityRole="button"
          accessibilityLabel={t('history.nextMonth')}
          style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
        >
          <ChevronRight size={16} color={p.ink} />
        </Pressable>
      </View>

      <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {initials.map((w, i) => (
          <View key={i} style={styles.weekday}>
            <Text style={[type.caption, { color: p.inkSoft }]}>{w}</Text>
          </View>
        ))}
      </View>

      <Animated.View style={{ opacity: gridOpacity }}>
        {weeks.map((week, wi) => (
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
    </View>
  );
}

export default memo(MonthCalendar);

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: space.sm,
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
  pressed: { opacity: 0.5 },
  row: { flexDirection: 'row' },
  weekday: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    paddingVertical: space.xs,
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
  tabular: { fontVariant: ['tabular-nums'] },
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
