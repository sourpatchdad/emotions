import React, { useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InFrontContext, useShell, type CameFrom } from '../../app/shell';
import type { CheckIn } from '../../domain/checkIn';
import { dayKeyOfIso, keyToDate, monthOf, shiftDays } from '../../domain/dates';
import { applyFilter, isFiltered, onlyTyped, type Filter } from '../../domain/filter';
import { mentions } from '../../domain/people';
import { upperFirst, useLang } from '../../i18n/useLang';
import { useCheckIns } from '../../storage';
import { storageProblemKey } from '../../storage/where';
import { figures, HIT, radius, space, type, usePalette } from '../../theme';
import { ChoicePill } from '../../ui/ChoicePill';
import { CalendarIcon, CloseIcon, FilterIcon, ShareIcon } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { IconButton, ScreenHeader } from '../../ui/ScreenHeader';
import { SearchField } from '../../ui/SearchField';
import { Tap } from '../../ui/Tap';
import { COLUMN, useFrame } from '../../ui/layout';
import { useBrowserBack } from '../../ui/useBrowserBack';
import { useToday } from '../../ui/useToday';
import { Picture } from '../../ui/art/Picture';
import EntryRow from './EntryRow';
import { FilterSheet } from './FilterSheet';
import MonthCalendar from './MonthCalendar';
import { filterWords } from './filterWords';

type Props = {
  /** What another page asked to see here. */
  asked?: Filter;
  /** Where that was asked. */
  from?: CameFrom;
  /** Goes up each time it asks. */
  visit?: number;
};

type Shown = 'list' | 'calendar';
/** The journal as it was before another page asked for something, for the way back. */
type Before = { from: CameFrom; filter: Filter; view: Shown; month: Month; down: number; before: Before | null };
type Month = ReturnType<typeof monthOf>;
/** The month of one day that was asked for. */
const monthAsked = ({ from, to }: Filter) => (from && from === to ? monthOf(keyToDate(from)) : null);

type Day = { key: string; data: CheckIn[] };
type Entry = { checkIn: CheckIn; day: string };
/** The check-ins of one month, such as 2026-05. */
type MonthOf = { key: string; data: Entry[] };

/** Splits check-ins, newest first, into local days. One about the whole day leads its day. */
export function byDay(checkIns: readonly CheckIn[]): Day[] {
  const days: Day[] = [];
  for (const c of checkIns) {
    const key = dayKeyOfIso(c.createdAt);
    const last = days[days.length - 1];
    if (last?.key === key) last.data.push(c);
    else days.push({ key, data: [c] });
  }
  for (const d of days) d.data.sort((a, b) => Number(!!b.allDay) - Number(!!a.allDay));
  return days;
}

/** Puts days together by month, since a section says its weekday and number but not its month. */
export function byMonth(days: readonly Day[]): MonthOf[] {
  const months: MonthOf[] = [];
  for (const { key: day, data } of days) {
    const key = day.slice(0, 7);
    if (months[months.length - 1]?.key !== key) months.push({ key, data: [] });
    months[months.length - 1].data.push(...data.map((checkIn) => ({ checkIn, day })));
  }
  return months;
}

export default function JournalScreen({ asked = {}, from: askedFrom, visit = 0 }: Props) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const insets = useSafeAreaInsets();
  const { wide } = useFrame();
  const { ready, error, checkIns } = useCheckIns();
  const { openCheckIn, openPatterns, checkInOn, share } = useShell();
  const today = useToday();
  const inFront = useContext(InFrontContext);

  const [filter, setFilter] = useState<Filter>(asked);
  const [view, setView] = useState<Shown>('list');
  const [month, setMonth] = useState<Month>(() => monthAsked(asked) ?? monthOf(new Date()));
  const [choosing, setChoosing] = useState(false);

  const [before, setBefore] = useState<Before | null>(() =>
    // The first visit can be the one that asks.
    askedFrom ? { from: askedFrom, filter: {}, view: 'list', month, down: 0, before: null } : null,
  );
  const scroller = useRef<SectionList<Entry, MonthOf>>(null);
  /** How far down the list is. */
  const down = useRef(0);
  const scrollTo = (y: number) => scroller.current?.getScrollResponder()?.scrollTo({ y, animated: false });

  const lastVisit = useRef(visit);
  useEffect(() => {
    if (lastVisit.current === visit) return;
    lastVisit.current = visit;
    setBefore(askedFrom ? { from: askedFrom, filter, view, month, down: down.current, before } : null);
    setFilter(asked);
    setMonth(monthAsked(asked) ?? monthOf(new Date()));
    setView('list');
    scrollTo(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each visit, with the journal as it was then
  }, [visit]);

  function goBack({ from, ...was }: Before) {
    setFilter(was.filter);
    setView(was.view);
    setMonth(was.month);
    setBefore(was.before);
    // Once the longer list is there again.
    setTimeout(() => scrollTo(was.down), 100);
    if (from === 'patterns') openPatterns();
    else openCheckIn(from.checkIn);
  }

  // Typing stays quick over a long journal: the list catches up a moment later. Anything tapped shows at once.
  const late = useDeferredValue(filter);
  const deferred = onlyTyped(filter, late) ? late : filter;
  const found = useMemo(() => applyFilter(checkIns, deferred, lang), [checkIns, deferred, lang]);
  // The calendar marks the days of what is searched for, whatever dates are picked.
  const { from, to, ...undated } = deferred;
  const inCalendar = useMemo(
    () => (from || to ? applyFilter(checkIns, undated, lang) : found),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `undated` is new each time; `deferred` is not
    [checkIns, deferred, found, lang],
  );
  const day = filter.from && filter.from === filter.to ? filter.from : null;
  const calendar = wide || view === 'calendar';
  // On a phone the list under the calendar holds the month on show, until dates are picked.
  const monthOnly = !wide && view === 'calendar' && !filter.from && !filter.to;
  const shown = useMemo(() => {
    if (!monthOnly) return found;
    const prefix = `${month.year}-${String(month.month + 1).padStart(2, '0')}-`;
    return found.filter((c) => dayKeyOfIso(c.createdAt).startsWith(prefix));
  }, [found, monthOnly, month]);
  const months = useMemo(() => byMonth(byDay(shown)), [shown]);

  const names = useMemo(() => {
    const all = (['who', 'where'] as const).flatMap((kind) => mentions(checkIns, kind, locale, { least: 1, most: Infinity }));
    return new Map(all.map((m) => [`${m.kind} ${m.key}`, m.name]));
  }, [checkIns, locale]);
  const words = filterWords(filter, t, lang, locale, (kind, key) => names.get(`${kind} ${key}`) ?? key);

  const timeFmt = useMemo(() => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }), [locale]);
  const monthFmt = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }), [locale]);
  const weekday = useMemo(() => {
    const short = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    return (key: string) => (key === today ? t('journal.today') : upperFirst(short.format(keyToDate(key)), locale));
  }, [locale, today, t]);
  /** The whole date, for a screen reader. */
  const spoken = useMemo(() => {
    const thisYear = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' });
    const other = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const yesterday = shiftDays(today, -1);
    return (key: string) => {
      if (key === today) return t('journal.today');
      if (key === yesterday) return t('journal.yesterday');
      return upperFirst((key.slice(0, 4) === today.slice(0, 4) ? thisYear : other).format(keyToDate(key)), locale);
    };
  }, [locale, today, t]);

  const pickDay = useCallback(
    (key: string) => setFilter((was) => (was.from === key && was.to === key ? { ...was, from: undefined, to: undefined } : { ...was, from: key, to: key })),
    [],
  );
  const pageTo = useCallback((next: typeof month) => {
    setMonth(next);
    // A day picked in another month would leave the list saying something the calendar does not show.
    setFilter((was) => (was.from && was.from === was.to ? { ...was, from: undefined, to: undefined } : was));
  }, []);

  const empty = checkIns.length === 0;
  const narrowed = isFiltered(filter);
  // With every filter off the person has moved on. One they set later is their own.
  if (before && !narrowed) setBefore(null);
  const monthGrid = calendar ? <MonthCalendar checkIns={inCalendar} month={month} today={today} selected={day} onMonth={pageTo} onSelect={pickDay} /> : null;

  // A check-in deleted since is passed over, for the step before it.
  let back = before;
  while (back && typeof back.from === 'object' && !checkIns.some((c) => typeof back?.from === 'object' && c.id === back.from.checkIn)) back = back.before;

  const way = back;
  useBrowserBack(!!way && inFront, 'screen', () => way && goBack(way));

  const head = (
    <View style={styles.head}>
      {wide ? null : monthGrid}
      {narrowed || monthOnly ? (
        <View style={styles.found}>
          <Text accessibilityLiveRegion="polite" style={[type.footnote, figures, { color: p.inkSoft }]}>
            {narrowed ? t('journal.found', { count: shown.length, total: t('journal.count', { count: checkIns.length }) }) : t('journal.count', { count: shown.length })}
          </Text>
          {back ? (
            <PillButton variant="text" label={t(back.from === 'patterns' ? 'journal.backToPatterns' : 'journal.backToCheckIn')} onPress={() => goBack(back)} />
          ) : null}
        </View>
      ) : null}
    </View>
  );

  /** What is on show, in words. */
  const onShow = () =>
    [
      filter.query && `\u201c${filter.query.trim()}\u201d`,
      ...words.map((w) => w.label),
      monthOnly && upperFirst(monthFmt.format(new Date(month.year, month.month, 1)), locale),
    ]
      .filter(Boolean)
      .join(', ');

  const onlyDay = day !== null && !isFiltered({ ...filter, from: undefined, to: undefined });
  const nothing = (
    <View style={styles.nothing}>
      {narrowed && !onlyDay ? <Picture name="no-match" /> : null}
      <Text style={[type.headline, { color: p.ink }]}>{t(onlyDay ? 'journal.dayNone' : monthOnly && !narrowed ? 'journal.monthNone' : 'journal.none')}</Text>
      {onlyDay || (monthOnly && !narrowed) ? null : <Text style={[type.callout, { color: p.inkSoft }]}>{t('journal.noneHint')}</Text>}
    </View>
  );

  const list = (
    <SectionList
      ref={scroller}
      onScroll={(e) => void (down.current = e.nativeEvent.contentOffset.y)}
      scrollEventThrottle={100}
      style={styles.flex}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl }]}
      sections={months}
      keyExtractor={(e) => e.checkIn.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      stickySectionHeadersEnabled={false}
      initialNumToRender={12}
      windowSize={9}
      ListHeaderComponent={head}
      ListEmptyComponent={nothing}
      ListFooterComponent={day ? <PillButton variant="outline" label={t('journal.addToDay')} onPress={() => checkInOn(day)} style={styles.add} /> : undefined}
      renderSectionHeader={({ section }) =>
        // This month needs no name, nor does the one the calendar shows.
        monthOnly || section.key === today.slice(0, 7) ? null : (
          <Text accessibilityRole="header" aria-level={2} style={[type.headline, figures, styles.month, { color: p.ink }]}>
            {upperFirst(monthFmt.format(keyToDate(`${section.key}-01`)), locale)}
          </Text>
        )
      }
      renderItem={({ item: { checkIn, day: key }, index, section }) => (
        <EntryRow checkIn={checkIn} more={section.data[index + 1]?.day === key} weekday={weekday(key)} number={Number(key.slice(8))} date={spoken(key)} timeFmt={timeFmt} onOpen={openCheckIn} />
      )}
    />
  );

  const search = (
    <SearchField
      value={filter.query ?? ''}
      onChange={(query) => setFilter((was) => ({ ...was, query: query || undefined }))}
      placeholder={t('journal.search')}
      clearLabel={t('journal.clearSearch')}
    />
  );
  const tools = (
    <View style={[styles.tools, !wide && styles.gutter]}>
      {wide ? (
        search
      ) : (
        <View style={styles.line}>
          <View style={styles.flex}>{search}</View>
          <View style={[styles.pair, { borderColor: p.hair }]}>
            <ToolButton label={t('journal.filter')} selected={words.length > 0} onPress={() => setChoosing(true)}>
              <FilterIcon size={18} color={p.ink} />
            </ToolButton>
            <ToolButton label={t('journal.calendar')} selected={view === 'calendar'} onPress={() => setView((was) => (was === 'calendar' ? 'list' : 'calendar'))}>
              <CalendarIcon color={p.ink} />
            </ToolButton>
          </View>
        </View>
      )}
      {wide || words.length > 0 ? (
        <View style={styles.pills}>
          {wide ? (
            <ChoicePill label={t('journal.filter')} mark={<FilterIcon size={16} color={p.ink} />} selected={words.length > 0} onPress={() => setChoosing(true)} />
          ) : null}
          {words.map((w) => (
            <ChoicePill
              key={w.key}
              label={w.label}
              mark={<CloseIcon color={p.inkSoft} />}
              selected
              accessibilityLabel={t('journal.remove', { name: w.label })}
              onPress={() => setFilter(w.without)}
            />
          ))}
          {words.length > 1 ? <ChoicePill label={t('journal.clearAll')} selected={false} onPress={() => setFilter({})} /> : null}
        </View>
      ) : null}
    </View>
  );

  let body: React.ReactNode = null;
  if (error) {
    body = (
      <Text accessibilityRole="alert" style={[type.body, styles.message, { color: p.ink }]}>
        {t(storageProblemKey(error))}
      </Text>
    );
  } else if (ready && empty) {
    body = (
      <View style={styles.message}>
        <Picture name="journal-empty" />
        <Text style={[type.headline, { color: p.ink }]}>{t('journal.empty')}</Text>
        <Text style={[type.callout, { color: p.inkSoft }]}>{t('journal.emptyHint')}</Text>
        <PillButton variant="outline" label={t('journal.checkIn')} onPress={() => checkInOn(today)} style={styles.add} />
      </View>
    );
  } else if (ready) {
    body = wide ? (
      <View style={styles.columns}>
        <ScrollView style={styles.side} contentContainerStyle={styles.sideContent}>
          {tools}
          {monthGrid}
        </ScrollView>
        {list}
      </View>
    ) : (
      <>
        <View style={styles.column}>{tools}</View>
        {list}
      </>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: p.ground, paddingTop: insets.top }]}>
      <View style={wide ? styles.wideColumn : styles.column}>
        <ScreenHeader title={t('journal.title')}>
          {ready && !error && !empty ? (
            <IconButton label={t('journal.share')} onPress={() => (narrowed || monthOnly ? share(shown.map((c) => c.id), onShow()) : share())}>
              <ShareIcon size={22} color={p.ink} />
            </IconButton>
          ) : null}
        </ScreenHeader>
      </View>
      {body}
      <FilterSheet visible={choosing} checkIns={checkIns} filter={filter} found={shown.length} onChange={setFilter} onClose={() => setChoosing(false)} />
    </View>
  );
}

type ToolProps = { label: string; selected: boolean; onPress: () => void; children: React.ReactNode };

/** One half of the pill beside the search. The one in use has an ink outline. */
function ToolButton({ label, selected, onPress, children }: ToolProps) {
  const p = usePalette();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={TOOL_SLOP}
      style={({ pressed }) => [
        styles.tool,
        { borderColor: selected ? p.ink : 'transparent', backgroundColor: selected ? p.surface : 'transparent', opacity: pressed ? 0.6 : 1 },
      ]}
    >
      {children}
    </Tap>
  );
}

/** The line around the two tools is not part of either, so each reaches over it. */
const TOOL_SLOP = { top: 2, bottom: 2 };
const SIDE = 372;
const WIDE_COLUMN = SIDE + COLUMN + space.xxl;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  column: { width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  wideColumn: { width: '100%', maxWidth: WIDE_COLUMN, alignSelf: 'center' },
  columns: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: WIDE_COLUMN, alignSelf: 'center', gap: space.lg },
  side: { width: SIDE, flexGrow: 0, flexShrink: 0 },
  sideContent: { paddingBottom: space.xxl, paddingHorizontal: space.lg, gap: space.lg },
  gutter: { paddingHorizontal: space.lg },
  tools: { paddingBottom: space.sm, gap: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pair: { flexDirection: 'row', borderRadius: radius.control, borderWidth: 1.5 },
  tool: { width: HIT, height: HIT - 3, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control, borderWidth: 1.5 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  content: { paddingHorizontal: space.md, paddingTop: space.xs, width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  head: { gap: space.sm },
  found: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md, paddingBottom: space.sm, paddingHorizontal: space.xs },
  month: { paddingTop: space.md, paddingBottom: space.sm, paddingHorizontal: space.xs },
  nothing: { gap: space.xs, paddingVertical: space.xl, paddingHorizontal: space.xs },
  message: { width: '100%', maxWidth: COLUMN, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.xs },
  add: { alignSelf: 'flex-start', marginTop: space.lg },
});
