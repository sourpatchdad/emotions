import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShell } from '../../app/shell';
import { keyToDate } from '../../domain/dates';
import { applyFilter, type Filter } from '../../domain/filter';
import type { Mention } from '../../domain/people';
import { findFamily } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { useCheckIns } from '../../storage';
import { storageProblemKey } from '../../storage/where';
import { space, type, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import { Picture } from '../../ui/art/Picture';
import { ScreenHeader } from '../../ui/ScreenHeader';
import { SegmentToggle } from '../../ui/SegmentToggle';
import { MOMENT, TimeMark } from '../../ui/TimeMark';
import { mix } from '../../ui/dayColor';
import { COLUMN, useFrame } from '../../ui/layout';
import { useToday } from '../../ui/useToday';
import { bandsOf } from '../wheel/felt';
import { feelingColor } from '../wheel/wheelColors';
import { FeltWheel } from './FeltWheel';
import { PatternSection, Row, type PatternRow, type SectionProps } from './PatternSection';
import { RANGES, patternsOf, spanOf, type Pair, type Range, type Word } from './patterns';

/** How much ink is in a bar that is not a feeling. */
const NEUTRAL = 0.35;

export default function PatternsScreen() {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const insets = useSafeAreaInsets();
  const { wide } = useFrame();
  const { ready, error, checkIns } = useCheckIns();
  const { showInJournal, checkInOn } = useShell();
  const today = useToday();
  const [range, setRange] = useState<Range>('30');

  const found = useMemo(() => patternsOf(checkIns, range, today, lang), [checkIns, range, today, lang]);
  const span = spanOf(range, today);
  const bands = useMemo(() => bandsOf(applyFilter(checkIns, spanOf(range, today), lang)), [checkIns, range, today, lang]);

  const numbers = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const n = (value: number) => numbers.format(value);
  /** Small numbers inside a sentence are words. */
  const said = (value: number) => (value <= 10 ? t(`patterns.number.${value}`) : n(value));
  /** A broad word reads "Just Joy", so it is not taken for every feeling in its family. */
  const nameOfWord = (w: Word) => (findFamily(w.id) ? t('checkIn.keep', { name: w.name }) : w.name);

  const neutral = mix(p.bg, p.ink, NEUTRAL);
  const colorOf = (w: Word) => (w.kind === 'feeling' && feelingColor(w.id)) || neutral;
  const open = (filter: Filter) => () => showInJournal({ ...span, ...filter }, 'patterns');

  type Counted = { id: string; text: string; count: number; color?: string; filter: Filter; mark?: React.ReactNode };
  const counted = (items: Counted[]): PatternRow[] => {
    return items.map(({ id, text, count, color, filter, mark }) => ({
      id,
      mark,
      text,
      count: n(count),
      bar: color && !found.few ? { share: count / found.checkIns, color } : undefined,
      label: `${t('patterns.row', { name: text, n: n(count), of: n(found.checkIns), count: found.checkIns })} ${t('patterns.opens')}`,
      onPress: open(filter),
    }));
  };

  /** A broad word opens the check-ins that kept to it, which are the ones counted. */
  const feeling = (w: Word): Filter => ({ feeling: w.id, ...(findFamily(w.id) ? { broadOnly: true } : {}) });

  const word = (w: Word): Counted => ({
    id: `${w.kind}:${w.id}`,
    text: nameOfWord(w),
    count: w.count,
    color: colorOf(w),
    filter: w.kind === 'feeling' ? feeling(w) : { sensation: w.id },
  });

  const mention = (m: Mention): Counted => ({
    id: m.key,
    text: m.name,
    count: m.count,
    color: neutral,
    filter: m.kind === 'who' ? { who: m.key } : { where: m.key },
  });

  const pair = ({ given, other, count, total }: Pair): PatternRow => {
    const kind = other.kind === 'sensation' ? 'body' : 'feeling';
    const text = t(count === total ? 'patterns.pairAll' : 'patterns.pairSome', {
      given: nameOfWord(given),
      other: nameOfWord(other),
      count: said(count),
      total: said(total),
    });
    return {
      id: `${given.id} ${other.id}`,
      text,
      label: `${text} ${t('patterns.opens')}`,
      onPress: open({ ...feeling(given), ...(kind === 'body' ? { sensation: other.id } : { alsoFeeling: other.id }) }),
    };
  };

  function sections(): SectionProps[] {
    const outOf = t('patterns.outOf', { n: n(found.checkIns), count: found.checkIns });
    const least = `${outOf} ${t('patterns.least')}`;
    const since = span.from && new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' }).format(keyToDate(span.from));
    return [
      { title: t('patterns.feelings'), hint: outOf, rows: counted(found.feelings.map(word)) },
      { title: t('patterns.sensations'), hint: outOf, rows: counted(found.sensations.map(word)) },
      { title: t('patterns.together'), rows: found.together.map(pair) },
      { title: t('patterns.inBody'), rows: found.inBody.map(pair) },
      {
        title: t('patterns.time'),
        hint: outOf,
        across: true,
        rows: counted(found.parts.map(({ part, count }) => ({ id: part, mark: <TimeMark moment={MOMENT[part]} size={48} />, text: t(`patterns.${part}`), count, color: neutral, filter: { part } }))),
      },
      { title: t('patterns.people'), hint: least, rows: counted(found.people.map(mention)) },
      { title: t('patterns.places'), hint: least, rows: counted(found.places.map(mention)) },
      { title: t('patterns.firsts'), hint: t('patterns.firstsHint', { date: since }), rows: counted(found.firsts.map(word)) },
    ].filter((s) => s.rows.length > 0);
  }

  const message = (text: string, color: string) => <Text style={[type.callout, { color }]}>{text}</Text>;

  function content() {
    if (error) return message(t(storageProblemKey(error)), p.danger);
    if (checkIns.length === 0) {
      return (
        <View style={styles.empty}>
          <Picture name="patterns-empty" />
          <Text style={[type.headline, { color: p.ink }]}>{t('patterns.empty')}</Text>
          {message(t('patterns.emptyHint'), p.inkSoft)}
          <PillButton variant="outline" label={t('journal.checkIn')} onPress={() => checkInOn(today)} style={styles.begin} />
        </View>
      );
    }
    if (found.checkIns === 0) return message(t('patterns.none', { days: range }), p.inkSoft);
    const shown = sections();
    const columns = wide && shown.length > 1 ? [shown.filter((_, i) => i % 2 === 0), shown.filter((_, i) => i % 2 === 1)] : [shown];
    const total = t('patterns.checkIns', { n: n(found.checkIns), count: found.checkIns });
    const [starred] = counted([{ id: 'starred', text: t('patterns.starred'), count: found.starred, filter: { starred: true } }]);
    return (
      <>
        <View style={columns.length > 1 && styles.half}>
          <FeltWheel bands={found.few ? [] : bands}>{t('patterns.summary', { checkIns: total, n: n(found.days), count: found.days })}</FeltWheel>
          {found.few ? <Text style={[type.footnote, { color: p.inkSoft }]}>{t('patterns.few')}</Text> : null}
          {found.starred > 0 ? <Row {...starred} /> : null}
        </View>
        <View style={styles.columns}>
          {columns.map((column, i) => (
            <View key={i} style={styles.column}>
              {column.map((s) => (
                <PatternSection key={`${range} ${s.title}`} {...s} />
              ))}
            </View>
          ))}
        </View>
        <Text style={[type.footnote, { color: p.inkSoft }]}>{t('patterns.closing')}</Text>
      </>
    );
  }

  const frame = { maxWidth: wide ? COLUMN * 2 : COLUMN };

  return (
    <View style={[styles.screen, { backgroundColor: p.bg, paddingTop: insets.top }]}>
      <ScreenHeader title={t('patterns.title')} />
      {checkIns.length > 0 ? (
        // Scrolls sideways only when large text makes the ranges wider than the screen.
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.ranges, frame]} contentContainerStyle={styles.toggle}>
          <SegmentToggle
            palette={p}
            label={t('patterns.range')}
            options={RANGES.map((key) => ({ key, label: t(key === 'all' ? 'patterns.daysAll' : `patterns.days${key}`) }))}
            value={range}
            onChange={setRange}
          />
        </ScrollView>
      ) : null}
      {ready ? (
        <ScrollView style={styles.scroll}>
          <View style={[frame, styles.page]}>{content()}</View>
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  ranges: { flexGrow: 0 },
  toggle: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  scroll: { flex: 1 },
  page: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.xl },
  empty: { gap: space.xs },
  begin: { alignSelf: 'flex-start', marginTop: space.lg },
  half: { width: '50%', paddingRight: space.xl / 2 },
  columns: { flexDirection: 'row', gap: space.xl },
  column: { flex: 1, gap: space.xl },
});
