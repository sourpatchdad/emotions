import React, { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getLocales } from 'expo-localization';
import type { CheckIn } from '../../domain/checkIn';
import { dayKey, dayKeyOfIso, keyToDate, shiftDays, weekRange, weekStartFor, type Lang } from '../../domain/dates';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst, useLang } from '../../i18n/useLang';
import { figures, HIT, HIT_CLOSE, radius, space, type, usePalette } from '../../theme';
import { ChoicePill } from '../../ui/ChoicePill';
import { ChevronLeft, ChevronRight } from '../../ui/Icons';
import { IconButton } from '../../ui/ScreenHeader';
import { Tap } from '../../ui/Tap';
import { useFrame } from '../../ui/layout';
import { Fade } from '../../ui/Fade';
import { Unfold } from '../../ui/Unfold';
import { blend } from '../../ui/blend';
import { useTurn } from '../../ui/ease';

type Props = {
  /** What the days are marked from. */
  checkIns: readonly CheckIn[];
  /** Any day of the week on show. */
  week: string;
  today: string;
  /** The day the list is narrowed to. */
  selected: string | null;
  onWeek: (day: string) => void;
  onSelect: (day: string) => void;
};

/** The first and last day of the week that holds `day`, in the person's own region. */
export function weekOf(day: string, lang: Lang): { from: string; to: string } {
  const { start, end } = weekRange(keyToDate(day), weekStartFor(lang, getLocales()[0]?.regionCode));
  return { from: dayKey(start), to: dayKey(end) };
}

/** One week of the journal, to find a day by. What was felt over a month is in Patterns. The name of the month opens the others. */
function WeekStrip({ checkIns, week, today, selected, onWeek, onSelect }: Props) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const [choosing, setChoosing] = useState(false);
  const { from, to } = weekOf(week, lang);
  const shown = useTurn(from);
  // Seven days and the gaps between them. On the narrowest phones they reach into the edges of the page, so a finger still finds each.
  const tight = useFrame().width < 7 * HIT_CLOSE + 2 * space.md + 2 * space.xs;

  const { counts, months, first } = useMemo(() => {
    const all = new Map<string, number>();
    // The last day with a check-in in each month. The months read as on a calendar, the oldest first.
    const last = new Map<string, string>();
    const keys = checkIns.map((c) => dayKeyOfIso(c.createdAt)).sort().reverse();
    for (const key of keys) {
      all.set(key, (all.get(key) ?? 0) + 1);
      if (!last.has(key.slice(0, 7))) last.set(key.slice(0, 7), key);
    }
    return { counts: all, months: [...last].reverse(), first: keys[keys.length - 1] ?? today };
  }, [checkIns, today]);

  const fmt = useMemo(
    () => ({
      long: dayFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }),
      short: dayFormat(locale, { weekday: 'short' }),
      month: new Intl.DateTimeFormat(locale, { month: 'long' }),
      year: dayFormat(locale, { month: 'long', year: 'numeric' }),
    }),
    [locale],
  );
  // A week in two months goes by the one with more of its days.
  const middle = shiftDays(from, 3);

  return (
    <View>
      <View style={styles.header}>
        <Tap accessibilityRole="button" accessibilityLabel={`${upperFirst(fmt.year.format(keyToDate(middle)), locale)}. ${t('journal.chooseMonth')}`} accessibilityState={{ expanded: choosing }} onPress={() => setChoosing(!choosing)} style={({ pressed }) => [styles.name, pressed && styles.pressed]}>
          <Text accessibilityLiveRegion="polite" style={[type.headline, figures, { color: p.ink }]}>
            {upperFirst(fmt.year.format(keyToDate(middle)), locale)}
          </Text>
          <View style={{ transform: [{ rotate: choosing ? '-90deg' : '90deg' }] }}>
            <ChevronRight size={14} color={p.ink} />
          </View>
        </Tap>
        <IconButton label={t('journal.previousWeek')} disabled={from <= first} onPress={() => onWeek(shiftDays(from, -7))}>
          <ChevronLeft size={16} color={p.ink} />
        </IconButton>
        <IconButton label={t('journal.nextWeek')} disabled={to >= today} onPress={() => onWeek(shiftDays(from, 7))}>
          <ChevronRight size={16} color={p.ink} />
        </IconButton>
      </View>
      <Unfold open={choosing}>
        <View style={styles.months}>
          {months.map(([key, day]) => (
            <ChoicePill
              key={key}
              label={upperFirst((key.slice(0, 4) === today.slice(0, 4) ? fmt.month : fmt.year).format(keyToDate(`${key}-01`)), locale)}
              selected={key === middle.slice(0, 7)}
              onPress={() => {
                blend(() => {
                  setChoosing(false);
                  onWeek(day);
                });
              }}
            />
          ))}
        </View>
      </Unfold>
      <Fade turn={shown} style={[styles.days, tight && styles.tight]}>
        {Array.from({ length: 7 }, (_, i) => shiftDays(from, i)).map((key) => {
          const count = counts.get(key), future = key > today, on = key === selected, ink = count ? p.ink : p.inkSoft;
          return (
            <Tap
              key={key}
              accessibilityRole="button"
              accessibilityLabel={`${fmt.long.format(keyToDate(key))}, ${count ? t('journal.count', { count }) : t('journal.dayEmpty')}`}
              accessibilityState={{ selected: on, disabled: future }}
              disabled={future}
              onPress={() => onSelect(key)}
              hitSlop={{ left: space.xs / 2, right: space.xs / 2 }}
              style={({ pressed }) => [styles.day, { backgroundColor: count ? p.surface : 'transparent' }, future && styles.future, pressed && styles.pressed]}
            >
              <Text maxFontSizeMultiplier={1.3} style={[type.caption, { color: ink }]}>{upperFirst(fmt.short.format(keyToDate(key)), locale)}</Text>
              <Text maxFontSizeMultiplier={1.3} style={[type.headline, figures, { color: ink }]}>{Number(key.slice(8))}</Text>
              {on || key === today ? <View style={[styles.outline, { borderColor: p.ink, borderWidth: on ? 2 : 1 }]} /> : null}
            </Tap>
          );
        })}
      </Fade>
    </View>
  );
}

export default memo(WeekStrip);

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  // In line with the page's title and the list.
  name: { flex: 1, minHeight: HIT, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.xs },
  months: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingHorizontal: space.xs, paddingBottom: space.md },
  days: { flexDirection: 'row', gap: space.xs, paddingHorizontal: space.xs },
  tight: { marginHorizontal: -space.xs, paddingHorizontal: 0 },
  day: { flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', borderRadius: radius.card },
  outline: { ...StyleSheet.absoluteFill, borderRadius: radius.card, pointerEvents: 'none' },
  future: { opacity: 0.5 },
  pressed: { opacity: 0.6 },
});
