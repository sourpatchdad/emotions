import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, BackHandler, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getLocales } from 'expo-localization';
import EmotionWheel, { buildSegments, wheelLayout, type SegmentData } from '../../components/EmotionWheel';
import { getEmotions } from '../data/lookup';
import { coreColor } from '../components/history/coreColor';
import { dayKey, dayKeyOfIso, keyToDate, shiftDays, weekRange, weekStartFor } from '../components/history/dates';
import type { Language } from '../i18n';
import { localeTag } from '../i18n/locale';
import { useCheckIns } from '../db';
import type { Ring } from '../types';
import { HIT, bubble, figures, radius, space, type, ui, usePalette } from '../theme';
import { NO_PICKS, entriesFrom, freeWheel, stageFor, stepBack, tap, wheelA11y, wholeWheel, zoomOf, type Picks } from '../components/checkin/wheelSelection';
import { ContextSheet, type CheckInContext } from '../components/checkin/ContextSheet';
import { DayArc, dayArcSpace, roomFor, type DayPart } from '../components/checkin/DayArc';
import { WeekRings, type DayFeelings } from '../components/checkin/WeekRings';
import { recentContext } from '../components/checkin/recentContext';
import { PARTS, clampWhen, minutesOf, partHasCome, partOf, startWhen, toDate, type When } from '../components/checkin/when';
import { PillButton } from '../components/ui/PillButton';
import { CheckIcon, CloseIcon } from '../components/ui/Icons';
import { useHelp } from '../components/help/Tour';
import { Tap } from '../components/ui/Tap';

/** Centered lines stay short, so a second line is never one stray word. */
const LINE_MAX = 312;

type Props = {
  /** The past day being logged, chosen in History. Null logs now. */
  day?: string | null;
  /** Goes up each time History asks for `day`. */
  visit?: number;
  /** Goes up each time the open tab is tapped again, to start over. */
  reset?: number;
  /** False while another tab covers this one. The screen stays mounted behind it. */
  onScreen?: () => boolean;
  onClearDay?: () => void;
  /** Set when the check-in was started in History. Called with the saved day, to go back to it. */
  onLogged?: (day: string) => void;
};

/** The time, kept fresh to the minute and whenever the app comes back. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 60_000);
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return now;
}

const always = () => true;

export default function CheckInScreen({ day = null, visit = 0, reset = 0, onScreen = always, onClearDay, onLogged }: Props) {
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const lang = (i18n.language?.slice(0, 2) === 'es' ? 'es' : 'en') as Language;
  const locale = localeTag(lang);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { save, checkIns } = useCheckIns();
  const recent = useMemo(() => recentContext(checkIns), [checkIns]);
  const dayFmt = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }), [locale]);

  const emotions = useMemo(() => getEmotions(lang), [lang]);
  const built = useMemo(() => buildSegments(emotions), [emotions]);

  // ---- When ----
  const now = useNow();
  const today = dayKey(now);
  const weekStart = weekStartFor(lang, getLocales()[0]?.regionCode);
  const weekOf = (key: string) => dayKey(weekRange(keyToDate(key), weekStart).start);
  /** Null logs now. */
  const [when, setWhen] = useState<When | null>(() => (day ? startWhen(day, new Date()) : null));
  const selectedDay = when?.day ?? today;
  const selectedWeek = weekOf(selectedDay);
  /** A week swiped to. Null shows the selected day's, which moves on by itself at midnight. */
  const [browsedWeek, setBrowsedWeek] = useState<string | null>(null);
  const week = browsedWeek ?? selectedWeek;
  const part: DayPart = when?.allDay ? 'allDay' : partOf(when?.minutes ?? minutesOf(now));

  function chooseWhen(next: When | null) {
    setWhen(next);
    setBrowsedWeek(null);
  }

  const lastVisit = useRef(visit);
  useEffect(() => {
    if (lastVisit.current === visit) return;
    lastVisit.current = visit;
    chooseWhen(day ? startWhen(day, new Date()) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit, day]);

  function chooseDay(key: string) {
    setSavedNotice(null);
    if (day && key !== day) onClearDay?.();
    if (key === today && part !== 'allDay') return chooseWhen(null);
    const minutes = part === 'allDay' ? PARTS.morning : PARTS[part];
    chooseWhen(clampWhen({ day: key, minutes, ...(part === 'allDay' ? { allDay: true } : {}) }, new Date()));
  }

  function choosePart(next: DayPart) {
    setSavedNotice(null);
    const at = new Date();
    if (next === 'allDay') return chooseWhen({ ...(when ?? startWhen(null, at)), allDay: true });
    // The part of today it is already means now, to the minute.
    if (selectedDay === dayKey(at) && next === partOf(minutesOf(at))) return chooseWhen(null);
    chooseWhen(clampWhen({ day: selectedDay, minutes: PARTS[next] }, at));
  }

  // ---- What ----
  const [picks, setPicks] = useState<Picks>(NO_PICKS);
  const [hover, setHover] = useState<SegmentData | null>(null);
  const [full, setFull] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const saveInFlight = useRef(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);

  const entries = useMemo(() => entriesFrom(built, picks), [built, picks]);
  const free = useMemo(() => freeWheel(built, picks), [built, picks]);
  const zoom = useMemo(() => zoomOf(built, picks), [built, picks]);
  const zoomed = zoom.core != null;
  const missing = picks.list.find((x) => x.symptom == null);
  const ready = entries.length > 0 && !missing;

  function change(next: Picks | null) {
    setSavedNotice(null);
    setHover(null);
    setFull(next === null);
    if (next) setPicks(next);
  }

  // Android's back button zooms out before it leaves the screen. The wheel stays zoomed behind the
  // other tabs, where the button is theirs.
  const zoomOut = useRef(() => {});
  const shown = useRef(onScreen);
  shown.current = onScreen;
  zoomOut.current = () => change(stepBack(built, picks));
  useEffect(() => {
    if (!zoomed || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!shown.current()) return false;
      zoomOut.current();
      return true;
    });
    return () => sub.remove();
  }, [zoomed]);

  function startOver() {
    setPicks(NO_PICKS);
    setHover(null);
    setFull(false);
  }

  const lastReset = useRef(reset);
  useEffect(() => {
    if (lastReset.current === reset) return;
    lastReset.current = reset;
    startOver();
    setSavedNotice(null);
    chooseWhen(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reset]);

  function openSheet() {
    setSaveError(null);
    setSheetOpen(true);
  }

  async function saveCheckIn(ctx: CheckInContext) {
    // A second press can arrive before React disables the button.
    if (saveInFlight.current || !ready) return;
    saveInFlight.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const at = ctx.when ? toDate(ctx.when) : null;
      await save({
        ...(at ? { createdAt: at.toISOString() } : {}),
        ...(ctx.when?.allDay ? { allDay: true } : {}),
        direction: picks.list[0].direction,
        entries,
        who: ctx.who,
        what: ctx.what,
        where: ctx.where,
      });
      chooseWhen(null);
      setSheetOpen(false);
      startOver();
      const past = at && dayKey(at) !== dayKey(new Date());
      const notice = past ? t('checkIn.savedTo', { date: dayFmt.format(at) }) : t('checkIn.saved');
      AccessibilityInfo.announceForAccessibility(notice);
      if (onLogged) {
        // Back to the day in History, where the new check-in is the confirmation.
        onLogged(dayKey(at ?? new Date()));
        return;
      }
      setSavedNotice(notice);
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      noticeTimer.current = setTimeout(() => setSavedNotice(null), 4000);
    } catch {
      setSaveError(t('checkIn.saveFailed'));
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  }

  // ---- Layout ----
  // One fixed budget for everything above the wheel, so it never resizes between picks. The
  // bottom tab bar is about 49pt plus the home indicator.
  const available = height - insets.top - insets.bottom - 49;
  const layout = wheelLayout(width, available);
  const above = available - layout.height;
  const room = roomFor(above);
  const compact = room !== 'full';
  const tight = room === 'tight';
  /** Room to explain a pick, and for air around the words. An iPhone SE has neither. */
  const airy = above >= 300;

  // ---- Words ----
  const title = useMemo(() => {
    const first = (text: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
    const selected = keyToDate(selectedDay);
    if (selectedWeek !== week) {
      // Looking at another week: say which one.
      const fmt = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
      return first(t('history.weekRange', { start: fmt.format(keyToDate(week)), end: fmt.format(keyToDate(shiftDays(week, 6))) }));
    }
    if (week !== weekOf(today)) return first(dayFmt.format(selected));
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(selected);
    return first(part === 'allDay' ? weekday : t(`checkIn.${part}`, { day: weekday }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDay, selectedWeek, week, today, part, locale, dayFmt, t]);

  const byDay = useMemo(() => {
    const map = new Map<string, DayFeelings>();
    for (const c of checkIns) {
      const key = dayKeyOfIso(c.createdAt);
      const d = map.get(key) ?? { cores: [], checkIns: 0 };
      d.cores.push(...c.entries.map((e) => e.coreId));
      d.checkIns += 1;
      map.set(key, d);
    }
    return map;
  }, [checkIns]);
  const picking = picks.list.map((x) => built.core[built.nuance[x.nuance].parent].id);

  let lead: string | null = null;
  let line: string | null = null;
  /** What the latest pick means, where there is room for it. */
  let blurb: string | null = null;
  if (hover) {
    lead = hover.name;
    line = hover.blurb;
  } else if (full) {
    line = t('checkIn.full');
  } else if (missing) {
    line = t(when ? 'prompt.nextSymptomPast' : 'prompt.nextSymptom');
    // With two waiting, which one is asked about matters more than what it means.
    if (picks.list.length > 1) lead = built.nuance[missing.nuance].name;
    else blurb = built.nuance[missing.nuance].blurb;
  } else if (picks.core != null) {
    lead = built.core[picks.core].name;
    line = t('prompt.nextNuance');
    blurb = built.core[picks.core].blurb;
  } else if (picks.list.length === 0) {
    lead = savedNotice ?? t('checkIn.ask');
  }

  // Beside a pill, a small phone has room for one line. The wheel names what was tapped.
  if (line && !hover && !airy && picks.list.length > 0) lead = null;

  /** A held word needs all the room on a small phone, so the pills wait under it. */
  const crowded = !!hover && !airy;

  const summary = picks.list.map((x) => {
    const nuance = built.nuance[x.nuance];
    const core = built.core[nuance.parent];
    return {
      name: nuance.name,
      detail: x.symptom == null ? '' : built.symptom[x.symptom].name,
      color: coreColor(core.id, p.scheme) ?? p.inkFaint,
    };
  });

  const partOff = useCallback(
    (x: DayPart) => x !== 'allDay' && !partHasCome(x, selectedDay, now),
    [selectedDay, now],
  );

  const help = useHelp('checkIn');

  const pills =
    summary.length > 0 ? (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.pills}
        contentContainerStyle={styles.pillRow}
      >
        {summary.map((x, i) => (
          <Tap
            key={x.name}
            accessibilityRole="button"
            accessibilityLabel={t('checkIn.removeEntry', { name: [x.name, x.detail].filter(Boolean).join(', ') })}
            onPress={() => change({ list: picks.list.filter((_, n) => n !== i), core: null })}
            hitSlop={bubble.slop.small}
            style={({ pressed }) => [
              styles.pill,
              { backgroundColor: p.surface, borderColor: p.hair, opacity: pressed ? 0.6 : 1 },
            ]}
          >
            {/* Hollow until its body signal is picked. */}
            <View style={[styles.dot, { borderColor: x.color, backgroundColor: x.detail ? x.color : 'transparent' }]} />
            <Text style={[type.callout, ui.medium, { color: p.ink }]}>{x.name}</Text>
            <CloseIcon color={p.inkSoft} />
          </Tap>
        ))}
      </ScrollView>
    ) : null;

  return (
    <View style={[styles.screen, { backgroundColor: p.bg, paddingTop: insets.top }]}>
      <View style={[styles.inner, { marginBottom: dayArcSpace(room) }]}>
        <View>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[type.title, figures, styles.title, compact && styles.compactTitle, { color: p.ink }]}
          >
            {title}
          </Text>
          <View style={[styles.help, compact && styles.compactHelp]}>{help.button}</View>
        </View>
        <View ref={help.at('week')} collapsable={false}>
          <WeekRings
            width={Math.min(width, 560)}
            thisWeek={weekOf(today)}
            today={today}
            selected={selectedDay}
            week={week}
            onWeek={(start) => setBrowsedWeek(start === selectedWeek ? null : start)}
            onSelect={chooseDay}
            byDay={byDay}
            picking={picking}
            locale={locale}
            weekStart={weekStart}
          />
        </View>

        <ScrollView style={styles.flex} contentContainerStyle={[styles.panel, !airy && styles.closePanel, tight && styles.tightPanel]} keyboardShouldPersistTaps="handled">
          {crowded ? null : pills}

          {lead || line ? (
            <View accessibilityLiveRegion="polite" style={[styles.words, summary.length === 0 && !compact && styles.airy, (tight || crowded) && styles.tightWords]}>
              {lead ? (
                <View style={styles.lead}>
                  {savedNotice && lead === savedNotice ? <CheckIcon color={p.ink} /> : null}
                  <Text style={[type.headline, figures, styles.centered, { color: p.ink }]}>{lead}</Text>
                </View>
              ) : null}
              {blurb && airy && summary.length === 0 ? (
                <Text style={[type.callout, styles.centered, { color: p.ink }]} textBreakStrategy="balanced">
                  {blurb}
                </Text>
              ) : null}
              {line ? (
                <Text style={[tight || crowded ? type.footnote : type.callout, styles.centered, { color: p.inkSoft }]} textBreakStrategy="balanced">
                  {line}
                </Text>
              ) : null}
            </View>
          ) : null}
          {crowded ? pills : null}
          {/* Under a described word it is a scroll away, so a screen reader still finds it. */}
          {ready && (hover || (!lead && !line)) ? (
            <PillButton label={t('checkIn.details')} onPress={openSheet} style={[styles.details, !airy && styles.tightWords]} />
          ) : null}
        </ScrollView>
      </View>

      <View ref={help.at('wheel')} collapsable={false} style={{ height: layout.height }}>
        <EmotionWheel
          emotions={emotions}
          palette={p}
          layout={layout}
          direction="inside-out"
          // A pick zooms in on what comes next. With nothing left to choose, the whole wheel is back
          // and shows what was picked.
          selections={zoom}
          stage={stageFor('inside-out', zoom)}
          free={zoomed ? undefined : free}
          onPick={(ring: Ring, seg) => change(tap(ring === 'core' ? wholeWheel(picks) : picks, ring, seg))}
          onDeselect={(ring) => change(ring === 'core' ? wholeWheel(picks) : stepBack(built, picks))}
          onHover={(_, seg) => setHover(seg)}
          // With a feeling finished, its button needs the room back as soon as the finger lifts.
          holdStays={!ready}
          describing={hover != null}
          a11y={wheelA11y(t, built, 'inside-out')}
        />
      </View>
      <DayArc layout={layout} value={part} disabled={partOff} onChange={choosePart} room={room} spot={help.at('when')} />
      {/* In the empty middle of the wheel, so it is in reach and never pushed off by the words above. */}
      {zoomed ? (
        <View pointerEvents="box-none" style={styles.back}>
          <PillButton variant="outline" label={t('checkIn.back')} onPress={() => change(stepBack(built, picks))} />
        </View>
      ) : null}

      <ContextSheet
        visible={sheetOpen}
        summary={summary}
        when={when}
        recent={recent}
        saving={saving}
        error={saveError}
        onCancel={() => { if (!saveInFlight.current) setSheetOpen(false); }}
        onSave={saveCheckIn}
      />
      {help.layer}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  inner: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  flex: { flex: 1 },
  title: { textAlign: 'center', paddingHorizontal: HIT + space.xs, paddingTop: space.xs, paddingBottom: space.xs },
  help: { position: 'absolute', right: space.xs, top: 0, zIndex: 1 },
  compactHelp: { top: -space.sm },
  compactTitle: { fontSize: 23, lineHeight: 30, paddingTop: 0, paddingBottom: 0 },
  panel: { flexGrow: 1, paddingTop: space.sm, paddingBottom: space.xs },
  closePanel: { paddingTop: space.xs, paddingBottom: 0 },
  tightPanel: { paddingTop: 2, paddingBottom: 0 },
  tightWords: { marginTop: space.xs },
  // A list cuts off what reaches past it, so it holds the pills' whole touch target.
  pills: { flexGrow: 0, marginVertical: -bubble.slop.small.top },
  // Centered while they fit, and a sideways scroll once they do not.
  pillRow: { flexGrow: 1, justifyContent: 'center', gap: bubble.gap, paddingHorizontal: space.md, paddingVertical: bubble.slop.small.top },
  pill: {
    ...bubble.small,
    flexDirection: 'row',
    alignItems: 'center',
    gap: bubble.gap,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  // The panel shares the wheel's axis.
  centered: { textAlign: 'center' },
  words: { marginTop: space.sm, maxWidth: LINE_MAX, alignSelf: 'center', alignItems: 'center' },
  airy: { marginTop: space.lg },
  lead: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  back: { position: 'absolute', left: 0, right: 0, bottom: space.sm, zIndex: 3, alignItems: 'center' },
  details: { marginTop: space.sm, alignSelf: 'center' },
});
