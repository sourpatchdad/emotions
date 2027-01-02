import React, { useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { timeFormat } from '../../i18n/locale';
import { BesideContext, InFrontContext, useShell, type CameFrom } from '../../app/shell';
import type { CheckIn } from '../../domain/checkIn';
import { dayKey, dayKeyOfIso, keyToDate, shiftDays } from '../../domain/dates';
import { applyFilter, isFiltered, onlyTyped, type Filter } from '../../domain/filter';
import { mentions } from '../../domain/people';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst, useLang } from '../../i18n/useLang';
import { useCheckIns } from '../../storage';
import { storageProblemKey } from '../../storage/where';
import { bubble, figures, HIT, radius, space, type, usePalette } from '../../theme';
import { ChoicePill } from '../../ui/ChoicePill';
import { CalendarIcon, CloseIcon, FilterIcon, ShareIcon } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { IconButton, ScreenHeader } from '../../ui/ScreenHeader';
import { SearchField } from '../../ui/SearchField';
import { Tap } from '../../ui/Tap';
import { Fade } from '../../ui/Fade';
import { Unfold } from '../../ui/Unfold';
import { blend, part } from '../../ui/blend';
import { Melt } from '../../ui/Melt';
import { useTurn } from '../../ui/ease';
import { COLUMN, useFrame } from '../../ui/layout';
import { useBrowserBack } from '../../ui/useBrowserBack';
import { useToTop } from '../../ui/useToTop';
import { useToday } from '../../ui/useToday';
import { Picture } from '../../ui/art/Picture';
import EntryRow from './EntryRow';
import { Month } from '../patterns/Days';
import { FilterSheet } from './FilterSheet';
import WeekStrip, { weekOf } from './WeekStrip';
import { filterWords } from './filterWords';

type Props = {
  /** What another page asked to see here. */
  asked?: Filter;
  /** Where that was asked. */
  from?: CameFrom;
  /** Goes up each time it asks. */
  visit?: number;
  /** Taps on its tab while it is open. */
  again?: number;
};

type Shown = 'list' | 'calendar';
/** The journal as it was before another page asked for something, for the way back. */
type Before = { from: CameFrom; filter: Filter; view: Shown; week: string; down: number; before: Before | null };
/** The week to show for what was asked: that of the one day it names, or this one. A week is kept as any day in it. */
const weekAsked = ({ from, to }: Filter) => (from && from === to ? from : dayKey(new Date()));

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

export default function JournalScreen({ asked = {}, from: askedFrom, visit = 0, again = 0 }: Props) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const insets = useSafeAreaInsets();
  const { width: inside, height, wide: broad, tablet, list: side } = useFrame();
  // On a tablet the list is a column of its own, set as on a phone, and what it opens stands beside it.
  const wide = broad && !tablet;
  const beside = useContext(BesideContext);
  const { ready, error, checkIns } = useCheckIns();
  const { openCheckIn, openPatterns, checkInOn, share } = useShell();
  const today = useToday();
  const inFront = useContext(InFrontContext);

  const [filter, setFilter] = useState<Filter>(asked);
  const [view, setView] = useState<Shown>('list');
  const [week, setWeek] = useState(() => weekAsked(asked));
  const [choosing, setChoosing] = useState(false);

  const [before, setBefore] = useState<Before | null>(() =>
    // The first visit can be the one that asks.
    askedFrom ? { from: askedFrom, filter: {}, view: 'list', week, down: 0, before: null } : null,
  );
  const heading = useRef<React.ComponentRef<typeof View>>(null);
  const scroller = useRef<SectionList<Entry, MonthOf>>(null);
  /** How far down the list is. */
  const down = useRef(0);
  const scrollTo = (y: number, animated = false) => scroller.current?.getScrollResponder()?.scrollTo({ y, animated });
  useToTop(again, (animated) => scrollTo(0, animated));

  const lastVisit = useRef(visit);
  useEffect(() => {
    if (lastVisit.current === visit) return;
    lastVisit.current = visit;
    setBefore(askedFrom ? { from: askedFrom, filter, view, week, down: down.current, before } : null);
    setFilter(asked);
    setWeek(weekAsked(asked));
    setView('list');
    scrollTo(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each visit, with the journal as it was then
  }, [visit]);

  function goBack({ from, ...was }: Before) {
    setFilter(was.filter);
    setView(was.view);
    setWeek(was.week);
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
  // On a phone the list under the calendar holds the week on show, until dates are picked.
  const weekOnly = !wide && view === 'calendar' && !filter.from && !filter.to;
  const shown = useMemo(() => {
    if (!weekOnly) return found;
    const { from: first, to: last } = weekOf(week, lang);
    return found.filter((c) => {
      const key = dayKeyOfIso(c.createdAt);
      return key >= first && key <= last;
    });
  }, [found, weekOnly, week, lang]);
  const months = useMemo(() => byMonth(byDay(shown)), [shown]);
  // Another set of check-ins fades in. The calendar itself slides in over the same ones. In a browser what is typed melts one list into the next, below.
  const turn = useTurn([week, JSON.stringify({ ...filter, query: undefined })].join());

  const names = useMemo(() => {
    const all = (['who', 'where'] as const).flatMap((kind) => mentions(checkIns, kind, locale, { least: 1, most: Infinity }));
    return new Map(all.map((m) => [`${m.kind} ${m.key}`, m.name]));
  }, [checkIns, locale]);
  const words = filterWords(filter, t, lang, locale, today, (kind, key) => names.get(`${kind} ${key}`) ?? key);
  // The calendar outlines the day picked, so no bubble names it there and nothing moves to make room for one.
  const bubbles = calendar && day ? words.filter((w) => w.key !== 'dates') : words;

  const timeFmt = useMemo(() => timeFormat(locale), [locale]);
  const monthFmt = useMemo(() => dayFormat(locale, { month: 'long', year: 'numeric' }), [locale]);
  const weekday = useMemo(() => {
    const short = dayFormat(locale, { weekday: 'short' });
    return (key: string) => (key === today ? t('journal.today') : upperFirst(short.format(keyToDate(key)), locale));
  }, [locale, today, t]);
  /** The whole date, for a screen reader. */
  const spoken = useMemo(() => {
    const thisYear = dayFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' });
    const other = dayFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const yesterday = shiftDays(today, -1);
    return (key: string) => {
      if (key === today) return t('journal.today');
      if (key === yesterday) return t('journal.yesterday');
      return upperFirst((key.slice(0, 4) === today.slice(0, 4) ? thisYear : other).format(keyToDate(key)), locale);
    };
  }, [locale, today, t]);

  const pickDay = useCallback(
    (key: string) => blend(() => setFilter((was) => (was.from === key && was.to === key ? { ...was, from: undefined, to: undefined } : { ...was, from: key, to: key }))),
    [],
  );
  const pageTo = useCallback((next: string) => blend(() => {
    setWeek(next);
    // A day picked in another week would leave the list saying something the strip does not show.
    setFilter((was) => (was.from && was.from === was.to ? { ...was, from: undefined, to: undefined } : was));
  }), []);

  const empty = checkIns.length === 0;
  const narrowed = isFiltered(filter);
  // With every filter off the person has moved on. One they set later is their own.
  if (before && !narrowed) setBefore(null);
  const weekStrip = calendar ? <WeekStrip checkIns={inCalendar} week={week} today={today} selected={day} onWeek={pageTo} onSelect={pickDay} /> : null;

  // A check-in deleted since is passed over, for the step before it.
  let back = before;
  while (back && typeof back.from === 'object' && !checkIns.some((c) => typeof back?.from === 'object' && c.id === back.from.checkIn)) back = back.before;

  const way = back;
  useBrowserBack(!!way && inFront, 'screen', () => way && goBack(way));

  /** The end of what stands over the check-ins, on the screen. */
  const headEnd = () => (Platform.OS === 'web' ? ((heading.current as unknown as HTMLElement | null)?.getBoundingClientRect().bottom ?? 0) : 0);
  const toggleCalendar = () => {
    const opens = view === 'list';
    // From far down the list, the calendar would open out of sight.
    const far = opens && down.current > 80;
    blend(() => {
      setView(opens ? 'calendar' : 'list');
      if (far) scrollTo(0);
    }, far ? undefined : headEnd);
  };

  const head = (
    <View ref={heading}>
      {wide ? null : (
        <Unfold open={calendar}>
          <View style={[styles.strip, part('strip')]}>{weekStrip}</View>
        </Unfold>
      )}
      <Unfold open={narrowed || weekOnly}>
        <View style={styles.found}>
          <Text accessibilityLiveRegion="polite" style={[type.footnote, figures, { color: p.inkSoft }]}>
            {narrowed ? t('journal.found', { count: shown.length, total: t('journal.count', { count: checkIns.length }) }) : t('journal.count', { count: shown.length })}
          </Text>
          <View style={styles.after}>
            {bubbles.length > 1 ? <PillButton variant="text" label={t('journal.clearAll')} onPress={() => blend(() => setFilter({}))} /> : null}
            {back ? (
              <PillButton variant="text" label={t(back.from === 'patterns' ? 'journal.backToPatterns' : 'journal.backToCheckIn')} onPress={() => goBack(back)} />
            ) : null}
          </View>
        </View>
      </Unfold>
    </View>
  );

  const spokenWeek = () => {
    const dates = dayFormat(locale, { month: 'long', day: 'numeric' }), { from: first, to: last } = weekOf(week, lang);
    return t('filter.range', { from: dates.format(keyToDate(first)), to: dates.format(keyToDate(last)) });
  };

  /** What is on show, in words. */
  const onShow = () =>
    [
      filter.query && `\u201c${filter.query.trim()}\u201d`,
      ...words.map((w) => w.label),
      weekOnly && spokenWeek(),
    ]
      .filter(Boolean)
      .join(', ');

  const onlyDay = day !== null && !isFiltered({ ...filter, from: undefined, to: undefined });
  const nothing = (
    <Fade turn={turn} style={[styles.nothing, narrowed && !onlyDay && styles.quiet]}>
      {narrowed && !onlyDay ? <Picture name="no-match" /> : null}
      <Text style={[narrowed && !onlyDay ? [type.day, styles.quietTitle] : type.headline, { color: p.ink }]}>{t(onlyDay ? 'journal.dayNone' : weekOnly && !narrowed ? 'journal.weekNone' : 'journal.none')}</Text>
      {onlyDay || (weekOnly && !narrowed) ? null : <Text style={[type.callout, narrowed && styles.quietText, { color: p.inkSoft }]}>{t('journal.noneHint')}</Text>}
    </Fade>
  );

  const list = (
    <Melt id={filter.query ?? ''} style={styles.flex} inner={styles.flex}>
      <SectionList
        ref={scroller}
        onScroll={(e) => void (down.current = e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={100}
        style={[styles.flex, part('list')]}
        contentContainerStyle={[styles.content, { paddingBottom: space.xxl }]}
        sections={months}
        keyExtractor={(e) => e.checkIn.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled={false}
        // As many as a phone shows. The rest come a few at a time, so the page is never held up for them.
        initialNumToRender={8}
        maxToRenderPerBatch={3}
        windowSize={7}
        ListHeaderComponent={head}
        ListEmptyComponent={nothing}
        ListFooterComponent={day ? <Fade turn={turn}><PillButton variant="outline" label={t('journal.addToDay')} onPress={() => checkInOn(day)} style={styles.add} /></Fade> : undefined}
        renderSectionHeader={({ section }) =>
          // This month needs no name, nor does what the calendar has on show.
          weekOnly || (calendar && day) || section.key === today.slice(0, 7) ? null : (
            <Fade turn={turn}><Text accessibilityRole="header" aria-level={2} style={[type.headline, figures, styles.month, { color: p.ink }]}>
              {upperFirst(monthFmt.format(keyToDate(`${section.key}-01`)), locale)}
            </Text></Fade>
          )
        }
        renderItem={({ item: { checkIn, day: key }, index, section }) => (
          <Fade turn={turn}><EntryRow chosen={beside === checkIn.id} checkIn={checkIn} more={section.data[index + 1]?.day === key} weekday={weekday(key)} number={Number(key.slice(8))} date={spoken(key)} timeFmt={timeFmt} onOpen={openCheckIn} /></Fade>
        )}
      />
    </Melt>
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
            <ToolButton label={t('journal.filter')} selected={bubbles.length > 0} onPress={() => setChoosing(true)}>
              <FilterIcon size={18} color={p.ink} />
            </ToolButton>
            <ToolButton label={t('journal.calendar')} selected={view === 'calendar'} onPress={toggleCalendar}>
              <CalendarIcon color={p.ink} />
            </ToolButton>
          </View>
        </View>
      )}
      <Unfold open={wide || bubbles.length > 0}>
        <View style={styles.pills}>
          {wide ? (
            <ChoicePill label={t('journal.filter')} mark={<FilterIcon size={16} color={p.ink} />} selected={bubbles.length > 0} onPress={() => setChoosing(true)} />
          ) : null}
          {bubbles.map((w) => (
            <ChoicePill
              key={w.key}
              label={w.label}
              mark={<CloseIcon color={p.inkSoft} />}
              selected
              accessibilityLabel={t('journal.remove', { name: w.label })}
              onPress={() => blend(() => setFilter(w.without))}
            />
          ))}
        </View>
      </Unfold>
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
      <View style={[styles.message, styles.quiet]}>
        <Picture name="journal-empty" />
        <Text style={[type.day, styles.quietTitle, { color: p.ink }]}>{t('journal.empty')}</Text>
        <Text style={[type.callout, styles.quietText, { color: p.inkSoft }]}>{t('journal.emptyHint')}</Text>
        <PillButton variant="outline" label={t('journal.checkIn')} onPress={() => checkInOn(today)} style={[styles.quietButton, { borderColor: p.ink }]} />
      </View>
    );
  } else if (ready) {
    body = wide ? (
      <View style={styles.columns}>
        <ScrollView style={styles.side} contentContainerStyle={styles.sideContent}>
          {tools}
          {weekStrip}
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

  const listed = (
    <>
      <View style={wide ? styles.wideColumn : styles.column}>
        <ScreenHeader title={t('journal.title')}>
          {ready && !error && !empty ? (
            <IconButton label={t('journal.share')} onPress={() => (narrowed || weekOnly ? share(shown.map((c) => c.id), onShow()) : share())}>
              <ShareIcon size={22} color={p.ink} />
            </IconButton>
          ) : null}
        </ScreenHeader>
      </View>
      {body}
    </>
  );
  const filters = <FilterSheet visible={choosing} checkIns={checkIns} filter={filter} found={shown.length} onChange={setFilter} onClose={() => setChoosing(false)} />;
  if (tablet && ready && !empty && !error) {
    return (
      <View style={[styles.flex, styles.panes, { backgroundColor: p.ground }]}>
        <View style={{ width: side, paddingTop: insets.top }}>{listed}</View>
        <View style={[styles.flex, { borderLeftWidth: 1, borderLeftColor: p.hair, backgroundColor: p.bg, paddingTop: insets.top }]}>
          {/* The check-in that is open stands here (src/app/App.tsx). */}
          {beside ? null : (
            <AtRest size={Math.min(88, Math.floor((inside - side - space.xl * 2) / 7) - 5, Math.floor((height - 240) / 6) - 10)} checkIns={inCalendar} today={today} day={day} onDay={pickDay} />
          )}
        </View>
        {filters}
      </View>
    );
  }
  return <View style={[styles.flex, { backgroundColor: p.ground, paddingTop: insets.top }]}>{listed}{filters}</View>;
}

/** Beside the list while nothing is open: the month it is from. Nothing opens by itself. */
function AtRest({ size, checkIns, today, day, onDay }: { /** How wide the circle of a day is. */ size: number; checkIns: readonly CheckIn[]; today: string; day: string | null; onDay: (day: string) => void }) {
  const p = usePalette();
  const { t, locale } = useLang();
  const month = (day ?? (checkIns[0] ? dayKeyOfIso(checkIns[0].createdAt) : today)).slice(0, 7);
  const days = useMemo(() => {
    const all = new Map<string, CheckIn[]>();
    for (const c of checkIns) all.set(dayKeyOfIso(c.createdAt), [...(all.get(dayKeyOfIso(c.createdAt)) ?? []), c]);
    return all;
  }, [checkIns]);
  const name = upperFirst(dayFormat(locale, { month: 'long', year: 'numeric' }).format(keyToDate(`${month}-01`)), locale);
  return (
    <View style={styles.rest}>
      <Text accessibilityRole="header" aria-level={2} style={[type.title, figures, { color: p.ink }]}>{name}</Text>
      <Text style={[type.callout, { color: p.inkSoft, marginBottom: space.lg }]}>{t('journal.restHint')}</Text>
      <Month size={size} month={month} days={days} open={{ feeling: null, day, spot: null }} onDay={onDay} />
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
      accessibilityShowsLargeContentViewer
      accessibilityLargeContentTitle={label}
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
  panes: { flexDirection: 'row' },
  rest: { flex: 1, justifyContent: 'center', paddingBottom: space.xxl, paddingHorizontal: space.xl, width: '100%', maxWidth: 720, alignSelf: 'center' },
  column: { width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  wideColumn: { width: '100%', maxWidth: WIDE_COLUMN, alignSelf: 'center' },
  columns: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: WIDE_COLUMN, alignSelf: 'center', gap: space.lg },
  side: { width: SIDE, flexGrow: 0, flexShrink: 0 },
  sideContent: { paddingBottom: space.xxl, paddingHorizontal: space.lg, gap: space.lg },
  gutter: { paddingHorizontal: space.lg },
  tools: { paddingBottom: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pair: { flexDirection: 'row', borderRadius: radius.control, borderWidth: 1.5 },
  tool: { width: HIT, height: HIT - 3, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control, borderWidth: 1.5 },
  pills: { paddingTop: space.md, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, rowGap: bubble.rowGap },
  content: { paddingHorizontal: space.md, paddingTop: space.xs, width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  // Each part brings its own room, so none is left when it closes.
  strip: { paddingBottom: space.sm },
  found: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md, paddingBottom: space.sm, paddingHorizontal: space.xs },
  after: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg },
  month: { paddingTop: space.md, paddingBottom: space.sm, paddingHorizontal: space.xs },
  nothing: { gap: space.xs, paddingVertical: space.xl, paddingHorizontal: space.xs },
  message: { width: '100%', maxWidth: COLUMN, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.xs },
  // A page with nothing on it: its picture, words and button stand in the middle.
  quiet: { alignItems: 'center', paddingTop: 40, paddingHorizontal: space.xl },
  quietTitle: { textAlign: 'center', marginTop: space.sm },
  quietText: { textAlign: 'center', maxWidth: 280 },
  quietButton: { marginTop: space.lg, minHeight: 48, paddingHorizontal: 24 },
  add: { alignSelf: 'flex-start', marginTop: space.lg },
});
