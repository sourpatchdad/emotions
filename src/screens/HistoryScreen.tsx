import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Animated, Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useCheckIns } from '../db';
import type { CheckIn } from '../db/types';
import { labelFor } from '../data/lookup';
import { formatCheckInsForShare } from '../share/formatCheckIns';
import { radius, space, type, usePalette } from '../theme';
import { PillButton } from '../components/ui/PillButton';
import CheckInRow from '../components/history/CheckInRow';
import MonthCalendar from '../components/history/MonthCalendar';
import { coreColor } from '../components/history/coreColor';
import { useFadeOnChange } from '../components/ui/useFadeOnChange';
import {
  addMonths,
  dayKey,
  dayKeyOfIso,
  keyToDate,
  monthOf,
  weekRange,
  weekStartFor,
  type Lang,
} from '../components/history/dates';

const MAX_DOTS = 3;
const NO_CHECK_INS: CheckIn[] = [];
const IOS = Platform.OS === 'ios';

export default function HistoryScreen() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const lang: Lang = (i18n.language ?? 'en').startsWith('es') ? 'es' : 'en';
  const locale = lang;
  const weekStart = weekStartFor(lang);
  const { ready, error, checkIns, remove } = useCheckIns();

  const todayKey = dayKey(new Date());
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [month, setMonth] = useState(() => monthOf(new Date()));

  // One pass over the history: check-ins per local day, newest first (the
  // store already sorts newest first, and grouping keeps that order).
  const byDay = useMemo(() => {
    const map = new Map<string, CheckIn[]>();
    for (const c of checkIns) {
      const k = dayKeyOfIso(c.createdAt);
      const list = map.get(k);
      if (list) list.push(c);
      else map.set(k, [c]);
    }
    return map;
  }, [checkIns]);

  const { dotsByDay, countByDay } = useMemo(() => {
    const dots = new Map<string, string[]>();
    const counts = new Map<string, number>();
    byDay.forEach((list, k) => {
      counts.set(k, list.length);
      const colors: string[] = [];
      for (const c of list) {
        if (colors.length >= MAX_DOTS) break;
        const first = c.entries[0];
        const color = first ? coreColor(first.coreId, p.scheme) : null;
        if (color) colors.push(color);
      }
      dots.set(k, colors);
    });
    return { dotsByDay: dots, countByDay: counts };
  }, [byDay, p.scheme]);

  const selectedDate = useMemo(() => keyToDate(selectedKey), [selectedKey]);
  const dayList = byDay.get(selectedKey) ?? NO_CHECK_INS;
  const dayOpacity = useFadeOnChange(selectedKey);

  const week = weekRange(selectedDate, weekStart);
  const weekStartKey = dayKey(week.start);
  const weekEndKey = dayKey(week.end);
  // Day keys sort lexically, so a string range check is a date range check.
  const weekList = useMemo(
    () =>
      checkIns.filter((c) => {
        const k = dayKeyOfIso(c.createdAt);
        return k >= weekStartKey && k <= weekEndKey;
      }),
    [checkIns, weekStartKey, weekEndKey],
  );

  const timeFmt = useMemo(() => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }), [locale]);
  const dayHeadingFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }),
    [locale],
  );
  const shortFmt = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' }), [locale]);

  const dayHeadingRaw = dayHeadingFmt.format(selectedDate);
  const dayHeading = dayHeadingRaw.charAt(0).toLocaleUpperCase(locale) + dayHeadingRaw.slice(1);

  const share = useCallback(
    async (list: CheckIn[], rangeLabel: string) => {
      const message = formatCheckInsForShare(list, { rangeLabel, lang, t, labelFor, locale });
      try {
        await Share.share({ message });
      } catch {
        // The person dismissed the sheet or the OS refused; nothing to recover.
      }
    },
    [lang, locale, t],
  );

  const shareDay = () => share(dayList, dayHeadingFmt.format(selectedDate));
  const shareWeek = () =>
    share(
      weekList,
      t('history.weekRange', { start: shortFmt.format(week.start), end: shortFmt.format(week.end) }),
    );

  const requestDelete = useCallback(
    (c: CheckIn) => {
      Alert.alert(t('history.deleteTitle'), t('history.deleteBody'), [
        { text: t('history.cancel'), style: 'cancel' },
        {
          text: t('history.delete'),
          style: 'destructive',
          onPress: () => {
            remove(c.id).catch(() => {
              // The row stays in place when removal fails; the store reports errors via `error`.
            });
          },
        },
      ]);
    },
    [remove, t],
  );

  const selectDay = useCallback((k: string) => setSelectedKey(k), []);
  const goPrev = useCallback(() => setMonth((m) => addMonths(m, -1)), []);
  const goNext = useCallback(() => setMonth((m) => addMonths(m, 1)), []);
  const goToday = useCallback(() => {
    const now = new Date();
    setMonth(monthOf(now));
    setSelectedKey(dayKey(now));
  }, []);

  let body: React.ReactNode = null;
  if (error) {
    body = <Text style={[type.callout, { color: p.inkSoft }]}>{error.message}</Text>;
  } else if (!ready) {
    body = null;
  } else if (checkIns.length === 0) {
    body = (
      <View style={styles.empty}>
        <Text style={[type.headline, { color: p.ink }]}>{t('history.empty')}</Text>
        <Text style={[type.callout, { color: p.inkSoft }]}>{t('history.emptyHint')}</Text>
      </View>
    );
  } else {
    body = (
      <Animated.View style={{ opacity: dayOpacity }}>
        <View style={styles.dayHeader}>
          <Text accessibilityRole="header" style={[type.headline, styles.flex, { color: p.ink }]}>
            {dayHeading}
          </Text>
          {dayList.length > 0 && (
            <Text style={[type.footnote, { color: p.inkSoft }]}>
              {t('history.checkInCount', { count: dayList.length })}
            </Text>
          )}
        </View>

        {dayList.length === 0 ? (
          <Text style={[type.callout, { color: p.inkSoft }]}>{t('history.emptyDay')}</Text>
        ) : (
          <View style={[styles.list, { backgroundColor: p.surface }]}>
            {dayList.map((c, i) => (
              <View
                key={c.id}
                style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.hair }}
              >
                <CheckInRow checkIn={c} palette={p} lang={lang} timeFmt={timeFmt} onRequestDelete={requestDelete} />
              </View>
            ))}
          </View>
        )}

        {(dayList.length > 0 || weekList.length > 0) && (
          <View style={styles.shareRow}>
            {dayList.length > 0 && <PillButton variant="outline" label={t('history.shareDay')} onPress={shareDay} />}
            {weekList.length > 0 && <PillButton variant="outline" label={t('history.shareWeek')} onPress={shareWeek} />}
          </View>
        )}
      </Animated.View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: p.bg }}
      // iOS adds the top safe area itself; Android needs it as padding. The
      // tab bar below owns the bottom safe area on both.
      contentInsetAdjustmentBehavior={IOS ? 'automatic' : undefined}
      showsVerticalScrollIndicator
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: (IOS ? 0 : insets.top) + space.lg,
          paddingBottom: space.xxl,
          paddingLeft: insets.left + space.lg,
          paddingRight: insets.right + space.lg,
        },
      ]}
    >
      <View style={styles.column}>
        <Text accessibilityRole="header" style={[type.display, { color: p.ink }]}>
          {t('history.title')}
        </Text>
        <Text style={[type.footnote, styles.privacy, { color: p.inkSoft }]}>{t('history.privacy')}</Text>

        <MonthCalendar
          palette={p}
          locale={locale}
          weekStart={weekStart}
          month={month}
          todayKey={todayKey}
          selectedKey={selectedKey}
          dotsByDay={dotsByDay}
          countByDay={countByDay}
          onPrev={goPrev}
          onNext={goNext}
          onToday={goToday}
          onSelect={selectDay}
        />

        <View style={styles.body}>{body}</View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center' },
  column: { width: '100%', maxWidth: 560 },
  privacy: { marginTop: space.xs, marginBottom: space.xl },
  body: { marginTop: space.xl },
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  empty: { gap: space.xs },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.sm,
    marginBottom: space.md,
  },
  list: {
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  shareRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    marginTop: space.lg,
  },
});
