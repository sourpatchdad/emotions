import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import EmotionWheel, { buildSegments, colorAt, getRingLayout, wheelLayout, type SegmentData } from '../../components/EmotionWheel';
import { getEmotions, labelFor } from '../data/lookup';
import { coreColor } from '../components/history/coreColor';
import { dayKey, dayKeyOfIso, keyToDate } from '../components/history/dates';
import type { Language } from '../i18n';
import { localeTag } from '../i18n/locale';
import { useCheckIns } from '../db';
import { MAX_ENTRIES_PER_CHECK_IN, type EntryRecord } from '../db/types';
import type { Direction, Ring, Selections, Stage } from '../types';
import { HIT, figures, radius, space, type, ui, usePalette } from '../theme';
import { DirectionToggle } from '../components/checkin/DirectionToggle';
import { ContextSheet, type CheckInContext } from '../components/checkin/ContextSheet';
import { recentContext } from '../components/checkin/recentContext';
import { toDate } from '../components/checkin/when';
import { PillButton } from '../components/ui/PillButton';
import { CheckIcon, ChevronRight, CloseIcon } from '../components/ui/Icons';
import { useFadeOnChange } from '../components/ui/useFadeOnChange';

const EMPTY: Selections = { core: null, nuance: null, symptom: null };
const ORDER: Record<Direction, Ring[]> = {
  'inside-out': ['core', 'nuance', 'symptom'],
  'outside-in': ['symptom', 'nuance', 'core'],
};

/** Centered lines stay short, so a second line is never one stray word. */
const LINE_MAX = 312;

type Built = ReturnType<typeof buildSegments>;

function stageFor(direction: Direction, s: Selections): Stage {
  for (const ring of ORDER[direction]) if (s[ring] == null) return ring;
  return 'done';
}

function segFor(built: Built, ring: Ring, s: Selections): SegmentData | null {
  const i = s[ring];
  return i == null ? null : built[ring][i] ?? null;
}

/** The id path of a finished selection. */
function entryFrom(built: Built, s: Selections): EntryRecord | null {
  const core = segFor(built, 'core', s);
  const nuance = segFor(built, 'nuance', s);
  const symptom = segFor(built, 'symptom', s);
  if (!core || !nuance || !symptom) return null;
  return { coreId: core.id, nuanceId: nuance.id, symptomId: symptom.id };
}

function colorOf(seg: SegmentData, ring: Ring, scheme: 'light' | 'dark') {
  return colorAt(seg.identityAngle, ring, true, true, false, scheme);
}

type Props = {
  /** The past day being logged, chosen in History. Null logs now. */
  day?: string | null;
  onClearDay?: () => void;
  /** Set when the check-in was started in History. Called with the saved day, to go back to it. */
  onLogged?: (day: string) => void;
};

export default function CheckInScreen({ day = null, onClearDay, onLogged }: Props) {
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const lang = (i18n.language?.slice(0, 2) === 'es' ? 'es' : 'en') as Language;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { save, checkIns } = useCheckIns();
  const recent = useMemo(() => recentContext(checkIns), [checkIns]);
  const dayFmt = useMemo(
    () => new Intl.DateTimeFormat(localeTag(lang), { weekday: 'long', month: 'long', day: 'numeric' }),
    [lang],
  );

  const emotions = useMemo(() => getEmotions(lang), [lang]);
  const built = useMemo(() => buildSegments(emotions), [emotions]);

  const [direction, setDirection] = useState<Direction>('inside-out');
  const [selections, setSelections] = useState<Selections>(EMPTY);
  const [hover, setHover] = useState<{ ring: Ring; seg: SegmentData } | null>(null);
  const [drafts, setDrafts] = useState<{ entry: EntryRecord; direction: Direction }[]>([]);
  const draftEntries = drafts.map((draft) => draft.entry);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const saveInFlight = useRef(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);

  const stage = stageFor(direction, selections);
  const isDone = stage === 'done';
  const panel = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useLayoutEffect(() => {
    panel.current?.scrollTo({ y: 0, animated: false });
  }, [direction, stage]);

  // One fixed panel budget for every step, so the wheel never resizes
  // between picks. Bottom tab bar is about 49pt plus the home indicator.
  const available = height - insets.top - insets.bottom - 49;
  const layout = wheelLayout(width, available);
  const wheelH = layout.height;
  // Leave room for the next prompt on short phones without shrinking wheel labels.
  const compact = available - wheelH < 300;

  // The finished wheel draws in, and the paper it leaves goes to the panel, so the
  // buttons stay in sight on a short phone.
  const freed = isDone ? wheelH - getRingLayout('done', direction).symptom[1] * layout.scale - space.sm : 0;

  // The panel describes what a screen reader is on, else the latest pick.
  const focus = useMemo(() => {
    if (hover) return hover;
    for (const ring of [...ORDER[direction]].reverse()) {
      const seg = segFor(built, ring, selections);
      if (seg) return { ring, seg };
    }
    return null;
  }, [hover, selections, direction, built]);

  const pathRings = ORDER[direction].filter((r) => selections[r] != null);

  function onPick(ring: Ring, seg: SegmentData) {
    setSavedNotice(null);
    setSelections((s) => {
      // A pick fixes its own ring and every ring it belongs to (a body signal
      // implies its feeling and core). Choices that no longer fit are cleared.
      const next: Selections = { ...s };
      if (ring === 'core') {
        next.core = seg.idx;
      } else if (ring === 'nuance') {
        next.nuance = seg.globalIdx ?? seg.idx;
        next.core = seg.parent;
      } else {
        next.symptom = seg.globalIdx ?? seg.idx;
        next.nuance = seg.parent;
        next.core = seg.coreParent ?? built.nuance[seg.parent]?.parent ?? null;
      }
      if (next.nuance != null && built.nuance[next.nuance]?.parent !== next.core) next.nuance = null;
      if (next.symptom != null && (next.nuance == null || built.symptom[next.symptom]?.parent !== next.nuance)) {
        next.symptom = null;
      }
      return next;
    });
    setHover(null);
  }

  function clearFrom(ring: Ring) {
    setSelections((s) => {
      const order = ORDER[direction];
      const next = { ...s };
      for (const r of order.slice(order.indexOf(ring))) next[r] = null;
      return next;
    });
    setHover(null);
  }

  function changeDirection(d: Direction) {
    setSavedNotice(null);
    setDirection(d);
    setSelections(EMPTY);
    setHover(null);
  }

  function startOver() {
    setSelections(EMPTY);
    setDrafts([]);
    setHover(null);
  }

  function addAnother() {
    const entry = entryFrom(built, selections);
    if (!entry || drafts.length >= MAX_ENTRIES_PER_CHECK_IN - 1) return;
    // Repeated presses from this render represent the same completed pick.
    setDrafts([...drafts, { entry, direction }]);
    setSelections(EMPTY);
    setHover(null);
  }

  function openSheet() {
    setSaveError(null);
    setSheetOpen(true);
  }

  async function saveCheckIn(ctx: CheckInContext) {
    const entry = entryFrom(built, selections);
    const entries = entry ? [...draftEntries, entry] : draftEntries;
    // A second press can arrive before React disables the button.
    if (saveInFlight.current || entries.length === 0) return;
    saveInFlight.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const at = ctx.when ? toDate(ctx.when) : null;
      await save({
        ...(at ? { createdAt: at.toISOString() } : {}),
        direction: drafts[0]?.direction ?? direction,
        entries,
        who: ctx.who,
        what: ctx.what,
        where: ctx.where,
      });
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

  // ---- Panel copy ----
  let title: string;
  let blurb: string;
  let ringLabel: string | null = null;
  let accent: string | null = null;
  const doneNuance = isDone && !hover ? segFor(built, 'nuance', selections) : null;
  if (doneNuance) {
    // The nuanced feeling is what History leads with, whichever way it was found.
    title = doneNuance.name;
    blurb = doneNuance.blurb;
  } else if (focus) {
    title = focus.seg.name;
    blurb = focus.seg.blurb;
    ringLabel = t(`ring.${focus.ring}`);
    accent = colorOf(focus.seg, focus.ring, p.scheme);
  } else if (direction === 'inside-out') {
    title = t(day ? 'prompt.insideOutTitlePast' : 'prompt.insideOutTitle');
    blurb = t('prompt.insideOutHint');
  } else {
    title = t(day ? 'prompt.outsideInTitlePast' : 'prompt.outsideInTitle');
    blurb = t('prompt.outsideInHint');
  }

  // Once everything is chosen the actions speak for themselves.
  const guidance =
    !isDone && focus
      ? t(stage === 'nuance' ? 'prompt.nextNuance' : stage === 'symptom' ? (day ? 'prompt.nextSymptomPast' : 'prompt.nextSymptom') : 'prompt.nextCore')
      : null;

  const draftCount = drafts.length + (isDone ? 1 : 0);
  const canAddAnother = isDone && drafts.length + 1 < MAX_ENTRIES_PER_CHECK_IN;

  const titleFade = useFadeOnChange(title);

  // Today's earlier check-ins fill the quiet space before a first pick, so a
  // second check-in in a day has its context.
  const idle = !day && !focus && drafts.length === 0 && !isDone;
  const todayKey = dayKey(new Date());
  const timeFmt = useMemo(
    () => new Intl.DateTimeFormat(localeTag(lang), { hour: 'numeric', minute: '2-digit' }),
    [lang],
  );
  const earlierToday = useMemo(() => {
    if (!idle) return [];
    return checkIns
      .filter((c) => dayKeyOfIso(c.createdAt) === todayKey)
      .slice(0, 3)
      .map((c) => ({
        id: c.id,
        time: timeFmt.format(new Date(c.createdAt)),
        color: coreColor(c.entries[0].coreId, p.scheme),
        names: c.entries.map((e) => labelFor(e.nuanceId, lang)).join(' · '),
      }));
  }, [idle, checkIns, todayKey, timeFmt, lang, p.scheme]);
  const todayA11y = [t('checkIn.earlierToday'), ...earlierToday.map((r) => `${r.time}, ${r.names}`)].join('. ');

  // What the sheet will save: earlier feelings plus the one on the wheel.
  const sheetSummary = [...draftEntries, ...(isDone ? [entryFrom(built, selections)!] : [])].map((e) => {
    const core = built.core.find((c) => c.id === e.coreId);
    const nuance = built.nuance.find((n) => n.id === e.nuanceId);
    const symptom = built.symptom.find((x) => x.id === e.symptomId);
    return {
      text: [core?.name, nuance?.name, symptom?.name].filter(Boolean).join(' · '),
      color: nuance ? colorOf(nuance, 'nuance', p.scheme) : p.inkFaint,
    };
  });

  const draftLabel = (e: EntryRecord) => {
    const nuance = built.nuance.find((n) => n.id === e.nuanceId);
    const symptom = built.symptom.find((s) => s.id === e.symptomId);
    return { nuance, symptom };
  };

  const startOverButton = (
    <Pressable
      accessibilityRole="button"
      onPress={startOver}
      accessibilityLabel={t('checkIn.startOver')}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={({ pressed }) => [styles.startOver, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Text style={[type.footnote, ui.medium, { color: p.inkSoft }]}>{t('checkIn.startOver')}</Text>
    </Pressable>
  );

  const actions = (
    <View style={styles.actions}>
      <PillButton label={t('checkIn.log')} onPress={openSheet} />
      {canAddAnother ? (
        <PillButton variant="outline" label={t('checkIn.addAnother')} onPress={addAnother} />
      ) : null}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: p.bg, paddingTop: insets.top }]}>
      <View style={[styles.inner, { marginBottom: -freed }]}>
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>
          <DirectionToggle value={direction} onChange={changeDirection} />
        </View>

        <ScrollView
          ref={panel}
          style={{ flex: 1 }}
          contentContainerStyle={[styles.panel, compact && styles.compactPanel]}
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
        >
          {day ? (
            <View style={[styles.dayChip, compact && styles.compactDay, { backgroundColor: p.surface }]}>
              <Text style={[type.footnote, ui.medium, figures, { color: p.ink, flexShrink: 1 }]}>
                {t('checkIn.forDay', { date: dayFmt.format(keyToDate(day)) })}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('checkIn.clearDay')}
                onPress={onClearDay}
                hitSlop={4}
                style={styles.remove}
              >
                <CloseIcon color={p.inkSoft} />
              </Pressable>
            </View>
          ) : null}
          <Animated.View style={{ opacity: titleFade }}>
            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              // The question is plain; the serif is kept for the feeling that answers it.
              style={[focus ? type.display : type.prompt, styles.centered, { color: p.ink }]}
              numberOfLines={3}
              textBreakStrategy="balanced"
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {title}
            </Text>
            {ringLabel && accent && !isDone ? (
              <View style={styles.meta}>
                <View style={[styles.swatch, { backgroundColor: accent }]} />
                <Text style={[type.footnote, ui.strong, { color: p.inkSoft }]}>{ringLabel}</Text>
              </View>
            ) : null}
            {/* On a short phone the path says it all once everything is chosen. */}
            {!isDone || !compact ? (
              <Text
                style={[type.callout, styles.centered, styles.blurb, { color: p.inkSoft }]}
                textBreakStrategy="balanced"
              >
                {blurb}
              </Text>
            ) : null}
          </Animated.View>

          {savedNotice ? (
            <View accessibilityLiveRegion="polite" style={styles.saved}>
              <CheckIcon color={p.ink} />
              <Text style={[type.footnote, ui.medium, figures, { color: p.ink }]}>{savedNotice}</Text>
            </View>
          ) : null}

          {pathRings.length > 0 ? (
            <View style={[styles.path, compact && styles.compactPath]}>
              {pathRings.map((ring, i) => {
                const seg = segFor(built, ring, selections)!;
                return (
                  // The chevron travels with the chip it leads into, so a wrap never strands it.
                  <View key={ring} style={styles.step}>
                    {i > 0 ? <ChevronRight color={p.inkFaint} /> : null}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('a11y.breadcrumb', { name: seg.name })}
                      onPress={() => clearFrom(ring)}
                      hitSlop={{ top: 8, bottom: 8 }}
                      style={({ pressed }) => [styles.chip, { borderColor: p.hair, opacity: pressed ? 0.6 : 1 }]}
                    >
                      <View style={[styles.dot, { backgroundColor: colorOf(seg, ring, p.scheme) }]} />
                      <Text style={[type.footnote, { color: p.ink, flexShrink: 1 }]} numberOfLines={2}>
                        {seg.name}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
              {startOverButton}
            </View>
          ) : null}

          {earlierToday.length > 0 ? (
            <View style={[styles.today, { borderTopColor: p.hair }]} accessible accessibilityLabel={todayA11y}>
              <Text style={[type.footnote, ui.strong, { color: p.inkSoft }]}>{t('checkIn.earlierToday')}</Text>
              <View style={styles.todayRow}>
                {earlierToday.map((row) => (
                  <View key={row.id} style={styles.todayItem}>
                    <View style={[styles.dot, { backgroundColor: row.color ?? p.inkFaint }]} />
                    <Text style={[type.callout, { color: p.ink, flexShrink: 1 }]} numberOfLines={2}>
                      {row.names}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {guidance ? <Text style={[type.footnote, styles.guidance, { color: p.inkSoft }]}>{guidance}</Text> : null}

          {isDone ? actions : null}

          {drafts.length > 0 ? (
            <View style={[styles.drafts, { borderTopColor: p.hair }]}>
              <Text style={[type.footnote, { color: p.inkSoft }]}>
                {t('checkIn.entryCount', { count: draftCount })}
              </Text>
              <View style={styles.draftRow}>
                {draftEntries.map((e, i) => {
                  const { nuance, symptom } = draftLabel(e);
                  const name = [nuance?.name, symptom?.name].filter(Boolean).join(' · ');
                  return (
                    <View key={i} style={[styles.draftChip, { backgroundColor: p.surface }]}>
                      {nuance ? (
                        <View style={[styles.dot, { backgroundColor: colorOf(nuance, 'nuance', p.scheme) }]} />
                      ) : null}
                      <Text style={[type.footnote, { color: p.ink, flexShrink: 1 }]} numberOfLines={2}>
                        {name}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('checkIn.removeEntry', { name })}
                        onPress={() => setDrafts((d) => d.filter((_, j) => j !== i))}
                        hitSlop={4}
                        style={styles.remove}
                      >
                        <CloseIcon color={p.inkSoft} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}

          {!isDone && drafts.length > 0 ? actions : null}
        </ScrollView>
      </View>

      <View style={{ height: wheelH }}>
        <EmotionWheel
          emotions={emotions}
          palette={p}
          layout={layout}
          direction={direction}
          selections={selections}
          stage={stage}
          onPick={onPick}
          onDeselect={clearFrom}
          onHover={(ring, seg) => setHover(seg ? { ring, seg } : null)}
          a11y={{
            label: t('a11y.wheel'),
            hint: t('a11y.wheelHint'),
            value: (ring, name, item) => {
              // Different feelings can share the same body signal.
              if (direction === 'outside-in' && ring === 'symptom') {
                const nuance = built.nuance[item.parent];
                return t('a11y.bodyChoice', {
                  ring: t('ring.symptom'),
                  name,
                  nuance: nuance.name,
                  core: built.core[nuance.parent].name,
                });
              }
              return t('a11y.wheelValue', { ring: t(`ring.${ring}`), name });
            },
          }}
        />
      </View>

      <ContextSheet
        visible={sheetOpen}
        summary={sheetSummary}
        day={day}
        recent={recent}
        saving={saving}
        error={saveError}
        onCancel={() => { if (!saveInFlight.current) setSheetOpen(false); }}
        onSave={saveCheckIn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  inner: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', zIndex: 1 },
  panel: { flexGrow: 1, paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.sm },
  compactPanel: { paddingTop: space.sm },
  today: { marginTop: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, alignItems: 'center', gap: space.xs },
  todayRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.lg, rowGap: space.xs },
  todayItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: '100%' },
  dayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    maxWidth: '100%',
    paddingLeft: space.md,
    marginBottom: space.md,
    borderRadius: radius.cell,
  },
  compactDay: { marginBottom: space.xs },
  compactPath: { marginTop: space.sm },
  // The panel shares the wheel's axis: the name stands over the wedge that was picked.
  centered: { textAlign: 'center' },
  blurb: { marginTop: space.sm, maxWidth: LINE_MAX, alignSelf: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, marginTop: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  path: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space.xs, marginTop: space.lg },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  drafts: { marginTop: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth * 2, alignItems: 'center', gap: space.sm },
  draftRow: { alignItems: 'center', gap: space.xs, maxWidth: '100%' },
  draftChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.md,
    borderRadius: radius.cell,
    maxWidth: '100%',
  },
  remove: { width: HIT - 8, height: HIT - 8, alignItems: 'center', justifyContent: 'center' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: space.md,
    rowGap: space.sm,
    marginTop: space.lg,
  },
  guidance: { marginTop: space.md, maxWidth: LINE_MAX, alignSelf: 'center', textAlign: 'center' },
  startOver: { minHeight: 32, justifyContent: 'center', paddingHorizontal: space.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.xs, maxWidth: '100%' },
  saved: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs, marginTop: space.md },
});
