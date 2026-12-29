import React, { useCallback, useMemo, useState } from 'react';
import { Platform, SectionList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { localeTag } from '../i18n/locale';
import { useCheckIns } from '../db';
import type { CheckIn } from '../db/types';
import { labelFor } from '../data/lookup';
import { HIT, bubble, figures, headingFace, space, type, ui, usePalette } from '../theme';
import { ChoicePill } from '../components/ui/ChoicePill';
import { recentContext } from '../components/checkin/recentContext';
import { CheckInDetailSheet } from '../components/history/CheckInDetailSheet';
import { COLUMN_MAX } from '../components/history/calendarLayout';
import { keyToDate, type Lang } from '../components/history/dates';
import FeelingArc from '../components/moments/FeelingArc';
import MomentRow, { type MomentFormats } from '../components/moments/MomentRow';
import BodyList from '../components/moments/BodyList';
import { SearchField } from '../components/moments/SearchField';
import { areaMoments, feelingsFelt, feltAt, signalMoments, type BodyPick } from '../components/moments/bodyMoments';
import { searchCheckIns } from '../components/moments/searchMoments';
import { coreColor } from '../components/history/coreColor';
import { SegmentToggle } from '../components/ui/SegmentToggle';
import { StarIcon } from '../components/ui/Icons';
import type { BodyAreaId } from '../data/bodyAreas';
import { byMonth, coreMoments, hasNote, momentsOf, nuanceMoments } from '../components/moments/moments';

const IOS = Platform.OS === 'ios';
/** Wide enough to tap on a tablet without pushing the list off the page. */
const ARC_MAX = 420;

type By = 'feeling' | 'body';

/** Every moment a feeling was named or felt in the body, with its date and what was written. */
export default function MomentsScreen() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, i18n } = useTranslation();
  const lang: Lang = (i18n.language ?? 'en').startsWith('es') ? 'es' : 'en';
  const locale = localeTag(lang);
  const { ready, error, checkIns, update, remove } = useCheckIns();

  const [coreId, setCoreId] = useState<string | null>(null);
  const [pickedNuance, setPickedNuance] = useState<string | null>(null);
  const [notesOnly, setNotesOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const [by, setBy] = useState<By>('feeling');
  const [area, setArea] = useState<BodyAreaId | null>(null);
  const [pickedSignal, setPickedSignal] = useState<string | null>(null);
  const [starredOnly, setStarredOnly] = useState(false);
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';

  const switchTo = useCallback((next: By) => {
    setBy(next);
    setStarredOnly(false);
    setCoreId(null);
    setArea(null);
    setPickedNuance(null);
    setPickedSignal(null);
  }, []);
  const pickArea = useCallback((id: BodyAreaId) => {
    setArea((was) => (was === id ? null : id));
    setPickedSignal(null);
    setPickedNuance(null);
  }, []);
  const pickCore = useCallback((id: string) => {
    setCoreId((was) => (was === id ? null : id));
    setPickedNuance(null);
  }, []);

  const counts = useMemo(() => coreMoments(checkIns), [checkIns]);
  // Before a feeling is picked, the page reads as the latest notes.
  const anyStarred = useMemo(() => checkIns.some((c) => c.starred), [checkIns]);
  const areas = useMemo(() => (by === 'body' ? areaMoments(checkIns) : []), [by, checkIns]);
  const signals = useMemo(() => (area ? signalMoments(checkIns, area) : []), [area, checkIns]);
  const signal = signals.some((s) => s.signal === pickedSignal) ? pickedSignal : null;
  const body = useMemo<BodyPick | null>(() => (area && !searching ? { area, signal } : null), [area, signal, searching]);
  /** Nothing picked: the latest notes, or the starred check-ins. */
  const idle = !searching && !coreId && !body;
  const starredShown = idle && anyStarred && starredOnly;
  const about = useMemo(() => {
    if (searching) return searchCheckIns(checkIns, query, (id) => labelFor(id, lang));
    if (body) return checkIns.filter((c) => c.entries.some((e) => feltAt(e, body)));
    if (starredShown) return checkIns.filter((c) => c.starred);
    return momentsOf(checkIns, { coreId, nuanceId: null, notesOnly: !coreId });
  }, [checkIns, coreId, body, searching, query, lang, starredShown]);
  const nuances = useMemo(
    () => (searching ? [] : body ? feelingsFelt(about, body) : coreId ? nuanceMoments(about, coreId) : []),
    [about, coreId, body, searching],
  );
  // Deleting or editing its last check-in lets a feeling go.
  const nuanceId = nuances.some((n) => n.id === pickedNuance) ? pickedNuance : null;
  const noted = useMemo(() => about.filter(hasNote).length, [about]);
  // Nothing to choose when every moment has a note, or none does.
  const canNarrow = !idle && !body && !searching && noted > 0 && noted < about.length;
  const onlyNoted = canNarrow && notesOnly;
  const shown = useMemo(
    () =>
      body || searching
        ? about
        : momentsOf(about, { coreId, nuanceId, notesOnly: onlyNoted }),
    [about, coreId, body, searching, nuanceId, onlyNoted],
  );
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

  const name = searching
    ? t('moments.results')
    : body
      ? signal
        ? labelFor(signals.find((s) => s.signal === signal)!.id, lang)
        : t(`body.${body.area}`)
      : coreId
        ? labelFor(coreId, lang)
        : starredShown
          ? t('moments.starred')
          : null;
  const gutter = insets.left + insets.right + space.lg * 2;
  let message: string | null = null;
  if (error) message = t('history.loadError');
  else if (ready && checkIns.length === 0) message = t('moments.empty');
  else if (ready && searching && shown.length === 0) message = t('moments.noResults', { query: query.trim() });
  else if (ready && shown.length === 0) message = name ? t('moments.none', { name }) : t('moments.noNotes');

  const header = (
    <View>
      <View style={styles.title}>
        <Text accessibilityRole="header" style={[type.display, { color: p.ink }]}>
          {t('moments.title')}
        </Text>
        {ready && !error && checkIns.length > 0 && !searching ? (
          <SegmentToggle
            palette={p}
            label={t('moments.byLabel')}
            options={[
              { key: 'feeling', label: t('moments.byFeeling') },
              { key: 'body', label: t('moments.byBody') },
            ]}
            value={by}
            onChange={switchTo}
          />
        ) : null}
      </View>
      {ready && !error && checkIns.length > 0 ? <SearchField palette={p} value={query} onChange={setQuery} /> : null}
      {searching ? null : (
        <Text style={[type.callout, styles.hint, { color: p.inkSoft }]}>
          {t(by === 'body' ? 'moments.bodyHint' : 'moments.hint')}
        </Text>
      )}
      {searching || error ? null : by === 'body' ? (
        <BodyList palette={p} areas={areas} picked={area} onPick={pickArea} />
      ) : (
        <View style={styles.arc}>
          <FeelingArc
            palette={p}
            lang={lang}
            width={Math.min(width - gutter, ARC_MAX)}
            counts={counts}
            picked={coreId}
            onPick={pickCore}
          />
        </View>
      )}
      {name || shown.length > 0 ? (
        <View style={styles.about}>
          <Text accessibilityRole="header" style={[type.headline, styles.aboutName, { color: p.ink }]}>
            {name ?? t('moments.latest')}
          </Text>
          {name && !starredShown && shown.length > 0 ? (
            <Text accessibilityLiveRegion="polite" style={[type.footnote, figures, { color: p.inkSoft }]}>
              {t('moments.count', { count: shown.length })}
            </Text>
          ) : null}
          {idle && anyStarred ? (
            <ChoicePill
              label={t('moments.starred')}
              mark={<StarIcon size={14} color={p.ink} filled={starredShown} />}
              selected={starredShown}
              onPress={() => setStarredOnly(!starredOnly)}
            />
          ) : null}
        </View>
      ) : null}
      {body && signals.length > 1 ? (
        <View style={styles.pills}>
          {signals.map((s) => (
            <ChoicePill
              key={s.signal}
              label={labelFor(s.id, lang)}
              count={s.count}
              selected={signal === s.signal}
              onPress={() => {
                setPickedSignal(signal === s.signal ? null : s.signal);
                setPickedNuance(null);
              }}
              accessibilityLabel={t('moments.pick', { name: labelFor(s.id, lang), count: s.count })}
            />
          ))}
        </View>
      ) : null}
      {/* The answer, not another choice: plain words, so the pills above are the only things to tap. */}
      {body && nuances.length > 0 ? (
        <View style={styles.felt}>
          <Text style={[type.footnote, { color: p.inkSoft }]}>{t('moments.namedWith')}</Text>
          <View style={styles.names}>
            {nuances.map((n) => (
              <View key={n.id} accessible style={styles.feltName}>
                <View style={[styles.dot, { backgroundColor: coreColor(n.id.split('.')[0], p.scheme) ?? p.inkSoft }]} />
                <Text style={[type.callout, ui.medium, figures, { color: p.ink }]}>
                  {labelFor(n.id, lang)} <Text style={{ color: p.inkSoft }}>{n.count}</Text>
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {!body && (nuances.length > 1 || canNarrow) ? (
        <View style={styles.pills}>
          {nuances.length > 1
            ? nuances.map((n) => (
                <ChoicePill
                  key={n.id}
                  label={labelFor(n.id, lang)}
                  count={n.count}
                  selected={nuanceId === n.id}
                  onPress={() => setPickedNuance(nuanceId === n.id ? null : n.id)}
                  accessibilityLabel={t('moments.pick', { name: labelFor(n.id, lang), count: n.count })}
                />
              ))
            : null}
          {canNarrow ? (
            <ChoicePill label={t('moments.withNotes')} selected={onlyNoted} onPress={() => setNotesOnly(!onlyNoted)} />
          ) : null}
        </View>
      ) : null}
      {message ? (
        <Text accessibilityRole={error ? 'alert' : undefined} style={[type.callout, styles.message, { color: p.inkSoft }]}>
          {message}
        </Text>
      ) : null}
    </View>
  );

  return (
    <>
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
            coreId={searching ? null : coreId}
            body={body}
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
    </>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', alignSelf: 'center', paddingBottom: space.xxl },
  // As tall as History's title row, so the title holds still between the tabs.
  title: { minHeight: HIT, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.sm },
  hint: { marginTop: space.md },
  felt: { marginTop: space.md, gap: space.xs },
  names: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.xs },
  feltName: { flexDirection: 'row', alignItems: 'center', gap: bubble.gap },
  dot: { width: 10, height: 10, borderRadius: 5 },
  header: { zIndex: 1 },
  arc: { alignItems: 'center', marginTop: space.lg },
  about: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, marginTop: space.lg },
  aboutName: { flexGrow: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap, marginTop: space.sm },
  message: { marginTop: space.lg },
  month: { marginTop: space.md },
  privacy: { marginTop: space.xl },
});
