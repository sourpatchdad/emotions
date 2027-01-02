import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShell } from '../../app/shell';
import { feelingsOf, type CheckIn } from '../../domain/checkIn';
import { dayKeyOfIso, keyToDate } from '../../domain/dates';
import { LEAST } from '../../domain/people';
import { nameOf } from '../../domain/vocabulary';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst, useLang } from '../../i18n/useLang';
import { useCheckIns } from '../../storage';
import { storageProblemKey } from '../../storage/where';
import { HIT, HIT_CLOSE, figures, space, type, ui, usePalette } from '../../theme';
import { ChevronLeft, ChevronRight } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { DEMO } from '../../ui/demoBuild';
import { ScreenHeader } from '../../ui/ScreenHeader';
import { Glide } from '../../ui/Glide';
import { Swap } from '../../ui/Swap';
import { Tap } from '../../ui/Tap';
import { Unfold } from '../../ui/Unfold';
import { Picture } from '../../ui/art/Picture';
import { COLUMN, ZOOMED, useFrame } from '../../ui/layout';
import { useToTop } from '../../ui/useToTop';
import { useToday } from '../../ui/useToday';
import { feelingColor } from '../wheel/wheelColors';
import { BodyWords } from './BodyWords';
import { Bubbles } from './Bubbles';
import { AllMonths, Month } from './Days';
import { FeelingsRow } from './FeelingsRow';
import { Moments } from './Moments';
import { Often, mostOf } from './Often';
import { Section } from './Section';
import { NOTHING, SPOTS, bodyOf, byDay, filterOf, dayPartOf, monthsOf, spotOf, tally, viewOf, type Open, type Spot } from './patterns';

/** Every month at once, in place of one. */
const ALL = 'all';
const NO_DAY: CheckIn[] = [];

/**
 * One page: the month, the feelings in it and the body. A day, a feeling or a place in the body that is tapped
 * fills the same calendar and the same body, and the check-ins behind it are listed under them.
 */
export default memo(function PatternsScreen({ again = 0 }: { /** Taps on its tab while it is open. */ again?: number }) {
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useToTop(again, (animated) => scroller.current?.scrollTo({ y: 0, animated }));
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const { width, height, wide, tablet, tall } = useFrame();
  const { ready, error, checkIns } = useCheckIns();
  const { checkInOn, showInJournal } = useShell();
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [open, setOpen] = useState<Open>(NOTHING);
  /** Someone has tapped something, so nothing needs to say that they can. */
  const [knows, setKnows] = useState(false);

  const narrow = width < 356;
  const small = width < 385;

  const months = useMemo(() => monthsOf(checkIns, today), [checkIns, today]);
  const days = useMemo(() => byDay(checkIns), [checkIns]);
  const known = useMemo(() => tally(checkIns, feelingsOf, lang), [checkIns, lang]);
  const now = today.slice(0, 7);
  const newest = checkIns.length > 0 ? dayKeyOfIso(checkIns[0].createdAt).slice(0, 7) : now;
  const usual = checkIns.some((c) => dayKeyOfIso(c.createdAt).startsWith(now)) ? now : newest;
  const month = picked === ALL || (picked && months.includes(picked)) ? picked : usual;
  const all = month === ALL;
  const list = useMemo(() => (all ? [...checkIns] : checkIns.filter((c) => dayKeyOfIso(c.createdAt).startsWith(month))), [checkIns, all, month]);
  const here = useMemo(() => new Set(list.flatMap(feelingsOf)), [list]);
  const view = useMemo(() => viewOf(list, (open.day && days.get(open.day)) || NO_DAY, open, lang), [list, days, open, lang]);
  // Every place felt this month can be tapped, whatever is open.
  const spots = useMemo(() => {
    const felt = new Set(list.flatMap(bodyOf).map(spotOf));
    return SPOTS.filter((s) => felt.has(s));
  }, [list]);

  const fmt = useMemo(() => {
    const made = (options: Parameters<typeof dayFormat>[1]) => dayFormat(locale, options);
    return {
      month: made({ month: 'long' }),
      monthYear: made({ month: 'long', year: 'numeric' }),
      brief: made({ month: 'short' }),
      briefYear: made({ month: 'short', year: 'numeric' }),
      day: made({ weekday: 'long', month: 'long', day: 'numeric' }),
      briefDay: made({ weekday: 'short', month: 'long', day: 'numeric' }),
      // On one line with the way back, so the body under it stays where it is.
      tinyDay: made({ weekday: 'short', month: 'short', day: 'numeric' }),
      weekday: made({ weekday: 'short' }),
      date: made({ month: 'short', day: 'numeric' }),
      older: made({ year: '2-digit', month: 'numeric', day: 'numeric' }),
    };
  }, [locale]);
  /** A month of another year says which. */
  const inYear = (key: string) => key.slice(0, 4) === today.slice(0, 4);
  const monthName = (key: string, brief = false) =>
    (inYear(key) ? (brief ? fmt.brief : fmt.month) : brief ? fmt.briefYear : fmt.monthYear).format(keyToDate(`${key}-01`)).replace('.', '');

  const show = (key: string) => {
    setPicked(key);
    setChoosing(false);
    // The day stays behind in its own month. A feeling or a place in the body goes along.
    if (open.day) setOpen(NOTHING);
  };
  const pick = (next: Open) => {
    setKnows(true);
    setOpen(next);
  };
  const pickDay = useCallback((day: string) => {
    setKnows(true);
    setOpen((was) => (was.day === day ? NOTHING : { ...NOTHING, day }));
  }, []);
  const pickSpot = (spot: Spot) => pick({ ...open, spot: open.spot === spot ? null : spot });

  const { feeling, day, spot } = open;
  const colorOf = (id: string | null) => (id && feelingColor(id)) || p.inkFaint;
  const what = JSON.stringify([month, feeling, day, spot]);

  function header() {
    if (checkIns.length === 0) return <ScreenHeader title={t('patterns.title')} />;
    const at = months.indexOf(month);
    const long = all ? t('patterns.allTime') : upperFirst(monthName(month), locale);
    const crowded = !!DEMO && width < 390;
    const brief = !all && (narrow || fontScale > 1.15 || crowded || (long.length > 8 && width < 420));
    // The demo has one more word up here. On the smallest phones the months behind the name have to do.
    const tight = (DEMO && narrow) || width < ZOOMED;
    const arrow = (by: 1 | -1) => {
      const to = all ? undefined : months[at + by];
      const Icon = by < 0 ? ChevronLeft : ChevronRight;
      return (
        <Tap
          accessibilityRole="button"
          accessibilityLabel={t(by < 0 ? 'patterns.earlier' : 'patterns.later')}
          accessibilityState={{ disabled: !to }}
          disabled={!to}
          hitSlop={{ left: 2, right: 2 }}
          onPress={() => to && show(to)}
          style={({ pressed }) => [styles.arrow, pressed && styles.pressed, !to && styles.off]}
        >
          <Icon size={16} color={p.ink} />
        </Tap>
      );
    };
    return (
      <ScreenHeader title={t('patterns.title')}>
        {tight ? null : arrow(-1)}
        <Tap
          accessibilityRole="button"
          accessibilityLabel={`${long}. ${t('journal.chooseMonth')}`}
          accessibilityState={{ expanded: choosing }}
          onPress={() => setChoosing(!choosing)}
          style={({ pressed }) => [styles.name, !narrow && !crowded && styles.roomy, pressed && styles.pressed]}
        >
          <Text accessibilityLiveRegion="polite" numberOfLines={1} style={[type.headline, figures, { color: p.ink }]}>
            {brief ? upperFirst(monthName(month, true), locale) : long}
          </Text>
          <View style={{ transform: [{ rotate: choosing ? '-90deg' : '90deg' }] }}>
            <ChevronRight size={12} color={p.ink} />
          </View>
        </Tap>
        {tight ? null : arrow(1)}
      </ScreenHeader>
    );
  }

  /** What the section shows, in a few words. */
  function title(): string {
    if (feeling) return nameOf(feeling, lang);
    if (day) return upperFirst((narrow ? fmt.tinyDay : small ? fmt.briefDay : fmt.day).format(keyToDate(day)), locale);
    if (spot) return all ? t(`patterns.spot.${spot}`) : t('patterns.spotIn', { spot: t(`patterns.spot.${spot}`), month: monthName(month, narrow) });
    return all ? t('patterns.everything') : t('patterns.allOf', { month: monthName(month) });
  }

  const withFeeling = feeling ? list.filter((c) => feelingsOf(c).includes(feeling)).length : 0;
  /** Beside the name of a feeling: how often, or where in the body. */
  const beside = () => {
    if (!feeling) return null;
    if (spot) return t(small ? `patterns.spot.${spot}` : `patterns.inYour.${spot}`);
    return withFeeling === 0 ? t('patterns.notSaved') : t('patterns.times', { count: withFeeling });
  };

  function empty(): string {
    const nothing = all ? '' : t('patterns.noneMonth', { month: monthName(month) });
    if (day) return days.has(day) ? t(spot ? 'patterns.noneDaySpot' : 'patterns.noPlace') : t('patterns.noneDay');
    if (feeling && spot) return all ? t('patterns.noneFeelingEver', { feeling: nameOf(feeling, lang) }) : t('patterns.noneFeeling', { feeling: nameOf(feeling, lang), month: monthName(month) });
    return view.of.length === 0 ? nothing : t('patterns.noPlace');
  }

  function listTitle(): string {
    const name = feeling && nameOf(feeling, lang).toLocaleLowerCase(locale);
    if (feeling) return t(spot ? 'patterns.listFeelingSpot' : 'patterns.listFeeling', { feeling: name });
    if (day) return spot ? t('patterns.listDaySpot', { where: t(`patterns.inYour.${spot}`) }) : t('patterns.listDay');
    return t('patterns.listSpot');
  }

  const sideOf = (c: CheckIn): string => {
    if (day) return t(`patterns.${dayPartOf(c)}`);
    const key = dayKeyOfIso(c.createdAt);
    const date = keyToDate(key);
    if (all) return upperFirst((inYear(key) ? fmt.date : fmt.older).format(date), locale);
    return `${upperFirst(fmt.weekday.format(date), locale).replace('.', '')} ${date.getDate()}`;
  };

  function aside() {
    if (feeling || day || spot) {
      return (
        // On paper, so its edge is seen on any color of the section.
        <PillButton small variant="outline" label={t(all ? 'patterns.showAll' : 'patterns.wholeMonth')} onPress={() => setOpen(NOTHING)} style={{ backgroundColor: p.ground }} />
      );
    }
    if (list.length === 0 || (knows && !all)) return null;
    const key = all ? (narrow ? 'patterns.hintMonthShort' : 'patterns.hintMonth') : narrow ? 'patterns.hintDayShort' : 'patterns.hintDay';
    return <Text style={[type.footnote, ui.medium, { color: p.inkSoft }]}>{t(key)}</Text>;
  }

  function content() {
    if (error) return <Text style={[type.callout, styles.message, { color: p.danger }]}>{t(storageProblemKey(error))}</Text>;
    if (checkIns.length === 0) {
      return (
        <View style={styles.empty}>
          <Picture name="patterns-empty" />
          <Text style={[type.day, styles.center, { color: p.ink }]}>{t('patterns.empty')}</Text>
          <Text style={[type.callout, styles.center, { color: p.inkSoft }]}>{t('patterns.emptyHint')}</Text>
          <PillButton variant="outline" label={t('journal.checkIn')} onPress={() => checkInOn(today)} style={[styles.begin, { borderColor: p.ink }]} />
        </View>
      );
    }
    // One order for every month, so nothing moves when the month changes.
    const bubbles = known.filter(([id]) => id === feeling || here.has(id)).map(([id]) => ({ id, label: nameOf(id, lang), feeling: true }));
    // Until something has come up a few times, there is nothing to say about when and where it does.
    const most = (feeling || (tablet && !day)) && !spot && known.some(([, n]) => n >= LEAST) ? mostOf(view.of, lang) : null;
    const often = most && (most.part || most.where || most.who) ? most : null;
    const listed = view.listed.length > 0 || !tablet ? view.listed : list;
    const under = (
      <Glide id={what}>
        <Swap id={what}>
          {listed.length > 0 ? (
            <View style={[styles.list, tablet && styles.under]}>
              {often ? <View style={tablet && styles.often}><Often most={often} of={view.of.length} /></View> : null}
              <View style={tablet && styles.half}>
                <Moments columns={tablet ? 2 : 1} few={tall ? 12 : 8} title={view.listed.length > 0 ? listTitle() : t('patterns.listMonth', { month: monthName(month) })} checkIns={listed} side={sideOf} line={often !== null} onJournal={() => showInJournal(filterOf(listed, month === ALL ? null : month, open), 'patterns')} />
              </View>
            </View>
          ) : null}
        </Swap>
      </Glide>
    );
    return (
      <View style={[styles.page, tablet ? styles.tablet : wide ? styles.wide : styles.column, !wide && height >= 700 && styles.middle]}>
        <View style={wide && styles.columns}>
        <View style={wide && styles.half}>
          <Glide id={month}>
            <FeelingsRow items={bubbles} picked={feeling} onPick={(id) => pick(id === feeling ? NOTHING : { ...NOTHING, feeling: id })}>
              <Swap id={month}>
                {all ? (
                  <AllMonths months={months} days={days} open={open} name={(m) => monthName(m, !inYear(m))} onMonth={(m) => (show(m), setOpen(NOTHING))} />
                ) : (
                  <Month size={tablet ? Math.min(56, Math.floor((width / 2 - space.xl) / 7) - 5) : undefined} month={month} days={days} open={open} onDay={pickDay} />
                )}
              </Swap>
            </FeelingsRow>
          </Glide>
        </View>
        <View style={wide && (tablet ? styles.beside : styles.half)}>
          <Section tall={tablet} feelings={view.tops} of={view.of}>
            <View style={styles.head}>
              <Swap id={what} style={styles.title}>
                <Text accessibilityRole="header" aria-level={2} accessibilityLiveRegion="polite" style={[type.headline, figures, { color: p.ink }]}>
                  {title()}
                  {feeling ? <Text style={[type.footnote, { color: p.inkSoft }]}>{`   ${beside()}`}</Text> : null}
                </Text>
              </Swap>
              <Swap end id={feeling || day || spot ? 'back' : 'hint'}>
                <View style={styles.aside}>{aside()}</View>
              </Swap>
            </View>
            <View style={tablet && width >= 1200 && fontScale <= 1.1 && styles.large}><BodyWords id={what} within={month} paint={view.paint} tint={colorOf(view.tint)} labels={view.labels} empty={empty()} spots={spots} open={spot} onSpot={pickSpot} /></View>
          </Section>
          {tablet ? null : under}
        </View>
        </View>
        {tablet ? <View style={styles.across}>{under}</View> : null}
      </View>
    );
  }

  const choices = [...months.map((m) => ({ id: m, label: upperFirst(monthName(m), locale) })), { id: ALL, label: t('patterns.allTime') }];
  return (
    <View style={[styles.screen, { backgroundColor: p.ground, paddingTop: insets.top }]}>
      {header()}
      {checkIns.length > 0 ? (
        <Unfold open={choosing}>
          <View style={styles.months}>
            <Bubbles items={choices} picked={month} onPick={show} />
          </View>
        </Unfold>
      ) : null}
      {ready ? <ScrollView ref={scroller} style={styles.scroll}>{content()}</ScrollView> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  arrow: { width: HIT_CLOSE, height: HIT, alignItems: 'center', justifyContent: 'center' },
  name: { minWidth: 56, minHeight: HIT, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  roomy: { minWidth: 88 },
  months: { paddingHorizontal: space.lg, paddingBottom: 6 },
  page: { width: '100%', paddingBottom: 20 },
  column: { maxWidth: COLUMN },
  // Half of a tablet's screen is a little wider than the column.
  middle: { alignSelf: 'center' },
  wide: { maxWidth: COLUMN * 2 },
  columns: { flexDirection: 'row' },
  tablet: { maxWidth: 1180, alignSelf: 'center', paddingHorizontal: space.sm, paddingTop: space.sm },
  beside: { flex: 1, minWidth: 0, alignSelf: 'stretch' },
  large: { width: '74%', transform: [{ scale: 1.35 }], transformOrigin: 'bottom left' },
  across: { paddingTop: space.md },
  under: { gap: space.lg },
  often: { paddingTop: space.md, paddingHorizontal: space.xxl },
  half: { flex: 1, minWidth: 0 },
  // Large text puts the way back under the title.
  head: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', alignItems: 'center', justifyContent: 'space-between', columnGap: space.sm, minHeight: HIT },
  title: { flexGrow: 1, flexShrink: 1 },
  aside: { minHeight: HIT, justifyContent: 'center' },
  list: { paddingHorizontal: space.lg },
  message: { padding: space.lg },
  empty: { alignItems: 'center', paddingHorizontal: space.xxl, paddingTop: 40 },
  center: { textAlign: 'center', maxWidth: 270, marginTop: 6 },
  begin: { marginTop: 18, minHeight: HIT, paddingHorizontal: space.xl },
  pressed: { opacity: 0.6 },
  off: { opacity: 0.25 },
});
