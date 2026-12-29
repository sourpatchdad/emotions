import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
  Animated,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { localeTag } from '../i18n/locale';
import { SettingsSheet } from '../components/settings/SettingsSection';
import { GearIcon } from '../components/ui/Icons';
import { useCheckIns } from '../db';
import type { CheckIn } from '../db/types';
import { labelFor } from '../data/lookup';
import { formatCheckInsForShare } from '../share/formatCheckIns';
import { reportFilesSupported } from '../share/reportFile';
import { HIT, figures, space, type, ui, usePalette, type Palette } from '../theme';
import { PillButton } from '../components/ui/PillButton';
import { confirmDestructive, showMessage } from '../components/ui/dialog';
import { recentContext } from '../components/checkin/recentContext';
import CheckInList from '../components/history/CheckInList';
import { CheckInDetailSheet } from '../components/history/CheckInDetailSheet';
import { ShareSheet, type ShareScope } from '../components/history/ShareSheet';
import MonthCalendar, { CELL_MIN } from '../components/history/MonthCalendar';
import type { Band } from '../components/history/MonthTile';
import FeelingKey from '../components/history/FeelingKey';
import PeoplePlaces from '../components/history/PeoplePlaces';
import { isMentioned, mentions, type Mention } from '../components/history/mentions';
import DepthLegend from '../components/history/DepthLegend';
import { COLUMN_MAX, calendarLayout } from '../components/history/calendarLayout';
import ViewToggle, { type HistoryView } from '../components/history/ViewToggle';
import { coreColor } from '../components/history/coreColor';
import { coreCounts, monthGroups, mostNamed, type DayGroup } from '../components/history/monthSummary';
import { useFadeOnChange } from '../components/ui/useFadeOnChange';
import {
  dayKey,
  dayKeyOfIso,
  keyToDate,
  monthOf,
  shiftDays,
  shiftMonth,
  weekRange,
  weekStartFor,
  type Lang,
} from '../components/history/dates';

const MAX_DOTS = 3;
const NO_CHECK_INS: CheckIn[] = [];
const IOS = Platform.OS === 'ios';

// Tabs stay mounted overnight. Update at local midnight and after the OS resumes JS.
function useTodayKey() {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      const now = new Date();
      setToday(dayKey(now));
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      clearTimeout(timer);
      timer = setTimeout(refresh, midnight.getTime() - now.getTime());
    }
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
  return today;
}

type Props = {
  /** Opens the wheel to log a check-in for this day. */
  onAdd?: (day: string) => void;
  /** A day to show, such as the one a check-in was just saved to. A new object shows it again. */
  show?: { day: string } | null;
};

export default function HistoryScreen({ onAdd, show }: Props) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const lang: Lang = (i18n.language ?? 'en').startsWith('es') ? 'es' : 'en';
  const locale = localeTag(lang);
  const weekStart = weekStartFor(lang, getLocales()[0]?.regionCode);
  const { ready, error, checkIns, update, remove } = useCheckIns();

  const todayKey = useTodayKey();
  // Follow today by default, but leave an explicitly browsed date in place.
  const [browsedKey, setBrowsedKey] = useState<string | null>(null);
  const selectedKey = browsedKey ?? todayKey;
  const [view, setView] = useState<HistoryView>('day');
  const [openId, setOpenId] = useState<string | null>(null);
  // Day shows one week, so today's check-ins sit near the top. Month shows the whole grid.
  const expanded = view === 'month';
  // A core emotion picked in the key: the month grid shows only its days.
  const [picked, setPicked] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sharing, setSharing] = useState<ShareScope[] | null>(null);

  // One pass over the history: check-ins per local day, newest first (the
  // store already sorts newest first, and grouping keeps that order). One about
  // the whole day has no time to sort by, so it leads its day.
  const byDay = useMemo(() => {
    const map = new Map<string, CheckIn[]>();
    for (const c of checkIns) {
      const k = dayKeyOfIso(c.createdAt);
      const list = map.get(k);
      if (list) list.push(c);
      else map.set(k, [c]);
    }
    map.forEach((list) => list.sort((a, b) => Number(!!b.allDay) - Number(!!a.allDay)));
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
  const month = useMemo(() => monthOf(selectedDate), [selectedDate]);
  const dayList = byDay.get(selectedKey) ?? NO_CHECK_INS;
  const groups = useMemo(() => monthGroups(byDay, month), [byDay, month]);
  const monthList = useMemo(() => groups.flatMap((g) => g.checkIns), [groups]);
  const toBands = useCallback(
    (list: readonly CheckIn[]): Band[] =>
      coreCounts(list).map((c) => ({
        ...c,
        name: labelFor(c.coreId, lang),
        color: coreColor(c.coreId, p.scheme) ?? p.inkFaint,
      })),
    [lang, p],
  );
  const bandsByDay = useMemo(() => new Map(groups.map((g) => [g.key, toBands(g.checkIns)])), [groups, toBands]);
  const monthBands = useMemo(() => toBands(monthList), [monthList, toBands]);
  // A person or place narrows the month, then a feeling narrows it again. Each pick stays
  // while paging, and rests in a month where it has nothing to show.
  const people = useMemo(() => mentions(monthList, 'who', locale), [monthList, locale]);
  const places = useMemo(() => mentions(monthList, 'where', locale), [monthList, locale]);
  const [pickedMention, setPickedMention] = useState<Pick<Mention, 'kind' | 'key'> | null>(null);
  const mention = useMemo(
    () => [...people, ...places].find((m) => m.kind === pickedMention?.kind && m.key === pickedMention.key) ?? null,
    [people, places, pickedMention],
  );
  const toggleMention = useCallback(
    (m: Mention) => setPickedMention((was) => (was?.kind === m.kind && was.key === m.key ? null : m)),
    [],
  );
  const narrowed = useMemo(() => {
    if (!mention) return null;
    const kept = groups
      .map((g) => ({ key: g.key, checkIns: g.checkIns.filter((c) => isMentioned(c, mention)) }))
      .filter((g) => g.checkIns.length > 0);
    return {
      groups: kept,
      bandsByDay: new Map(kept.map((g) => [g.key, toBands(g.checkIns)])),
      countByDay: new Map(kept.map((g) => [g.key, g.checkIns.length])),
    };
  }, [groups, mention, toBands]);
  // Every feeling of the month keeps its place in the key, with the counts of what is shown.
  const keyBands = useMemo(() => {
    if (!narrowed) return monthBands;
    const counts = new Map(coreCounts(narrowed.groups.flatMap((g) => g.checkIns)).map((c) => [c.coreId, c]));
    return monthBands.map((b) => ({ ...b, count: 0, checkIns: 0, ...counts.get(b.coreId) }));
  }, [narrowed, monthBands]);
  const highlight = keyBands.some((b) => b.coreId === picked && b.count > 0) ? picked : null;
  const shownGroups = useMemo(() => {
    const from = narrowed?.groups ?? groups;
    if (!highlight) return from;
    return from
      .map((g) => ({ key: g.key, checkIns: g.checkIns.filter((c) => c.entries.some((e) => e.coreId === highlight)) }))
      .filter((g) => g.checkIns.length > 0);
  }, [narrowed, groups, highlight]);
  const shownList = useMemo(() => shownGroups.flatMap((g) => g.checkIns), [shownGroups]);
  const named = useMemo(() => mostNamed(shownList), [shownList]);
  /** What the month is narrowed to, in words, or null when it shows everything. */
  const filterLabel = [mention?.name, highlight && labelFor(highlight, lang)].filter(Boolean).join(', ') || null;
  const showAll = useCallback(() => {
    setPicked(null);
    setPickedMention(null);
  }, []);
  const togglePicked = useCallback((id: string) => setPicked((was) => (was === id ? null : id)), []);
  const { width, height, fontScale } = useWindowDimensions();
  const layout = useMemo(
    () => calendarLayout(width, height, insets.left + insets.right, CELL_MIN),
    [width, height, insets.left, insets.right],
  );
  const monthKey = `${month.year}-${month.month}`;
  const bodyOpacity = useFadeOnChange(view === 'day' ? selectedKey : `month:${monthKey}`);
  // Read the open check-in from the store so the sheet shows saved edits and closes on delete.
  const openCheckIn = useMemo(
    () => (openId ? checkIns.find((c) => c.id === openId) ?? null : null),
    [checkIns, openId],
  );

  const week = weekRange(selectedDate, weekStart);
  const weekStartKey = dayKey(week.start);
  // Look up seven local dates instead of reparsing the full history on each week change.
  const weekList = useMemo(() => {
    const entries: CheckIn[] = [];
    const date = keyToDate(weekStartKey);
    for (let i = 0; i < 7; i++) {
      const day = byDay.get(dayKey(date));
      if (day) entries.push(...day);
      date.setDate(date.getDate() + 1);
    }
    return entries;
  }, [byDay, weekStartKey]);

  const timeFmt = useMemo(() => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }), [locale]);
  const dayHeadingFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }),
    [locale],
  );
  const shareDateFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', year: 'numeric' }),
    [locale],
  );
  const monthYearFmt = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }), [locale]);
  const capitalize = useCallback((text: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1), [locale]);

  const dayHeading = capitalize(dayHeadingFmt.format(selectedDate));
  const monthDate = useMemo(() => new Date(month.year, month.month, 1), [month]);

  const share = useCallback(
    async ({ checkIns: list, rangeLabel, includeDayHeadings }: ShareScope) => {
      try {
        const message = formatCheckInsForShare(list, {
          rangeLabel, lang, t, labelFor, locale, includeDayHeadings,
        });
        await Share.share({ message });
      } catch (cause) {
        if (cause instanceof Error && cause.name === 'AbortError') return;
        showMessage(t('history.shareError'), t('history.tryAgain'));
      }
    },
    [lang, locale, t],
  );

  // Offer only the scopes that hold check-ins, smallest first.
  const shareScopes: ShareScope[] = [];
  if (dayList.length > 0) {
    shareScopes.push({
      label: t('history.shareThisDay'),
      checkIns: dayList,
      rangeLabel: shareDateFmt.format(selectedDate),
    });
  }
  if (weekList.length > 0) {
    shareScopes.push({
      label: t('history.shareThisWeek'),
      checkIns: weekList,
      rangeLabel: t('history.weekRange', {
        start: shareDateFmt.format(week.start),
        end: shareDateFmt.format(week.end),
      }),
      includeDayHeadings: true,
    });
  }
  if (monthList.length > 0) {
    // From the month view this sends what is on screen, and says what it was narrowed to.
    const narrowedTo = view === 'month' ? filterLabel : null;
    shareScopes.push({
      label: t('history.shareThisMonth'),
      checkIns: narrowedTo ? shownList : monthList,
      rangeLabel: [monthYearFmt.format(monthDate), narrowedTo].filter(Boolean).join(', '),
      includeDayHeadings: true,
    });
  }
  // The month view shows no single day, so its button shares what is on screen.
  const offered = view === 'month' ? shareScopes.slice(-1) : shareScopes;

  const chooseShare = () => {
    if (offered.length === 0) return;
    if (reportFilesSupported) {
      // Held as they are now, so the sheet does not redraw while it is open.
      setSharing(offered);
      return;
    }
    if (view === 'month') {
      void share(offered[0]);
      return;
    }
    if (Platform.OS === 'ios') {
      const options = [...shareScopes.map((s) => s.label), t('history.cancel')];
      ActionSheetIOS.showActionSheetWithOptions(
        { title: t('history.shareChoose'), options, cancelButtonIndex: options.length - 1 },
        (index) => {
          if (index < shareScopes.length) void share(shareScopes[index]);
        },
      );
      return;
    }
    // Android dialogs hold at most three buttons, so the scopes fill them and a tap
    // outside or the back gesture cancels.
    Alert.alert(
      t('history.shareChoose'),
      undefined,
      shareScopes.map((s) => ({ text: s.label, onPress: () => void share(s) })),
      { cancelable: true },
    );
  };

  const shareButton =
    shareScopes.length > 0 ? (
      <PillButton variant="outline" label={t('history.share')} onPress={chooseShare} />
    ) : null;
  // A day to come has nothing to log yet.
  const addButton =
    onAdd && selectedKey <= todayKey ? (
      <PillButton variant="outline" label={t('history.add')} onPress={() => onAdd(selectedKey)} />
    ) : null;

  const requestDelete = useCallback(
    (c: CheckIn) => {
      confirmDestructive(
        {
          title: t('history.deleteTitle'),
          body: t('history.deleteBody'),
          cancel: t('history.cancel'),
          confirm: t('history.delete'),
        },
        () => {
          remove(c.id).catch(() => showMessage(t('history.deleteError'), t('history.tryAgain')));
        },
      );
    },
    [remove, t],
  );

  const openDetail = useCallback((c: CheckIn) => setOpenId(c.id), []);
  const closeDetail = useCallback(() => setOpenId(null), []);

  const browse = useCallback((key: string) => setBrowsedKey(key === todayKey ? null : key), [todayKey]);
  // Tapping a day in the calendar shows that day, from either view.
  const selectDay = useCallback(
    (key: string) => {
      browse(key);
      setView('day');
    },
    [browse],
  );
  useEffect(() => {
    if (show) selectDay(show.day);
    // Only a new request moves the calendar, not midnight.
  }, [show]);
  const recent = useMemo(() => recentContext(checkIns), [checkIns]);

  // Arrows page by week on the strip and by month on the full grid.
  const goPrev = useCallback(
    () => browse(expanded ? shiftMonth(selectedKey, -1) : shiftDays(selectedKey, -7)),
    [browse, expanded, selectedKey],
  );
  const goNext = useCallback(
    () => browse(expanded ? shiftMonth(selectedKey, 1) : shiftDays(selectedKey, 7)),
    [browse, expanded, selectedKey],
  );
  const goToday = useCallback(() => setBrowsedKey(null), []);

  let body: React.ReactNode = null;
  if (error) {
    body = (
      <Text accessibilityRole="alert" style={[type.callout, { color: p.inkSoft }]}>
        {t('history.loadError')}
      </Text>
    );
  } else if (!ready) {
    body = null;
  } else if (checkIns.length === 0) {
    body = (
      <View style={styles.empty}>
        <Text style={[type.headline, { color: p.ink }]}>{t('history.empty')}</Text>
        <Text style={[type.callout, { color: p.inkSoft }]}>{t('history.emptyHint')}</Text>
        {addButton ? <View style={styles.dayActions}>{addButton}</View> : null}
      </View>
    );
  } else if (view === 'month') {
    const namedLine =
      // Counts mean something only once a feeling repeats.
      named.length > 0 && named[0].count > 1
        ? t('history.mostNamed', {
            list: named
              .filter((n) => n.count > 1)
              .map((n) => t('history.mostNamedItem', { name: labelFor(n.nuanceId, lang), count: n.count }))
              .join(', '),
          })
        : null;
    body = (
      <Animated.View style={{ opacity: bodyOpacity }}>
        {monthList.length === 0 ? (
          <Text style={[type.callout, { color: p.inkSoft }]}>{t('history.emptyMonth')}</Text>
        ) : (
          <>
            <View style={styles.legend}>
              <DepthLegend palette={p} />
            </View>
            <FeelingKey
              palette={p}
              width={layout.column}
              fontScale={fontScale}
              bands={keyBands}
              picked={highlight}
              onPick={togglePicked}
            />
            {monthList.some((c) => c.who || c.where) ? (
              <PeoplePlaces
                palette={p}
                people={people}
                places={places}
                picked={mention}
                onPick={toggleMention}
              />
            ) : null}
            {/* The calendar header already names the month; only the counts are new here. */}
            <View style={styles.named}>
              <View style={styles.shown}>
                <Text
                  accessibilityLiveRegion="polite"
                  style={[type.callout, figures, styles.flex, { color: filterLabel ? p.ink : p.inkSoft }]}
                >
                  {filterLabel
                    ? t('history.shownCount', { filter: filterLabel, count: shownList.length, total: monthList.length })
                    : t('history.checkInCount', { count: monthList.length })}
                </Text>
                {filterLabel ? (
                  <Pressable
                    onPress={showAll}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.showAll, pressed && styles.pressed]}
                  >
                    <Text style={[type.callout, ui.strong, { color: p.ink }]}>{t('history.showAll')}</Text>
                  </Pressable>
                ) : null}
              </View>
              {namedLine ? <Text style={[type.callout, figures, { color: p.inkSoft }]}>{namedLine}</Text> : null}
            </View>
            {shownGroups.map((g) => (
              <MonthDay
                key={g.key}
                group={g}
                palette={p}
                lang={lang}
                heading={capitalize(dayHeadingFmt.format(keyToDate(g.key)))}
                timeFmt={timeFmt}
                onOpen={openDetail}
                onRequestDelete={requestDelete}
              />
            ))}
            {shareButton ? <View style={styles.monthShare}>{shareButton}</View> : null}
          </>
        )}
      </Animated.View>
    );
  } else {
    body = (
      <Animated.View style={{ opacity: bodyOpacity }}>
        <View style={styles.dayHeader}>
          <Text accessibilityRole="header" style={[type.headline, figures, styles.flex, { color: p.ink }]}>
            {dayHeading}
          </Text>
          {dayList.length > 0 && (
            <Text style={[type.footnote, figures, { color: p.inkSoft }]}>
              {t('history.checkInCount', { count: dayList.length })}
            </Text>
          )}
        </View>

        {dayList.length === 0 ? (
          <Text style={[type.callout, { color: p.inkSoft }]}>{t('history.emptyDay')}</Text>
        ) : (
          <CheckInList
            checkIns={dayList}
            palette={p}
            lang={lang}
            timeFmt={timeFmt}
            onOpen={openDetail}
            onRequestDelete={requestDelete}
          />
        )}

        {addButton || shareButton ? (
          <View style={styles.dayActions}>
            {addButton}
            {shareButton}
          </View>
        ) : null}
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
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={[type.display, styles.flex, { color: p.ink }]}>
            {t('history.title')}
          </Text>
          <Pressable
            onPress={() => setSettingsOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('settings.label')}
            style={({ pressed }) => [styles.gear, pressed && styles.pressed]}
          >
            <GearIcon size={24} color={p.ink} />
          </Pressable>
        </View>
        <Text style={[type.footnote, styles.privacy, { color: p.inkSoft }]}>{t('history.privacy')}</Text>

        {ready && !error && checkIns.length > 0 ? (
          <View style={styles.view}>
            <ViewToggle palette={p} value={view} onChange={setView} />
          </View>
        ) : null}

        <MonthCalendar
          palette={p}
          locale={locale}
          weekStart={weekStart}
          month={month}
          todayKey={todayKey}
          selectedKey={selectedKey}
          layout={layout}
          expanded={expanded}
          dotsByDay={dotsByDay}
          bandsByDay={bandsByDay}
          narrowed={narrowed}
          highlight={highlight}
          countByDay={countByDay}
          onPrev={goPrev}
          onNext={goNext}
          onToday={goToday}
          onSelect={selectDay}
        />

        <View style={expanded ? styles.monthBody : styles.body}>{body}</View>
      </View>

      <SettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <ShareSheet visible={!!sharing} scopes={sharing ?? []} lang={lang} onClose={() => setSharing(null)} />

      <CheckInDetailSheet
        checkIn={openCheckIn}
        lang={lang}
        recent={recent}
        onClose={closeDetail}
        onSave={update}
        onDelete={remove}
      />
    </ScrollView>
  );
}

type MonthDayProps = {
  group: DayGroup;
  heading: string;
  palette: Palette;
  lang: Lang;
  timeFmt: Intl.DateTimeFormat;
  onOpen: (c: CheckIn) => void;
  onRequestDelete: (c: CheckIn) => void;
};

/** One date heading and its card in the month list. Memoized: a day re-renders only when it changes. */
const MonthDay = React.memo(function MonthDay({ group, heading, palette: p, ...rest }: MonthDayProps) {
  return (
    <View style={styles.monthDay}>
      <Text accessibilityRole="header" style={[type.callout, ui.strong, figures, styles.monthDayHeading, { color: p.ink }]}>
        {heading}
      </Text>
      <CheckInList checkIns={group.checkIns} palette={p} {...rest} />
    </View>
  );
});

const styles = StyleSheet.create({
  content: { alignItems: 'center' },
  column: { width: '100%', maxWidth: COLUMN_MAX },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // The glyph sits flush with the column edge; the target extends past it.
  gear: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center', marginRight: -space.md },
  pressed: { opacity: 0.5 },
  privacy: { marginBottom: space.lg },
  view: { marginBottom: space.md },
  body: { marginTop: space.xl },
  monthBody: { marginTop: space.sm },
  legend: { marginBottom: space.md },
  shown: { flexDirection: 'row', alignItems: 'center', minHeight: HIT },
  showAll: { minHeight: HIT, justifyContent: 'center', paddingLeft: space.lg },
  named: { marginTop: space.md, marginBottom: space.xl, gap: space.xs },
  monthDay: { marginBottom: space.lg },
  monthDayHeading: { marginBottom: space.sm },
  flex: { flex: 1 },
  empty: { gap: space.xs },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.sm,
    marginBottom: space.md,
  },
  dayActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    marginTop: space.lg,
  },
  // The last day group already leaves space.lg below it.
  monthShare: { flexDirection: 'row', marginTop: space.sm },
});
