import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InFrontContext, useShell } from '../../app/shell';
import { MAX_FEELINGS, MAX_NOTE, MAX_SENSATIONS, feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { dayKey, dayKeyOfIso } from '../../domain/dates';
import type { Filter } from '../../domain/filter';
import { recentContext } from '../../domain/recentContext';
import { feelingsIn, meaningOf, nameOf } from '../../domain/vocabulary';
import { startWhen, toDate, type When } from '../../domain/when';
import { useLang } from '../../i18n/useLang';
import { useCheckIns } from '../../storage';
import { StorageBlockedError, StorageUnreadableError } from '../../storage/store';
import { savedKey, storageProblemKey } from '../../storage/where';
import { confirmDestructive } from '../../ui/dialog';
import { HIT, balanced, space, type, usePalette } from '../../theme';
import { CheckIcon } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { SettingsButton } from '../../ui/ScreenHeader';
import { useFrame } from '../../ui/layout';
import { useBrowserBack } from '../../ui/useBrowserBack';
import type { ContextText } from '../../ui/entry/ContextFields';
import EmotionWheel from '../wheel/EmotionWheel';
import { feelingColor } from '../wheel/wheelColors';
import { fanFor, wheelLayout, wheelWords, type Ring, type Segment } from '../wheel/wheelGeometry';
import { NO_PICKS, closeFamily, entriesFrom, keepBroad, openFamily, toggleFeeling, toggleSensation, waiting, type Picks } from '../wheel/wheelSelection';
import { readDraft, useKeptDraft } from './draft';
import { Lens, Meaning, type LensHandle } from './Lens';
import { NoteSheet } from './NoteSheet';
import { PickPill } from './PickPill';
import { WhenButton } from './WhenButton';
import { FinderFooter, WordFinder } from './WordFinder';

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

type Open = 'finder' | 'note' | null;

const always = () => true;

export default function CheckInScreen({ day = null, visit = 0, reset = 0, onScreen = always }: Props) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const insets = useSafeAreaInsets();
  const { width, height, tabBar } = useFrame();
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
  useKeptDraft({ picks, text, when }, (left) => {
    setPicks((now) => ({ ...left.picks, open: now.open }));
    setText(left.text);
    setWhen(left.when);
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
  const picked = useMemo(() => new Set([...picks.feelings, ...picks.sensations]), [picks]);

  // Two quick taps can both arrive before the page is drawn again. The second builds on the first.
  const newest = useRef(picks);
  newest.current = picks;

  function change(next: Picks | null, tooMany?: string) {
    lens.current?.show(null);
    setHeld(null);
    setSavedId(null);
    setFailed(null);
    setFull(next ? null : (tooMany ?? null));
    if (!next) return;
    newest.current = next;
    setPicks(next);
  }

  const feel = (id: string) => change(toggleFeeling(newest.current, id), t('checkIn.fullFeelings', { max: MAX_FEELINGS }));
  const sense = (id: string) => change(toggleSensation(newest.current, id), t('checkIn.fullSensations', { max: MAX_SENSATIONS }));

  function pick(ring: Ring, id: string) {
    if (ring === 'family') change(openFamily(newest.current, id));
    else if (ring === 'feeling') feel(id);
    else sense(id);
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
        change(NO_PICKS);
        setText(NO_TEXT);
        setWhen(null);
        setOpen(null);
        setSavedId(c.id);
        focusSaved.current = true;
        AccessibilityInfo.announceForAccessibility(savedLine(c));
      },
    );
  }

  /** The journal opens on today, so only a check-in on another day needs its day picked. */
  function dayOf(c: CheckIn): Filter {
    const day = dayKeyOfIso(c.createdAt);
    return day === dayKey(new Date()) ? {} : { from: day, to: day };
  }

  function savedLine(c: CheckIn): string {
    const at = new Date(c.createdAt);
    const place = t(savedKey);
    if (dayKey(at) === dayKey(new Date())) return place;
    const date = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }).format(at);
    return `${t('checkIn.savedTo', { date })} ${place}`;
  }

  // ---- Layout ----
  const available = height - insets.top - (tabBar ? insets.bottom : 0) - tabBar;
  // A phone on its side, or a page zoomed in, has no room for words above the wheel. They go beside it.
  const beside = available < 470 && width > available * 1.2;
  const layout = beside ? wheelLayout(Math.round((width - insets.left - insets.right) * 0.55), available, 0) : wheelLayout(width, available);
  const room = beside ? available : available - layout.height;
  const tight = room < 235;
  /** No room for a family's meaning over the question. Beside the wheel the lines are shorter, so there are more. */
  const brief = room < (beside ? 310 : 260);

  // On a narrow window some words of a large family wait past the edge.
  const closer = t(picks.open && fanFor(feelingsIn(picks.open).length, layout).slack > 0 ? 'checkIn.closerTurn' : 'checkIn.closer');

  const nameList = (ids: readonly string[]) => ids.map((id) => nameOf(id, lang));
  const past = when !== null && when.day !== dayKey(new Date());
  const last = picks.feelings.at(-1) ?? picks.sensations.at(-1);

  const pills = (
    <>
      {picks.feelings.map((id) => (
        <PickPill key={id} name={nameOf(id, lang)} color={feelingColor(id)} removeLabel={t('checkIn.remove', { name: nameOf(id, lang) })} onRemove={() => feel(id)} />
      ))}
      {picks.sensations.map((id) => (
        <PickPill key={id} name={nameOf(id, lang)} removeLabel={t('checkIn.remove', { name: nameOf(id, lang) })} onRemove={() => sense(id)} />
      ))}
      {isBlank(text) ? null : (
        <PickPill name={t('checkIn.noteOnly')} removeLabel={t('checkIn.editNote')} edit onRemove={() => goTo('note')} />
      )}
    </>
  );
  const opened = picks.open;
  const hasPills = picked.size > 0 || !isBlank(text);

  const saveButton = <PillButton label={t('checkIn.save')} onPress={saveDraft} disabled={saving || !canSave} />;
  const actions = (
    <View style={styles.actions}>
      {saveButton}
      <PillButton variant="outline" label={t(isBlank(text) ? 'checkIn.addNote' : 'checkIn.editNote')} onPress={() => goTo('note')} disabled={saving} />
    </View>
  );
  const unsure = <PillButton variant="outline" label={t('checkIn.unsure')} onPress={() => goTo('finder')} />;
  const problem = failed ? (
    <Text accessibilityLiveRegion="assertive" style={[type.callout, balanced, { color: p.danger }]}>
      {failed}
    </Text>
  ) : null;

  let panel: React.ReactNode;
  if (held) {
    panel = (
      <View style={styles.stack}>
        <Meaning live name={held.name} meaning={held.meaning} />
        {hasPills ? (tight ? saveButton : actions) : opened ? null : unsure}
      </View>
    );
  } else if (saved) {
    panel = (
      <View style={styles.stack}>
        <View ref={savedRef} accessibilityLiveRegion="polite" tabIndex={-1} style={styles.savedLine}>
          <CheckIcon color={p.ink} />
          <Text style={[type.callout, { color: p.ink }]}>{savedLine(saved)}</Text>
        </View>
        <Text numberOfLines={2} style={[type.headline, balanced, { color: p.ink }]}>
          {nameList([...feelingsOf(saved), ...sensationsOf(saved)]).join(', ') || t('checkIn.noteOnly')}
        </Text>
        <View style={styles.actions}>
          <PillButton variant="outline" label={t(saved.what ? 'checkIn.editNote' : 'checkIn.addNote')} onPress={() => openCheckIn(saved.id)} />
          <PillButton variant="outline" label={t('checkIn.inJournal')} onPress={() => showInJournal(dayOf(saved))} />
        </View>
      </View>
    );
  } else if (opened) {
    panel = (
      <View style={styles.stack}>
        <Meaning live name={nameOf(opened, lang)} meaning={brief ? closer : (meaningOf(opened, lang) ?? '')} />
        {brief ? null : <Text style={[type.callout, balanced, { color: p.ink }]}>{closer}</Text>}
        {broad ? (
          <View style={styles.actions}>
            <PillButton variant="outline" label={t('checkIn.keep', { name: nameOf(opened, lang) })} onPress={() => change(keepBroad(newest.current))} />
          </View>
        ) : null}
      </View>
    );
  } else if (hasPills) {
    const chosenSoFar = (
      <>
        <View style={styles.pills}>{pills}</View>
        {full ? (
          <Text accessibilityLiveRegion="polite" style={[type.callout, balanced, { color: p.ink }]}>
            {full}
          </Text>
        ) : null}
        {problem}
      </>
    );
    const meaning = last && !full && !problem ? <Meaning meaning={meaningOf(last, lang) ?? ''} /> : null;
    panel = (
      <View style={styles.stack}>
        {/* With less room, what is picked makes way for the word being read. The wheel still shows it. */}
        {room < 260 ? null : chosenSoFar}
        <Lens ref={lens} onPick={(s) => pick(s.ring, s.id)} beside={saveButton}>
          <View style={styles.saving}>
            {/* Where there is little room, what can be done comes before what can be read. */}
            {room < 260 ? chosenSoFar : null}
            {tight ? null : meaning}
            {actions}
            {full || problem ? null : picks.feelings.length === 0 && picks.sensations.length > 0 ? (
              // The body came first. Words are offered only when asked for.
              <PillButton variant="text" label={t('checkIn.seeWords')} onPress={() => goTo('finder')} />
            ) : picks.sensations.length === 0 && picks.feelings.length === 1 ? (
              <Text style={[tight ? type.footnote : type.callout, balanced, { color: p.inkSoft }]} textBreakStrategy="balanced">
                {t('checkIn.bodyHint')}
              </Text>
            ) : tight ? (
              meaning
            ) : null}
          </View>
        </Lens>
      </View>
    );
  } else {
    panel = (
      <Lens ref={lens} onPick={(s) => pick(s.ring, s.id)} beside={unsure}>
        <View style={styles.stack}>
          <Text style={[type.callout, balanced, { color: p.inkSoft }]} textBreakStrategy="balanced">
            {t('checkIn.hint')}
          </Text>
          {unsure}
        </View>
      </Lens>
    );
  }

  const chosen = nameList([...feelings, ...picks.sensations]).join(', ');

  return (
    <View style={[styles.screen, beside && styles.beside, { backgroundColor: p.bg, paddingTop: insets.top }, beside && { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <View style={styles.flex}>
        <View style={styles.top}>
          <WhenButton
            value={when}
            onChange={(next) => {
              setSavedId(null);
              setWhen(next);
            }}
          />
          <SettingsButton />
        </View>
        <Text accessibilityRole="header" style={[tight ? type.headline : type.title, balanced, styles.title, { color: p.ink }]}>
          {t(past ? 'checkIn.titlePast' : 'checkIn.title')}
        </Text>
        <ScrollView style={styles.flex} contentContainerStyle={[styles.panel, tight && styles.tightPanel]} keyboardShouldPersistTaps="handled">
          {storageError && !failed ? (
            <Text accessibilityLiveRegion="polite" style={[type.footnote, balanced, styles.notice, { color: p.danger }]}>
              {t(storageProblemKey(storageError))}
            </Text>
          ) : null}
          {panel}
        </ScrollView>
      </View>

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
            setHeld(segment);
          }}
          onTurn={(segment) => {
            if (savedId) setSavedId(null);
            lens.current?.show(segment);
          }}
          describing={held !== null}
          a11y={{
            label: t('wheel.label'),
            hint: t(Platform.OS === 'web' ? 'wheel.hintKeys' : 'wheel.hint'),
            value: (s, on) => {
              const said = t(`wheel.${s.ring}`, { name: s.name, meaning: s.meaning });
              return on ? t('wheel.picked', { value: said }) : said;
            },
          }}
        />
        {/* In the empty middle of the wheel, so it is always in reach. */}
        {opened ? (
          <View pointerEvents="box-none" style={styles.hub}>
            <PillButton variant="text" label={t('checkIn.back')} onPress={() => change(closeFamily(newest.current))} />
          </View>
        ) : null}
      </View>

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
              {problem}
              {entries.length > 0 ? (
                <FinderFooter
                  chosen={chosen}
                  fits={feelings.length === 0 ? t('checkIn.seeWords') : undefined}
                  onFits={seeFits}
                  primary={t(feelings.length > 0 ? 'checkIn.save' : 'finder.saveWithout')}
                  onPrimary={saveDraft}
                  disabled={saving}
                  secondary={t(words ? 'finder.toNote' : isBlank(text) ? 'checkIn.addNote' : 'checkIn.editNote')}
                  onSecondary={() => noteWith(words)}
                />
              ) : (
                <FinderFooter chosen="" primary={t(words ? 'finder.toNote' : 'finder.saveNote')} onPrimary={() => noteWith(words)} />
              )}
            </>
          );
        }}
      />
      <NoteSheet
        visible={open === 'note'}
        feelings={feelings.map((id) => ({ name: nameOf(id, lang), color: feelingColor(id) }))}
        sensations={nameList(picks.sensations)}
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
        onSave={saveDraft}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  beside: { flexDirection: 'row' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: HIT, paddingLeft: space.lg, paddingRight: space.xs },
  title: { paddingHorizontal: space.lg },
  panel: { alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md },
  tightPanel: { paddingTop: space.xs, paddingBottom: space.xs },
  notice: { maxWidth: 480, marginBottom: space.sm },
  stack: { alignItems: 'center', gap: space.md, width: '100%', maxWidth: 560 },
  saving: { alignItems: 'center', gap: space.sm, width: '100%' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, rowGap: space.md },
  savedLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  hub: { position: 'absolute', left: 0, right: 0, bottom: space.xs, alignItems: 'center' },
});
