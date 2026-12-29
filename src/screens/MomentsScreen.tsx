import React, { useCallback, useMemo, useState } from 'react';
import { Platform, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { localeTag } from '../i18n/locale';
import { useCheckIns } from '../db';
import type { CheckIn, EntryRecord } from '../db/types';
import { labelFor } from '../data/lookup';
import { HIT, figures, headingFace, space, type, usePalette } from '../theme';
import { useHelp } from '../components/help/Tour';
import { recentContext } from '../components/checkin/recentContext';
import { CheckInDetailSheet } from '../components/history/CheckInDetailSheet';
import { COLUMN_MAX } from '../components/history/calendarLayout';
import { keyToDate, type Lang } from '../components/history/dates';
import MomentRow, { type MomentFormats } from '../components/moments/MomentRow';
import { SearchField } from '../components/moments/SearchField';
import { DropDown, type Line } from '../components/moments/DropDown';
import { fits, levelsOf, type By, type Level, type Show, type Steps } from '../components/moments/path';
import { searchCheckIns } from '../components/moments/searchMoments';
import { coreColor } from '../components/history/coreColor';
import { byMonth, hasNote } from '../components/moments/moments';

const IOS = Platform.OS === 'ios';
const LINES = { feeling: ['emotion', 'feeling', 'signal'], body: ['where', 'signal', 'feeling'] } as const;

/** The next line down opens by itself while there is something to choose on it. */
function openNext(levels: readonly Level[]): number | null {
  const last = levels[levels.length - 1];
  return last && last.picked == null ? levels.length : null;
}

/** Every moment a feeling was named or felt in the body, with its date and what was written. */
export default function MomentsScreen() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const lang: Lang = (i18n.language ?? 'en').startsWith('es') ? 'es' : 'en';
  const locale = localeTag(lang);
  const { ready, error, checkIns, update, remove } = useCheckIns();

  const [openId, setOpenId] = useState<string | null>(null);

  const [picked, setPicked] = useState<Show>('latest');
  const [steps, setSteps] = useState<Steps>([]);
  /** The line of the drop-down that is open. */
  const [line, setLine] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';

  const anyStarred = useMemo(() => checkIns.some((c) => c.starred), [checkIns]);
  const show: Show = picked === 'starred' && !anyStarred ? 'latest' : picked;
  const by: By | null = show === 'feeling' || show === 'body' ? show : null;
  const levels = useMemo(() => (by ? levelsOf(checkIns, by, steps) : []), [checkIns, by, steps]);
  const path = useMemo(() => levels.flatMap((l) => l.picked ?? []), [levels]);
  const lead = useMemo(() => (by && !searching ? (e: EntryRecord) => fits(e, by, path) : null), [by, path, searching]);

  const choose = (at: number, key: string | null) => {
    if (at === 0) {
      const next = key as Show;
      setPicked(next);
      setSteps([]);
      const first = next === 'feeling' || next === 'body' ? levelsOf(checkIns, next, []) : [];
      setLine(openNext(first));
      return;
    }
    const next = [...path.slice(0, at - 1), ...(key ? [key] : [])];
    setSteps(next);
    setLine(key && by ? openNext(levelsOf(checkIns, by, next)) : null);
  };

  const shown = useMemo(() => {
    if (searching) return searchCheckIns(checkIns, query, (id) => labelFor(id, lang));
    if (lead) return checkIns.filter((c) => c.entries.some(lead));
    return checkIns.filter((c) => (show === 'starred' ? c.starred : hasNote(c)));
  }, [checkIns, searching, query, lang, lead, show]);
  const sections = useMemo(() => byMonth(shown), [shown]);

  const formats = useMemo<MomentFormats>(
    () => ({
      weekday: new Intl.DateTimeFormat(locale, { weekday: 'short' }),
      time: new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }),
      spoken: new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    }),
    [locale],
  );
  const monthFmt = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }), [locale]);
  const monthName = (key: string) => {
    const name = monthFmt.format(keyToDate(`${key}-01`));
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  };

  const open = useCallback((c: CheckIn) => setOpenId(c.id), []);
  const close = useCallback(() => setOpenId(null), []);
  const openCheckIn = useMemo(() => checkIns.find((c) => c.id === openId) ?? null, [checkIns, openId]);
  const recent = useMemo(() => recentContext(checkIns), [checkIns]);

  const gutter = insets.left + insets.right + space.lg * 2;
  let message: string | null = null;
  if (error) message = t('history.loadError');
  else if (ready && checkIns.length === 0) message = t('moments.empty');
  else if (ready && searching && shown.length === 0) message = t('moments.noResults', { query: query.trim() });
  else if (ready && shown.length === 0) message = t('moments.noNotes');

  const nameOf = (labelId: string, at: number) => (by === 'body' && at === 0 ? t(`body.${labelId}`) : labelFor(labelId, lang));
  const lines: Line[] = [
    {
      label: t('moments.show'),
      picked: show,
      options: [
        { key: 'latest', label: t('moments.latest') },
        ...(anyStarred ? [{ key: 'starred', label: t('moments.starred') }] : []),
        { key: 'feeling', label: t('moments.byFeeling') },
        { key: 'body', label: t('moments.byBody') },
      ],
    },
    ...levels.map((level, at) => ({
      label: t(`moments.line.${LINES[by!][at]}`),
      picked: level.picked,
      fixed: level.only,
      options: [
        ...(level.only ? [] : [{ key: null, label: t('moments.any') }]),
        ...level.choices.map((c) => {
          const name = nameOf(c.labelId, at);
          return {
            key: c.key,
            label: name,
            count: c.count,
            dot: (c.coreId && coreColor(c.coreId, p.scheme)) || undefined,
            spoken: t('moments.pick', { name, count: c.count }),
          };
        }),
      ],
    })),
  ];

  const help = useHelp('moments', ready && checkIns.length > 0);
  const header = (
    <View>
      <View style={styles.title}>
        <Text accessibilityRole="header" style={[type.display, { color: p.ink }]}>
          {t('moments.title')}
        </Text>
        <View style={styles.help}>{help.button}</View>
      </View>
      {ready && !error && checkIns.length > 0 ? (
        <>
          <View ref={help.at('search')} collapsable={false}>
            <SearchField palette={p} value={query} onChange={setQuery} />
          </View>
          {searching ? null : (
            <View ref={help.at('show')} collapsable={false}>
              <DropDown palette={p} lines={lines} open={line} onOpen={setLine} onPick={choose} />
            </View>
          )}
        </>
      ) : null}
      {(searching || show !== 'latest') && shown.length > 0 ? (
        <Text accessibilityLiveRegion="polite" style={[type.footnote, figures, styles.count, { color: p.inkSoft }]}>
          {t('moments.count', { count: shown.length })}
        </Text>
      ) : null}
      {message ? (
        <Text accessibilityRole={error ? 'alert' : undefined} style={[type.callout, styles.message, { color: p.inkSoft }]}>
          {message}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.page, { backgroundColor: p.bg }]}>
      <SectionList
        style={{ backgroundColor: p.bg }}
        contentInsetAdjustmentBehavior={IOS ? 'automatic' : undefined}
        contentContainerStyle={[
          styles.content,
          {
            maxWidth: COLUMN_MAX + gutter,
            paddingTop: (IOS ? 0 : insets.top) + space.sm,
            paddingLeft: insets.left + space.lg,
            paddingRight: insets.right + space.lg,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        sections={sections}
        keyExtractor={(c) => c.id}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={header}
        // Over the first month, so the bubbles keep their whole touch target.
        ListHeaderComponentStyle={styles.header}
        ListFooterComponent={
          <Text style={[type.footnote, styles.privacy, { color: p.inkSoft }]}>{t('history.privacy')}</Text>
        }
        renderSectionHeader={({ section }) => (
          <Text accessibilityRole="header" style={[type.callout, headingFace, figures, styles.month, { color: p.ink }]}>
            {monthName(section.key)}
          </Text>
        )}
        renderItem={({ item, index }) => (
          <MomentRow
            checkIn={item}
            lead={lead}
            signals={by === 'body' && !searching}
            palette={p}
            lang={lang}
            formats={formats}
            first={index === 0}
            onOpen={open}
          />
        )}
      />
      <CheckInDetailSheet
        checkIn={openCheckIn}
        lang={lang}
        recent={recent}
        onClose={close}
        onSave={update}
        onDelete={remove}
      />
      {help.layer}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  help: { marginRight: -space.md },
  content: { width: '100%', alignSelf: 'center', paddingBottom: space.xxl },
  // As tall as History's title row, so the title holds still between the tabs.
  title: { minHeight: HIT, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.sm },
  count: { marginTop: space.md },
  header: { zIndex: 1 },
  message: { marginTop: space.lg },
  month: { marginTop: space.md },
  privacy: { marginTop: space.xl },
});
