import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { News, useSaidOnceGone } from '../../ui/News';
import { InFrontContext, useShell } from '../../app/shell';
import { MAX_FEELINGS, MAX_NOTE, MAX_SENSATIONS, feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { dayKey, dayKeyOfIso } from '../../domain/dates';
import { recentContext } from '../../domain/recentContext';
import { feelingsIn, meaningOf, nameOf } from '../../domain/vocabulary';
import { PARTS, clampWhen, minutesOf, partOf, startWhen, toDate, type Part, type When } from '../../domain/when';
import { dayFormat } from '../../i18n/dayFormat';
import { useLang } from '../../i18n/useLang';
import { useCheckIns } from '../../storage';
import { StorageBlockedError, StorageUnreadableError } from '../../storage/store';
import { savedKey, storageProblemKey } from '../../storage/where';
import { confirmDestructive } from '../../ui/dialog';
import { HIT, balanced, bubble, space, type, usePalette } from '../../theme';
import { DemoMark } from '../../ui/DemoMark';
import { CheckIcon } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { SettingsButton } from '../../ui/ScreenHeader';
import { Sheet } from '../../ui/Sheet';
import { momentOf, type DayPart } from '../../ui/TimeMark';
import { useFrame } from '../../ui/layout';
import { useBrowserBack } from '../../ui/useBrowserBack';
import { useHour, useToday } from '../../ui/useToday';
import type { ContextText } from '../../ui/entry/ContextFields';
import EmotionWheel from '../wheel/EmotionWheel';
import { feelingColor } from '../wheel/wheelColors';
import { fanFor, wheelLayout, wheelWords, type Ring, type Segment } from '../wheel/wheelGeometry';
import { NO_PICKS, closeFamily, entriesFrom, keepBroad, openFamily, toggleFeeling, toggleSensation, waiting, type Picks } from '../wheel/wheelSelection';
import { DayArc, dayArcSpace, stopOf } from './DayArc';
import { readDraft, useKeptDraft } from './draft';
import { SHORT, waysToFit, wordsHeight, type Fit, type Land } from './fit';
import { Lens, Meaning, Offer, longestWord, type LensHandle } from './Lens';
import { NoteSheet } from './NoteSheet';
import { PickPill } from './PickPill';
import { Stage } from './Stage';
import { WeekRow } from './WeekRow';
import { WhenButton } from './WhenButton';
import { FinderFooter, WordFinder } from './WordFinder';
import { World } from './World';
import { Fade } from '../../ui/Fade';
import { Swap } from '../../ui/Swap';
import { Melt } from '../../ui/Melt';
import { useTurn } from '../../ui/ease';

type Props = {
  /** A past day to check in for, chosen in the journal. */
  day?: string | null;
  /** Goes up each time the journal asks for `day`. */
  visit?: number;
  /** Goes up each time the open tab is tapped again. */
  reset?: number;
  /** False while another tab covers this one. The screen stays mounted behind it. */
  onScreen?: () => boolean;
};

const NO_TEXT: ContextText = { who: '', what: '', where: '' };
const isBlank = (text: ContextText) => !text.who.trim() && !text.what.trim() && !text.where.trim();
const RECENT_WORDS = 6;

/** What was typed in the search, after anything already in the note. */
const withWords = (note: string, words: string) => (note.trim() === words || note.trim().endsWith(`\n${words}`) ? note : [note.trim(), words].filter(Boolean).join('\n\n'));

type Open = 'finder' | 'note' | 'picked' | null;

const always = () => true;

/** Where the nearest hills come up over the rim when there is no room for the times of day. */
const HILLS = 24;
/** Narrower than this, buttons use the margins to stand side by side. */
const NARROW = 380;
/** Narrower than this, the day and time need the place that keeps them in the middle. */
const TIGHT = 300;
const lands = (land: Land) => (land === 'air' ? 0 : land === 'hills' ? HILLS : dayArcSpace(land === 'low'));
const noLand = () => 0;

/** When each part of today begins. */
const BEGINS: Record<Part, number> = { morning: 0, afternoon: 12 * 60, evening: 17 * 60 };
/** How far beside its own picture the light stands, in shares of the width, so neither hides the other. */
const BESIDE: Record<DayPart, number> = { morning: 0.105, afternoon: 0.15, evening: -0.15, allDay: 0 };

export default function CheckInScreen({ day = null, visit = 0, reset = 0, onScreen = always }: Props) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const insets = useSafeAreaInsets();
  const { width, height, tabBar, tall } = useFrame();
  const { fontScale } = useWindowDimensions();
  const { save, checkIns, error: storageError } = useCheckIns();
  const { openCheckIn, showInJournal } = useShell();

  const words = useMemo(() => wheelWords(lang), [lang]);
  const recent = useMemo(() => recentContext(checkIns), [checkIns]);
  const recentWords = useMemo(() => [...new Set(checkIns.slice(0, 40).flatMap(feelingsOf))].slice(0, RECENT_WORDS), [checkIns]);

  // ---- The draft ----
  const [kept] = useState(readDraft);
  const [picks, setPicks] = useState<Picks>(kept?.picks ?? NO_PICKS);
  const [text, setText] = useState<ContextText>(kept?.text ?? NO_TEXT);
  /** Null means now. */
  const [when, setWhen] = useState<When | null>(() => (kept ? kept.when : day ? startWhen(day, new Date()) : null));
  /** The time it was begun, set for the person when they came back to it later. */
  const [begun, setBegun] = useState<When | null>(kept?.begun ? kept.when : null);
  const unasked = when !== null && when === begun;
  useKeptDraft({ picks, text, when, ...(unasked ? { begun: true } : {}) }, (left) => {
    setPicks((now) => ({ ...left.picks, open: now.open }));
    setText(left.text);
    setWhen(left.when);
    setBegun(left.begun ? left.when : null);
  }, (at) => {
    setWhen(at);
    setBegun(at);
  });
  const [full, setFull] = useState<string | null>(null);

  // ---- What was just saved ----
  const [savedId, setSavedId] = useState<string | null>(null);
  const saved = checkIns.find((c) => c.id === savedId) ?? null;

  const [held, setHeld] = useState<Segment | null>(null);
  const [open, setOpen] = useState<Open>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const [failed, setFailed] = useState<string | null>(null);
  const lens = useRef<LensHandle>(null);

  const entries = useMemo(() => entriesFrom(picks), [picks]);
  const broad = waiting(picks);
  const feelings = useMemo(() => keepBroad(picks).feelings, [picks]);
  const canSave = entries.length > 0 || !!text.what.trim();
  const started = canSave || !!text.who.trim() || !!text.where.trim();
  // Nobody chose that time, so it goes with what it was for. The next check-in is now again.
  if (unasked && !started) {
    setWhen(null);
    setBegun(null);
  }
  const picked = useMemo(() => new Set([...picks.feelings, ...picks.sensations]), [picks]);

  // Two quick taps can both arrive before the page is drawn again. The second builds on the first.
  const newest = useRef(picks);
  newest.current = picks;

  /** False when there was no room for it. */
  function change(next: Picks | null, tooMany?: string): boolean {
    lens.current?.show(null);
    setHeld(null);
    setSavedId(null);
    setFailed(null);
    setFull(next ? null : (tooMany ?? null));
    if (!next) return false;
    newest.current = next;
    setPicks(next);
    return true;
  }

  const feel = (id: string) => change(toggleFeeling(newest.current, id), t('checkIn.fullFeelings', { max: MAX_FEELINGS }));
  const sense = (id: string) => change(toggleSensation(newest.current, id), t('checkIn.fullSensations', { max: MAX_SENSATIONS }));

  function pick(ring: Ring, id: string) {
    if (ring === 'family') return change(openFamily(newest.current, id));
    return ring === 'feeling' ? feel(id) : sense(id);
  }

  const lastVisit = useRef(visit);
  const lastReset = useRef(reset);
  useEffect(() => {
    if (lastVisit.current !== visit) {
      lastVisit.current = visit;
      setSavedId(null);
      const asked = day ? startWhen(day, new Date()) : null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- a day asked for in the journal arrives as a new number
      if (!started) setWhen(asked);
      else if ((when?.day ?? dayKey(new Date())) !== (day ?? dayKey(new Date()))) {
        // What was started belongs to another day. It is never moved there without a word.
        confirmDestructive({ title: t('checkIn.startedTitle'), body: t('checkIn.startedBody'), cancel: t('checkIn.startedKeep'), confirm: t('checkIn.startedNew') }, () => {
          change(NO_PICKS);
          setText(NO_TEXT);
          setWhen(asked);
        });
      }
    }
    if (lastReset.current !== reset) {
      lastReset.current = reset;
      // Back to the whole wheel. What was picked or written stays: it takes one tap to lose and many to redo.
      change(closeFamily(newest.current));
      if (!canSave) setWhen(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit, reset]);

  // Android's back button steps out of a family before it leaves the app.
  const back = useRef(() => {});
  back.current = () => change(closeFamily(newest.current));
  const isOpen = picks.open !== null;
  const inFront = useContext(InFrontContext);
  useBrowserBack(isOpen && inFront, 'screen', () => back.current());
  useEffect(() => {
    if (!isOpen || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!onScreen()) return false;
      back.current();
      return true;
    });
    return () => sub.remove();
  }, [isOpen, onScreen]);

  // ---- Pages over the wheel ----
  const news = useSaidOnceGone();
  // iOS opens a second page only once the first is gone.
  const after = useRef<Open>(null);
  function goTo(next: Open) {
    setFailed(null);
    if (open && Platform.OS === 'ios') {
      after.current = next;
      setOpen(null);
      // In case iOS never says the page is gone, the next one still opens.
      setTimeout(onGone, 900);
    } else setOpen(next);
  }
  /** Opens the note with what was typed in the search, because the person asked for it there. */
  function noteWith(words: string) {
    if (words) setText((now) => ({ ...now, what: withWords(now.what, words) }));
    goTo('note');
  }
  function onGone() {
    if (after.current) setOpen(after.current);
    after.current = null;
    news.gone();
  }

  // The button that was pressed is gone once it is saved. In a browser the keyboard goes on from the news.
  const savedRef = useRef<React.ComponentRef<typeof View>>(null);
  const focusSaved = useRef(false);
  useEffect(() => {
    if (!savedId || !focusSaved.current) return;
    focusSaved.current = false;
    if (Platform.OS === 'web') savedRef.current?.focus();
  }, [savedId]);

  // ---- Saving ----
  async function attempt(work: () => Promise<CheckIn>, done: (c: CheckIn) => void) {
    // A second press can arrive before React disables the button.
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setFailed(null);
    try {
      done(await work());
    } catch (e) {
      const blocked = e instanceof StorageBlockedError || e instanceof StorageUnreadableError;
      // The news takes the place of a word being read.
      lens.current?.show(null);
      setHeld(null);
      setFailed(blocked ? t(storageProblemKey(e)) : t('checkIn.saveFailed'));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function saveDraft() {
    if (!canSave) return;
    void attempt(
      () =>
        save({
          ...(when ? { createdAt: toDate(when).toISOString() } : {}),
          ...(when?.allDay ? { allDay: true } : {}),
          direction: picks.direction,
          entries,
          who: text.who || null,
          what: text.what || null,
          where: text.where || null,
        }),
      (c) => {
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        change(NO_PICKS);
        setText(NO_TEXT);
        setWhen(null);
        setOpen(null);
        setSavedId(c.id);
        focusSaved.current = true;
        news.say(savedLine(c), open !== null);
      },
    );
  }

  function savedLine(c: CheckIn): string {
    const at = new Date(c.createdAt);
    const place = t(savedKey);
    if (dayKey(at) === dayKey(new Date())) return place;
    const date = dayFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }).format(at);
    return `${t('checkIn.savedTo', { date })} ${place}`;
  }

  // ---- The time of day, over the wheel ----
  const today = useToday();
  // The title, the sky and the times to choose from move on while the screen stays open.
  useHour();
  const minutes = minutesOf(new Date());
  const chosenDay = when?.day ?? today;
  const part: DayPart = when?.allDay ? 'allDay' : partOf(when?.minutes ?? minutes);
  // The minute itself says how the sky looks, so a late evening has the moon.
  const moment = momentOf(when?.minutes ?? minutes, when?.allDay);
  const later = (chosenDay === today ? (Object.keys(BEGINS) as Part[]).filter((x) => minutes < BEGINS[x]) : []).join();
  const laterParts = useMemo(() => (later ? (later.split(',') as Part[]) : []), [later]);

  const choosePart = useLatest((next: DayPart) => {
    setSavedId(null);
    const at = new Date();
    if (next === 'allDay') setWhen({ ...(when ?? startWhen(null, at)), allDay: true });
    // The part of today it is already means now, to the minute.
    else if (chosenDay === dayKey(at) && next === partOf(minutesOf(at))) setWhen(null);
    else setWhen(clampWhen({ day: chosenDay, minutes: PARTS[next] }, at));
  });
  const readDay = useLatest((day: string) => showInJournal({ from: day, to: day }));

  // ---- Layout ----
  const available = height - insets.top - (tabBar ? insets.bottom : 0) - tabBar;
  // A phone on its side, or a page zoomed in, has no room for words above the wheel. They go beside it.
  const beside = available < 470 && width > available * 1.2;
  const layout = useMemo(
    () => (beside ? wheelLayout(Math.round((width - insets.left - insets.right) * 0.55), available, 0) : wheelLayout(width, available, wordsHeight(available, fontScale))),
    [beside, width, insets.left, insets.right, available, fontScale],
  );
  const short = beside || available < SHORT;

  // On a narrow window some words of a large family wait past the edge.
  const closer = t(picks.open && fanFor(feelingsIn(picks.open).length, layout).slack > 0 ? 'checkIn.closerTurn' : 'checkIn.closer');

  const nameList = (ids: readonly string[]) => ids.map((id) => nameOf(id, lang));
  const past = when !== null && when.day !== dayKey(new Date());
  const last = picks.feelings.at(-1) ?? picks.sensations.at(-1);
  const opened = picks.open;
  const noted = !isBlank(text);
  const count = picked.size + (noted ? 1 : 0);

  const pills = [
    ...picks.feelings.map((id) => (
      <PickPill key={id} name={nameOf(id, lang)} color={feelingColor(id)} removeLabel={t('checkIn.remove', { name: nameOf(id, lang) })} onRemove={() => feel(id)} />
    )),
    ...picks.sensations.map((id) => (
      <PickPill key={id} name={nameOf(id, lang)} removeLabel={t('checkIn.remove', { name: nameOf(id, lang) })} onRemove={() => sense(id)} />
    )),
    ...(noted ? [<PickPill key="note" name={t('checkIn.noteOnly')} removeLabel={t('checkIn.editNote')} edit onRemove={() => goTo('note')} />] : []),
  ];

  const column = beside ? width - insets.left - insets.right - layout.width : width;
  const narrow = column < NARROW;
  const hug = narrow && bubble.narrow;
  const saveButton = (variant?: 'outline') => <PillButton style={hug} variant={variant} label={t('checkIn.save')} onPress={saveDraft} disabled={saving || !canSave} />;
  const actions = (
    <View style={[styles.actions, narrow && styles.wider]}>
      {saveButton()}
      <PillButton style={hug} variant="outline" label={t(noted ? 'checkIn.editNote' : 'checkIn.addNote')} onPress={() => goTo('note')} disabled={saving} />
    </View>
  );
  const unsure = <PillButton style={hug} variant="outline" label={t('checkIn.unsure')} onPress={() => goTo('finder')} />;
  const problem = (large = true) => failed ? (
    <News now style={[large ? type.callout : type.footnote, balanced, { color: p.danger }]}>{failed}</News>
  ) : null;

  type Reading = { on: boolean; measuring: boolean; onChange: (reading: boolean) => void };
  function panel(fit: Fit, reading: Reading): React.ReactNode {
    const stack = [styles.stack, !fit.airy && styles.close, fit.bare && styles.closest];
    const take = { picked, large: fit.large, narrow, bare: fit.bare };
    const aloud = { ...take, ref: lens, onPick: (s: Segment) => pick(s.ring, s.id), onChange: reading.onChange, longest: reading.measuring ? longestWord(words) : null };
    const hidden = pills.length - fit.pills;
    const quiet = full !== null || failed !== null;
    // What is picked stays in sight whatever is being read, so another word is plainly one more.
    const chosenSoFar = count === 0 ? null : (
      <>
        {!fit.chosen || (fit.bare && quiet) ? null : (
          <View style={styles.pills}>
            {hidden > 0 ? pills.slice(0, fit.pills) : pills}
            {hidden > 0 ? <PickPill name={`+${hidden}`} removeLabel={t('checkIn.seePicked', { count: pills.length })} edit onRemove={() => goTo('picked')} /> : null}
          </View>
        )}
        {full ? (
          <News style={[fit.large ? type.callout : type.footnote, balanced, { color: p.ink }]}>{full}</News>
        ) : null}
        {reading.on && !fit.chosen ? null : problem(fit.large)}
      </>
    );
    if (held) {
      return (
        <View style={stack}>
          {chosenSoFar}
          {/* In an opened family a tap picks, and its words need the room. */}
          {opened ? (
            <Meaning live name={held.name} meaning={held.meaning} large={fit.large} />
          ) : (
            <Offer {...take} live segment={held} onPick={() => pick(held.ring, held.id)} beside={count > 0 ? saveButton('outline') : unsure} />
          )}
        </View>
      );
    }
    if (saved) {
      return (
        <View style={stack}>
          <View ref={savedRef} accessibilityLiveRegion="polite" tabIndex={-1} style={styles.savedLine}>
            <CheckIcon color={p.ink} />
            <Text style={[type.callout, styles.shrink, { color: p.ink }]}>{savedLine(saved)}</Text>
          </View>
          <Text numberOfLines={fit.bare ? 2 : undefined} style={[fit.bare ? type.footnote : fit.large ? type.headline : type.callout, balanced, { color: p.ink }]}>
            {nameList([...feelingsOf(saved), ...sensationsOf(saved)]).join(', ') || t('checkIn.noteOnly')}
          </Text>
          <PillButton style={hug} variant="outline" label={t(saved.what ? 'checkIn.editNote' : 'checkIn.addNote')} onPress={() => openCheckIn(saved.id, { edit: true })} />
        </View>
      );
    }
    if (opened) {
      return (
        <View style={stack}>
          {chosenSoFar}
          <Meaning live name={nameOf(opened, lang)} meaning={fit.meaning ? (meaningOf(opened, lang) ?? '') : fit.bare ? '' : closer} large={fit.large} />
          {fit.meaning ? <Text style={[type.callout, balanced, { color: p.ink }]}>{closer}</Text> : null}
          {broad ? <PillButton variant="outline" label={t('checkIn.keep', { name: nameOf(opened, lang) })} onPress={() => change(keepBroad(newest.current))} /> : null}
        </View>
      );
    }
    if (count === 0) {
      return (
        <Lens {...aloud} beside={unsure}>
          <View style={stack}>
            {fit.help ? (
              <Text style={[type.callout, balanced, { color: p.ink }]} textBreakStrategy="balanced">
                {t('checkIn.hint')}
              </Text>
            ) : null}
            {unsure}
          </View>
        </Lens>
      );
    }
    return (
      <View style={stack}>
        {chosenSoFar}
        <Lens {...aloud} beside={saveButton('outline')}>
          <View style={[styles.stack, styles.close, fit.bare && styles.closest]}>
            {fit.meaning && last && !quiet ? <Meaning meaning={meaningOf(last, lang) ?? ''} /> : null}
            {actions}
            {quiet ? null : fit.offer && picks.feelings.length === 0 && picks.sensations.length > 0 ? (
              // The body came first. Words are offered only when asked for.
              <PillButton variant="text" style={!fit.airy && !beside && styles.offer} label={t('checkIn.seeWords')} onPress={() => goTo('finder')} />
            ) : fit.help && (picked.size === 2 || (picked.size === 1 && picks.feelings.length === 1)) ? (
              // The body is asked about once, then that the words need not be neighbors. After that a person knows.
              <Text style={[type.callout, balanced, { color: p.ink }]} textBreakStrategy="balanced">
                {t(picked.size === 1 ? 'checkIn.bodyHint' : 'checkIn.moreHint')}
              </Text>
            ) : null}
          </View>
        </Lens>
      </View>
    );
  }

  const state = held ? `held ${held.id}` : saved ? `saved ${saved.id} ${saved.what ? 'note' : ''}` : opened ? `open ${opened} ${broad}` : 'picks';
  // Words with another purpose fade in. Those that follow the wheel as it turns do not.
  const turn = useTurn(`${state} ${count > 0}`);
  // In a browser everything over the wheel melts as one, in Melt.
  const web = Platform.OS === 'web';
  const arriving = web ? undefined : turn;
  const returns = !web && (count > 0 || saved !== null);
  const notice = storageError && !failed ? t(storageProblemKey(storageError)) : null;
  // Everything that can make the words over the wheel taller or shorter.
  const shown = [state, ...picked, noted, text.what.trim() !== '', full, failed, notice, past, lang, width, fontScale, insets.left, insets.right].join('|');
  const resting = state === 'picks' && count === 0;
  // The week makes way for words once there are some to read. What was picked, or just saved, stands in for the
  // question, so nothing over the wheel moves when it starts to turn.
  const ways = (reading: boolean) =>
    waysToFit({ land: beside ? 'air' : short ? 'low' : 'tall', week: !beside && !reading && (resting || saved !== null), question: saved === null && count === 0, picked: count, asking: resting && !reading, reading: reading || held !== null || opened !== null });

  /** The light rises beside its own picture on the path, never behind it. The moon before dawn has the middle, where there is room. */
  const lightAt = (low: boolean) => part === 'morning' && moment === 'moon' ? 0 : stopOf(part, layout, low).at + Math.min(width, 560) * BESIDE[part];

  const chosen = nameList([...feelings, ...picks.sensations]).join(', ');

  return (
    <View style={styles.screen}>
      <Stage
        shown={shown}
        ways={ways}
        above={beside ? available : available - layout.height}
        landSpace={beside ? noLand : lands}
        height={available + insets.top}
        insets={insets}
        beside={beside}
        behind={(land) => {
          if (beside) return null;
          const low = short || land === 'low';
          return <World moment={moment} layout={layout} height={available + insets.top} low={low} shows={land === 'air' || land === 'hills' ? land : 'all'} lightAt={lightAt(low)} path={stopOf(part, layout, low).up} />;
        }}
        words={(fit, reading) => (
          <>
            <View style={styles.top}>
              {column < TIGHT ? <View style={styles.margin} /> : <View style={styles.balance}><DemoMark /></View>}
              <WhenButton
                value={when}
                onChange={(next) => {
                  setSavedId(null);
                  setWhen(next);
                }}
              />
              <SettingsButton />
            </View>
            {tall ? <View style={{ height: Math.max(0, Math.round((available - layout.height - lands('tall') - 300) * 0.5)) }} /> : null}
            <Melt id={[state, ...picked, noted, full, failed, notice, reading.on, fit.question, fit.week].join('|')}>
              {fit.question ? (
                <Fade arrives={returns}>
                  <Text accessibilityRole="header" style={[short ? type.headline : type.title, tall && type.ask, balanced, styles.title, { color: p.ink }]}>
                    {t(past ? 'checkIn.titlePast' : 'checkIn.title')}
                  </Text>
                </Fade>
              ) : null}
              {fit.week ? (
                <Fade arrives={returns} style={styles.week}>
                  <WeekRow checkIns={checkIns} today={today} selected={chosenDay} onSelect={readDay} small={short} fresh={saved ? dayKeyOfIso(saved.createdAt) : null} />
                </Fade>
              ) : null}
              <Fade turn={arriving} style={[styles.panel, !fit.airy && styles.tightPanel, count > 0 && styles.pickedPanel, fit.bare && styles.barePanel]}>
                {notice ? (
                  <Text accessibilityLiveRegion="polite" style={[type.footnote, balanced, styles.notice, { color: p.danger }]}>
                    {notice}
                  </Text>
                ) : null}
                {panel(fit, reading)}
              </Fade>
            </Melt>
          </>
        )}
        front={(land) =>
          land === 'air' || land === 'hills' ? null : (
            <DayArc
              layout={layout}
              low={short || land === 'low'}
              value={part}
              night={moment === 'moon'}
              lightAt={moment === 'sun' || moment === 'moon' ? lightAt(short || land === 'low') : undefined}
              later={laterParts}
              arrives={count > 0 || saved !== null}
              onChange={choosePart}
            />
          )
        }
      >
        <View style={{ height: layout.height, width: beside ? layout.width : undefined }}>
          <EmotionWheel
            words={words}
            palette={p}
            layout={layout}
            open={picks.open}
            picked={picked}
            onPick={pick}
            onBack={() => change(closeFamily(newest.current))}
            onHold={(segment) => {
              setSavedId(null);
              setFull(null);
              setHeld(segment);
            }}
            onTurn={(segment) => {
              if (savedId) setSavedId(null);
              setFull(null);
              lens.current?.show(segment);
            }}
            describing={held !== null}
            a11y={{
              label: t('wheel.label'),
              hint: t(Platform.OS === 'web' ? 'wheel.hintKeys' : 'wheel.hint'),
              ring: t('wheel.ring'),
              value: (s, on) => {
                const said = t(`wheel.${s.ring}`, { name: s.name, meaning: s.meaning });
                return on ? t('wheel.picked', { value: said }) : said;
              },
              did: (s, was) => (s.ring === 'family' ? t('wheel.opened', { name: s.name }) : t(was ? 'wheel.removed' : 'wheel.picked', { value: s.name, name: s.name })),
            }}
          />
          {/* In the empty middle of the wheel, so it is always in reach. */}
          <Swap id={opened ? 'back' : ''} style={styles.hub}>
            {opened ? <PillButton variant="text" label={t('checkIn.back')} onPress={() => change(closeFamily(newest.current))} /> : null}
          </Swap>
        </View>
      </Stage>

      <WordFinder
        visible={open === 'finder'}
        feelings={feelings}
        sensations={picks.sensations}
        recent={recentWords}
        onFeeling={feel}
        onSensation={sense}
        full={full}
        onClose={() => setOpen(null)}
        onGone={onGone}
        footer={(seeFits, typed) => {
          // Offered only when all of it fits.
          const words = withWords(text.what, typed).length > MAX_NOTE ? '' : typed;
          return (
            <>
              {problem()}
              <FinderFooter
                chosen={entries.length > 0 ? chosen : ''}
                fits={entries.length > 0 && feelings.length === 0 ? t('checkIn.seeWords') : undefined}
                onFits={seeFits}
                primary={t(entries.length === 0 ? (words ? 'finder.toNote' : 'finder.saveNote') : feelings.length > 0 ? 'checkIn.save' : 'finder.saveWithout')}
                onPrimary={entries.length > 0 ? saveDraft : () => noteWith(words)}
                disabled={entries.length > 0 && saving}
                secondary={entries.length === 0 ? undefined : t(words ? 'finder.toNote' : isBlank(text) ? 'checkIn.addNote' : 'checkIn.editNote')}
                onSecondary={() => noteWith(words)}
              />
            </>
          );
        }}
      />
      <Sheet visible={open === 'picked' && count > 0} onClose={() => setOpen(null)} onGone={onGone} title={t('checkIn.picked')} closeLabel={t('common.done')}>
        <View style={[styles.pills, styles.all]}>{pills}</View>
      </Sheet>
      <NoteSheet
        visible={open === 'note'}
        entries={entries}
        when={when}
        onWhen={setWhen}
        text={text}
        onText={(key, value) => setText((now) => ({ ...now, [key]: value }))}
        recent={recent}
        canSave={canSave}
        saveLabel={t('checkIn.save')}
        saving={saving}
        error={failed}
        onClose={() => setOpen(null)}
        onGone={onGone}
        onSave={saveDraft}
      />
    </View>
  );
}

/** The same function every time, which does what the newest one does, so what it is given to is not drawn again. */
function useLatest<A>(work: (arg: A) => void): (arg: A) => void {
  const newest = useRef(work);
  newest.current = work;
  return useCallback((arg: A) => newest.current(arg), []);
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: HIT, paddingHorizontal: space.xs },
  /** As wide as the settings button, so the time stands in the middle. */
  balance: { width: HIT },
  margin: { width: space.md },
  title: { paddingHorizontal: space.lg },
  week: { marginTop: space.xs },
  panel: { alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md },
  tightPanel: { paddingTop: space.xs, paddingBottom: space.xs },
  /** What is picked stands at one height, so it stays put as a word is held and let go under it. */
  pickedPanel: { paddingTop: space.xs },
  barePanel: { paddingTop: 0 },
  notice: { maxWidth: 480, marginBottom: space.sm },
  /** Its own target keeps it clear of the land. Above it are the buttons, which keep theirs. */
  offer: { marginBottom: -space.xs },
  stack: { alignItems: 'center', gap: space.md, width: '100%', maxWidth: 560 },
  close: { gap: space.sm },
  closest: { gap: space.xs },
  shrink: { flexShrink: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, rowGap: bubble.rowGap },
  all: { justifyContent: 'flex-start', paddingBottom: space.lg },
  savedLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wider: { marginHorizontal: -space.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  hub: { position: 'absolute', left: 0, right: 0, bottom: space.xs, alignItems: 'center', pointerEvents: 'box-none' },
});
