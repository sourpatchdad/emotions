import React, { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getLocales } from 'expo-localization';
import { feelingsOf, type CheckIn } from '../../domain/checkIn';
import { dayKey, dayKeyOfIso, monthCells, weekStartFor, weekdayInitials, type MonthRef } from '../../domain/dates';
import { FAMILIES, familyOf } from '../../domain/vocabulary';
import { upperFirst, useLang } from '../../i18n/useLang';
import { figures, space, type, usePalette } from '../../theme';
import { ChevronLeft, ChevronRight } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { IconButton } from '../../ui/ScreenHeader';
import { feelingColor } from '../wheel/wheelColors';
import MonthTile from './MonthTile';

type Props = {
  checkIns: readonly CheckIn[];
  month: MonthRef;
  today: string;
  /** The day the list is narrowed to. */
  selected: string | null;
  onMonth: (month: MonthRef) => void;
  onSelect: (day: string) => void;
};

type Day = { count: number; families: Set<string> };

const NONE: readonly string[] = [];

/** A month at a glance: which days have something recorded, in the colors of what was named. */
function MonthCalendar({ checkIns, month, today, selected, onMonth, onSelect }: Props) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const weekStart = weekStartFor(lang, getLocales()[0]?.regionCode);

  const days = useMemo(() => {
    const all = new Map<string, Day>();
    for (const c of checkIns) {
      const key = dayKeyOfIso(c.createdAt);
      const day = all.get(key) ?? { count: 0, families: new Set() };
      day.count += 1;
      for (const id of feelingsOf(c)) {
        const family = familyOf(id);
        if (family) day.families.add(family.id);
      }
      all.set(key, day);
    }
    return all;
  }, [checkIns]);

  const cells = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' });
    return monthCells(month, weekStart).map((date) => {
      if (!date) return null;
      const key = dayKey(date);
      const day = days.get(key);
      // In the order of the wheel, so a day never reads as a ranking.
      const families = day ? FAMILIES.filter((f) => day.families.has(f.id)) : [];
      const parts = [fmt.format(date), day ? t('journal.count', { count: day.count }) : t('journal.dayEmpty'), ...families.map((f) => f.name[lang])];
      return {
        key,
        day: date.getDate(),
        recorded: !!day,
        colors: families.length > 0 ? families.flatMap((f) => feelingColor(f.id) ?? []) : NONE,
        label: parts.join(', '),
      };
    });
  }, [month, weekStart, days, locale, lang, t]);

  const name = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(month.year, month.month, 1));
  const [year, thisMonth] = today.split('-').map(Number);
  const now = { year, month: thisMonth - 1 };
  const isNow = now.year === month.year && now.month === month.month;
  const page = (by: number) => {
    const d = new Date(month.year, month.month + by, 1);
    onMonth({ year: d.getFullYear(), month: d.getMonth() });
  };

  return (
    <View>
      <View style={styles.header}>
        <Text accessibilityRole="header" aria-level={2} accessibilityLiveRegion="polite" style={[type.headline, figures, styles.name, { color: p.ink }]}>
          {upperFirst(name, locale)}
        </Text>
        {isNow ? null : <PillButton variant="text" label={t('journal.today')} onPress={() => onMonth(now)} />}
        <IconButton label={t('journal.previousMonth')} onPress={() => page(-1)}>
          <ChevronLeft size={16} color={p.ink} />
        </IconButton>
        <IconButton label={t('journal.nextMonth')} onPress={() => page(1)}>
          <ChevronRight size={16} color={p.ink} />
        </IconButton>
      </View>
      <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
        {weekdayInitials(locale, weekStart).map((w, i) => (
          <Text key={i} style={[type.caption, styles.weekday, { color: p.inkSoft }]}>
            {w}
          </Text>
        ))}
      </View>
      <View style={styles.row}>
        {cells.map((c, i) =>
          c ? (
            <MonthTile
              key={c.key}
              dayKey={c.key}
              day={c.day}
              label={c.label}
              colors={c.colors}
              recorded={c.recorded}
              selected={c.key === selected}
              isToday={c.key === today}
              isFuture={c.key > today}
              onSelect={onSelect}
            />
          ) : (
            <View key={`pad-${i}`} style={styles.weekday} />
          ),
        )}
      </View>
    </View>
  );
}

export default memo(MonthCalendar);

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', paddingBottom: space.xs },
});
