import React, { useContext, useEffect, useMemo, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Platform, StyleSheet, Text, View } from 'react-native';
import {
  MAX_FEELINGS,
  MAX_SENSATIONS,
  applyUpdate,
  feelingEntry,
  feelingsOf,
  sensationEntry,
  sensationsOf,
  withoutFeeling,
  withoutSensation,
  type CheckIn,
} from '../../domain/checkIn';
import { savedKey } from '../../storage/where';
import { News, useSaidOnceGone } from '../../ui/News';
import { applyFilter, type Filter } from '../../domain/filter';
import { recentContext } from '../../domain/recentContext';
import { familyOf, findFamily, nameOf, sensationKey } from '../../domain/vocabulary';
import { toDate, whenOf } from '../../domain/when';
import { useShell } from '../../app/shell';
import { useLang } from '../../i18n/useLang';
import { useCheckIns } from '../../storage';
import { CheckInChangedError, CheckInNotFoundError } from '../../storage/store';
import { bubble, space, type, ui, usePalette } from '../../theme';
import { ChoicePill } from '../../ui/ChoicePill';
import { ShareIcon, StarIcon } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { Glide } from '../../ui/Glide';
import { Swap } from '../../ui/Swap';
import { IconButton } from '../../ui/ScreenHeader';
import { InPane, Sheet } from '../../ui/Sheet';
import { confirmDestructive } from '../../ui/dialog';
import { Conflicts } from '../../ui/entry/Conflicts';
import { ContextFields } from '../../ui/entry/ContextFields';
import { WhenField } from '../../ui/entry/WhenField';
import { useEdits } from '../../ui/entry/useEdits';
import { PickPill } from '../checkin/PickPill';
import { FinderFooter, WordFinder } from '../checkin/WordFinder';
import { ShareSheet } from '../sharing/ShareSheet';
import { feelingColor } from '../wheel/wheelColors';
import { useFoot } from './EntryFoot';
import { EntryPage, Felt, Names } from './EntryPage';

type Props = {
  /** The check-in to open. Null closes the page. */
  id: string | null;
  /** Starts where it can be changed, as "Add a note" does. */
  edit?: boolean;
  onClose: () => void;
  /** Set while there are changes that are not saved, for what has to ask about them before it goes on. */
  first?: { current: ((then: () => void) => void) | null };
};

/** A saved check-in: everything on it can be read, changed, starred, shared or deleted. */
export function EntrySheet({ id, edit = false, onClose, first }: Props) {
  const { checkIns } = useCheckIns();
  const found = useMemo(() => checkIns.find((c) => c.id === id) ?? null, [checkIns, id]);
  // The page keeps what it showed while it slides away.
  const [last, setLast] = useState(found);
  if (found && found !== last) setLast(found);
  // Each opening starts afresh, with nothing left of what was being shared or deleted.
  const [visit, setVisit] = useState({ id, count: 0 });
  if (visit.id !== id) setVisit({ id, count: id === null ? visit.count : visit.count + 1 });
  const shown = found ?? (id === null || last?.id === id ? last : null);
  return shown ? <Entry key={`${shown.id} ${visit.count}`} checkIn={shown} wanted={id !== null} gone={found === null} edit={edit} onClose={onClose} first={first} /> : null;
}

type EntryProps = {
  checkIn: CheckIn;
  /** False while the page slides away. */
  wanted: boolean;
  /** It was deleted while this page was open. */
  gone: boolean;
  edit: boolean;
  onClose: () => void;
  first: Props['first'];
};

function Entry({ checkIn, wanted, gone, edit, onClose, first }: EntryProps) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const { checkIns, update, remove, restore, reload } = useCheckIns();
  const { showInJournal } = useShell();
  const said = useSaidOnceGone();
  const recent = useMemo(() => recentContext(checkIns), [checkIns]);

  /** Closed with changes still on it, for the next time it is opened. Closing otherwise forgets them. */
  const [keeping, setKeeping] = useState(false);
  // Nothing about a deleted check-in stays on the device. Unsaved changes to it stay on the page.
  const edits = useEdits(wanted || keeping ? checkIn : null, !gone || !wanted);
  const { text, changed, conflicts } = edits;
  /** A check-in opens to be read. Anything not saved opens it to be changed, so it is never out of sight. */
  const [editing, setEditing] = useState(edit);
  if (!editing && (changed || conflicts.length > 0)) setEditing(true);
  const reading = !editing;
  const [finding, setFinding] = useState(false);
  const [full, setFull] = useState<string | null>(null);
  /** Exactly what is shared: a copy, so nothing that happens later can change it. */
  const [sharing, setSharing] = useState<{ checkIn: CheckIn; unsaved: boolean } | null>(null);
  /** Share was pressed over changes that are not saved. */
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A save met something newer that does not clash with what is changed here. */
  const [joined, setJoined] = useState(false);

  // Nothing is waiting to be saved any more.
  if (joined && !changed && !busy) setJoined(false);

  const entries = edits.entries ?? checkIn.entries;
  const feelings = feelingsOf({ entries });
  const sensations = sensationsOf({ entries });
  const something = entries.length > 0 || !!text.what.trim();
  const settled = something && conflicts.length === 0;
  const visible = wanted && (!gone || (changed && !deleting));

  // Deleted in another tab, with nothing here to lose.
  const over = wanted && !visible;
  useEffect(() => {
    if (over) onClose();
  }, [over, onClose]);

  function reset() {
    edits.clear();
    setError(null);
    setFull(null);
    setAsking(false);
    setJoined(false);
  }

  function feel(id: string) {
    setFull(null);
    if (feelings.includes(id)) return edits.setEntries(withoutFeeling(entries, id));
    // A closer word takes the place of the broad one it belongs to.
    const broad = familyOf(id)?.id;
    const kept = broad && broad !== id ? withoutFeeling(entries, broad) : [...entries];
    if (feelingsOf({ entries: kept }).length >= MAX_FEELINGS) return setFull(t('checkIn.fullFeelings', { max: MAX_FEELINGS }));
    edits.setEntries([...kept, feelingEntry(id)]);
  }

  function sense(id: string) {
    setFull(null);
    if (sensations.some((s) => sensationKey(s) === sensationKey(id))) return edits.setEntries(withoutSensation(entries, id));
    if (sensations.length >= MAX_SENSATIONS) return setFull(t('checkIn.fullSensations', { max: MAX_SENSATIONS }));
    edits.setEntries([...entries, sensationEntry(id)]);
  }

  async function run(work: () => Promise<unknown>, failed: string, done?: () => void) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setJoined(false);
    try {
      await work();
      done?.();
    } catch (e) {
      // The page shows what is newer by now, beside what is not saved, or that it was deleted.
      if (e instanceof CheckInChangedError) setJoined(true);
      else if (!(e instanceof CheckInNotFoundError)) setError(t(failed));
    } finally {
      setBusy(false);
    }
  }

  /** Puts a deleted check-in back. Another tab may have done that first, with other words. */
  async function saveAgain() {
    if ((await restore([applyUpdate(checkIn, edits.changes)])) > 0) return;
    await reload();
    throw new CheckInChangedError(checkIn.id);
  }

  const save = () =>
    run(
      () => (gone ? saveAgain() : update(checkIn.id, edits.changes, checkIn)),
      'entry.saveError',
      () => {
        reset();
        // As a new one feels when it is saved.
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        said.say(t(savedKey), !pane);
        onClose();
      },
    );

  const saveAndShare = () =>
    run(async () => {
      const saved = await update(checkIn.id, edits.changes, checkIn);
      reset();
      setSharing({ checkIn: saved, unsaved: false });
    }, 'entry.saveError');

  const shareUnsaved = () => {
    setAsking(false);
    setSharing({ checkIn: applyUpdate(checkIn, edits.changes), unsaved: true });
  };

  const leave = (then: () => void = onClose) => {
    if (!changed) {
      reset();
      return then();
    }
    confirmDestructive(
      { title: t('entry.discardTitle'), body: t('entry.discardBody'), cancel: t('entry.keep'), confirm: t('entry.discardYes') },
      () => {
        reset();
        then();
      },
      // Those to a deleted check-in are nowhere but on this page, so it stays.
      () => {
        if (gone) return;
        setKeeping(true);
        then();
      },
    );
  };
  // Beside the list another check-in can be tapped while this one has changes, so it asks about them then too.
  const pane = useContext(InPane);
  useEffect(() => {
    if (!first) return;
    first.current = changed ? (busy ? () => undefined : leave) : null;
    return () => {
      first.current = null;
    };
  });

  const askDelete = () =>
    confirmDestructive(
      { title: t('entry.deleteTitle'), body: t('entry.deleteBody'), cancel: t('common.cancel'), confirm: t('entry.deleteYes') },
      () => {
        setDeleting(true);
        const work = () =>
          remove(checkIn.id).catch((e) => {
            setDeleting(false);
            throw e;
          });
        void run(work, 'entry.deleteError', () => {
          said.say(t('entry.deleted'), !pane);
          onClose();
        });
      },
    );

  const news = error ?? (!something ? t('entry.needsSomething') : conflicts.length > 0 ? t('conflict.first') : asking ? t('entry.shareAsk') : gone ? t('entry.gone') : joined ? t('entry.joined') : edits.fromBefore ? t('entry.fromBefore') : null);
  /** Words of this check-in that are in others too, each with how many hold it: its feelings, or what the body did when it has none. */
  const shared = useMemo(() => {
    const felt = feelingsOf(checkIn);
    const all: { id: string; filter: Filter }[] =
      felt.length > 0
        ? felt.map((id) => ({ id, filter: { feeling: id, ...(findFamily(id) ? { broadOnly: true } : {}) } }))
        : sensationsOf(checkIn).map((id) => ({ id, filter: { sensation: sensationKey(id) } }));
    return all.map((word) => ({ ...word, count: applyFilter(checkIns, word.filter, lang).length })).filter((word) => word.count > 1);
  }, [checkIn, checkIns, lang]);

  const named = feelings.length > 0 ? feelings : sensations;
  /** The check-in as it is on the page, saved or not. */
  const about = useMemo(() => ({ id: checkIn.id, createdAt: edits.when ? toDate(edits.when).toISOString() : checkIn.createdAt, allDay: edits.when ? edits.when.allDay : checkIn.allDay, entries }), [checkIn, edits.when, entries]);
  const foot = useFoot(about, pane);
  /** Each word with a way to take it back, on the page where words are chosen. */
  const pills = (
    <View style={styles.pills}>
      {feelings.map((x) => (
        <PickPill key={x} name={nameOf(x, lang)} color={feelingColor(x)} removeLabel={t('checkIn.remove', { name: nameOf(x, lang) })} onRemove={() => feel(x)} disabled={busy} />
      ))}
      {sensations.map((x) => (
        <PickPill key={x} name={nameOf(x, lang)} removeLabel={t('checkIn.remove', { name: nameOf(x, lang) })} onRemove={() => sense(x)} disabled={busy} />
      ))}
    </View>
  );
  return (
    <Sheet
      visible={visible}
      onClose={() => leave()}
      onGone={said.gone}
      label={named.map((id) => nameOf(id, lang)).join(', ') || t('entry.note')}
      busy={busy}
      closeLabel={changed ? t('common.cancel') : undefined}
      foot={foot}
      part={reading ? 'read' : 'edit'}
      actions={gone ? null : (
        <>
          <IconButton
            label={t(checkIn.starred ? 'entry.unstar' : 'entry.star')}
            onPress={() => void run(() => update(checkIn.id, { starred: !checkIn.starred }), 'entry.saveError')}
          >
            <Swap id={checkIn.starred ? 'on' : 'off'}>
              <StarIcon size={22} strokeWidth={1.2} color={p.ink} filled={checkIn.starred} />
            </Swap>
          </IconButton>
          <IconButton
            label={t('entry.share')}
            disabled={busy || !settled}
            onPress={() => (changed ? setAsking(true) : setSharing({ checkIn, unsaved: false }))}
          >
            <ShareIcon size={22} color={p.ink} />
          </IconButton>
          {/* As wide as the wider of the two, so nothing beside it moves. */}
          <View style={styles.turn}>
            <Swap end id={changed ? '' : reading ? 'read' : 'edit'} style={styles.turn}>
              {changed ? null : <PillButton variant="text" label={t(reading ? 'entry.edit' : 'common.done')} onPress={() => setEditing(reading)} disabled={busy} style={styles.toEnd} />}
            </Swap>
            {[t('entry.edit'), t('common.done')].map((label) => (
              <Text key={label} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[type.callout, ui.medium, styles.room]}>
                {label}
              </Text>
            ))}
          </View>
        </>
      )}
      footer={
        changed || error ? (
          <>
            {news ? (
              <News style={[type.callout, { color: error ? p.danger : p.ink }]}>{news}</News>
            ) : null}
            {asking && settled && !gone && changed ? (
              <>
                <PillButton label={t('entry.saveAndShare')} onPress={() => void saveAndShare()} disabled={busy} />
                <PillButton variant="outline" label={t('entry.shareUnsaved')} onPress={shareUnsaved} disabled={busy} />
                <PillButton variant="text" label={t('entry.shareNot')} onPress={() => setAsking(false)} disabled={busy} />
              </>
            ) : changed ? (
              <PillButton label={t(gone ? 'entry.saveAgain' : 'entry.save')} onPress={() => void save()} disabled={busy || !settled} />
            ) : null}
          </>
        ) : undefined
      }
    >
      {reading ? (
        <EntryPage checkIn={checkIn}>
          {shared.length > 0 ? (
            <View style={styles.pills}>
              {shared.map(({ id, filter, count }) => {
                const name = (findFamily(id) ? t('checkIn.keep', { name: nameOf(id, lang) }) : nameOf(id, lang)).toLocaleLowerCase(locale);
                const all = feelingColor(id) ? t('entry.allFelt', { count, feeling: name }) : t('entry.allWith', { count, name });
                return (
                  <ChoicePill
                    key={id}
                    wraps
                    label={all}
                    dot={feelingColor(id) ?? undefined}
                    selected={false}
                    accessibilityLabel={`${all}. ${t('patterns.opens')}`}
                    onPress={() => showInJournal(filter, { checkIn: checkIn.id })}
                  />
                );
              })}
            </View>
          ) : null}
        </EntryPage>
      ) : (
        <View style={styles.page}>
          <Conflicts
            conflicts={conflicts}
            onChoose={(field, what) => {
              // One of the two is gone now, so both are not here.
              setJoined(false);
              edits.choose(field, what);
            }}
          />
          <View style={styles.head}>
            <WhenField value={edits.when ?? whenOf(checkIn)} onChange={edits.setWhen} disabled={busy} />
            <View style={styles.words}>
              <Glide id={named.join()}>
                <Swap id={named.join()}>
                  <Names names={named.map((x) => nameOf(x, lang))} feelings={feelings} onRemove={(i) => (feelings.length > 0 ? feel(named[i]) : sense(named[i]))} disabled={busy} />
                </Swap>
              </Glide>
              <ChoicePill label={t('entry.change')} selected={false} onPress={() => setFinding(true)} disabled={busy} />
            </View>
          </View>
          <ContextFields value={text} onChange={edits.set} editable={!busy} recent={recent}>
            {sensations.length > 0 ? <Felt checkIn={about} /> : null}
          </ContextFields>
          {gone ? null : <PillButton variant="text" label={t('entry.delete')} onPress={askDelete} disabled={busy} style={styles.delete} />}
        </View>
      )}

      {/* Inside this page, because iOS opens a page only from the one on top. */}
      <WordFinder
        visible={visible && finding}
        title={t('entry.words')}
        feelings={feelings}
        sensations={sensations.map(sensationKey)}
        onFeeling={feel}
        onSensation={sense}
        full={full}
        onClose={() => setFinding(false)}
        footer={
          <FinderFooter
            chosen={entries.length > 0 ? '' : t('entry.noWords')}
            pills={entries.length > 0 ? pills : undefined}
            primary={t('common.done')} onPrimary={() => setFinding(false)}
          />
        }
      />
      <ShareSheet visible={visible && sharing !== null} only={sharing ?? undefined} onClose={() => setSharing(null)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl, paddingTop: space.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, rowGap: bubble.rowGap },
  head: { gap: space.md },
  words: { alignItems: 'flex-start', gap: space.sm },
  turn: { alignItems: 'flex-end' },
  toEnd: { alignItems: 'flex-end' },
  room: { height: 0, opacity: 0 },
  delete: { alignSelf: 'center' },
});
