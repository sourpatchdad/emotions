import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  MAX_FEELINGS,
  MAX_SENSATIONS,
  feelingEntry,
  feelingsOf,
  sensationEntry,
  sensationsOf,
  withoutFeeling,
  withoutSensation,
  type CheckIn,
  type EntryRecord,
} from '../../domain/checkIn';
import { recentContext } from '../../domain/recentContext';
import { familyOf, nameOf, sensationKey } from '../../domain/vocabulary';
import { toDate, whenOf, type When } from '../../domain/when';
import { useLang } from '../../i18n/useLang';
import { useCheckIns } from '../../storage';
import { bubble, space, type, usePalette } from '../../theme';
import { ChoicePill } from '../../ui/ChoicePill';
import { ShareIcon, StarIcon } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { IconButton } from '../../ui/ScreenHeader';
import { Sheet } from '../../ui/Sheet';
import { confirmDestructive } from '../../ui/dialog';
import { ContextFields, type ContextText } from '../../ui/entry/ContextFields';
import { WhenField } from '../../ui/entry/WhenField';
import { PickPill } from '../checkin/PickPill';
import { FinderFooter, WordFinder } from '../checkin/WordFinder';
import { ShareSheet } from '../sharing/ShareSheet';
import { feelingColor } from '../wheel/wheelColors';

type Props = {
  /** The check-in to open. Null closes the page. */
  id: string | null;
  onClose: () => void;
};

/** A saved check-in: everything on it can be read, changed, starred, shared or deleted. */
export function EntrySheet({ id, onClose }: Props) {
  const { checkIns } = useCheckIns();
  const found = useMemo(() => checkIns.find((c) => c.id === id) ?? null, [checkIns, id]);
  // The page keeps what it showed while it slides away.
  const [last, setLast] = useState(found);
  if (found && found !== last) setLast(found);
  const shown = found ?? last;
  return shown ? <Entry key={shown.id} checkIn={shown} visible={found !== null} onClose={onClose} /> : null;
}

const textOf = (c: CheckIn): ContextText => ({ who: c.who ?? '', what: c.what ?? '', where: c.where ?? '' });

function Entry({ checkIn, visible, onClose }: { checkIn: CheckIn; visible: boolean; onClose: () => void }) {
  const p = usePalette();
  const { t, lang } = useLang();
  const { checkIns, update, remove } = useCheckIns();
  const recent = useMemo(() => recentContext(checkIns), [checkIns]);

  // Null until changed, so what is left alone keeps its exact value.
  const [when, setWhen] = useState<When | null>(null);
  const [newEntries, setNewEntries] = useState<EntryRecord[] | null>(null);
  const [text, setText] = useState<ContextText>(() => textOf(checkIn));
  const [finding, setFinding] = useState(false);
  const [full, setFull] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saved = textOf(checkIn);
  const wrote = (['who', 'what', 'where'] as const).some((k) => text[k].trim() !== saved[k]);
  const changed = when !== null || newEntries !== null || wrote;
  const entries = newEntries ?? checkIn.entries;
  const feelings = feelingsOf({ entries });
  const sensations = sensationsOf({ entries });
  const something = entries.length > 0 || !!text.what.trim();

  function reset() {
    setWhen(null);
    setNewEntries(null);
    setText(textOf(checkIn));
    setError(null);
    setFull(null);
  }

  function feel(id: string) {
    setFull(null);
    if (feelings.includes(id)) return setNewEntries(withoutFeeling(entries, id));
    // A closer word takes the place of the broad one it belongs to.
    const broad = familyOf(id)?.id;
    const kept = broad && broad !== id ? withoutFeeling(entries, broad) : [...entries];
    if (feelingsOf({ entries: kept }).length >= MAX_FEELINGS) return setFull(t('checkIn.fullFeelings', { max: MAX_FEELINGS }));
    setNewEntries([...kept, feelingEntry(id)]);
  }

  function sense(id: string) {
    setFull(null);
    if (sensations.some((s) => sensationKey(s) === sensationKey(id))) return setNewEntries(withoutSensation(entries, id));
    if (sensations.length >= MAX_SENSATIONS) return setFull(t('checkIn.fullSensations', { max: MAX_SENSATIONS }));
    setNewEntries([...entries, sensationEntry(id)]);
  }

  async function run(work: () => Promise<unknown>, failed: string, done?: () => void) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
      done?.();
    } catch {
      setError(t(failed));
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    run(
      () =>
        update(checkIn.id, {
          who: text.who.trim() || null,
          what: text.what.trim() || null,
          where: text.where.trim() || null,
          ...(when ? { when: { createdAt: toDate(when).toISOString(), allDay: !!when.allDay } } : {}),
          ...(newEntries ? { entries: newEntries } : {}),
        }),
      'entry.saveError',
      () => {
        setWhen(null);
        setNewEntries(null);
        onClose();
      },
    );

  const leave = () => {
    if (!changed) return onClose();
    confirmDestructive(
      { title: t('entry.discardTitle'), body: t('entry.discardBody'), cancel: t('entry.keep'), confirm: t('entry.discardYes') },
      () => {
        reset();
        onClose();
      },
    );
  };

  const askDelete = () =>
    confirmDestructive(
      { title: t('entry.deleteTitle'), body: t('entry.deleteBody'), cancel: t('common.cancel'), confirm: t('entry.deleteYes') },
      () => void run(() => remove(checkIn.id), 'entry.deleteError', onClose),
    );

  const names = [...feelings, ...sensations].map((x) => nameOf(x, lang));
  return (
    <Sheet
      visible={visible}
      onClose={leave}
      busy={busy}
      closeLabel={changed ? t('common.cancel') : undefined}
      colors={feelings.flatMap((x) => feelingColor(x) ?? [])}
      actions={
        <>
          <IconButton
            label={t(checkIn.starred ? 'entry.unstar' : 'entry.star')}
            onPress={() => void run(() => update(checkIn.id, { starred: !checkIn.starred }), 'entry.saveError')}
          >
            <StarIcon size={22} strokeWidth={1.2} color={p.ink} filled={checkIn.starred} />
          </IconButton>
          <IconButton label={t('entry.share')} onPress={() => setSharing(true)}>
            <ShareIcon size={22} color={p.ink} />
          </IconButton>
        </>
      }
      footer={
        changed || error ? (
          <>
            {error || !something ? (
              <Text accessibilityLiveRegion="polite" style={[type.callout, { color: error ? p.danger : p.ink }]}>
                {error ?? t('entry.needsSomething')}
              </Text>
            ) : null}
            {changed ? <PillButton label={t('entry.save')} onPress={() => void save()} disabled={busy || !something} /> : null}
          </>
        ) : undefined
      }
    >
      <View style={styles.page}>
        <WhenField value={when ?? whenOf(checkIn)} onChange={setWhen} disabled={busy} />
        <View style={styles.pills}>
          {feelings.map((x) => (
            <PickPill key={x} name={nameOf(x, lang)} color={feelingColor(x)} removeLabel={t('checkIn.remove', { name: nameOf(x, lang) })} onRemove={() => feel(x)} />
          ))}
          {sensations.map((x) => (
            <PickPill key={x} name={nameOf(x, lang)} removeLabel={t('checkIn.remove', { name: nameOf(x, lang) })} onRemove={() => sense(x)} />
          ))}
          <ChoicePill label={t('entry.change')} selected={false} onPress={() => setFinding(true)} disabled={busy} />
        </View>
        <ContextFields value={text} onChange={(key, value) => setText((was) => ({ ...was, [key]: value }))} editable={!busy} recent={recent} />
        <PillButton variant="text" label={t('entry.delete')} onPress={askDelete} disabled={busy} style={styles.delete} />
      </View>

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
        footer={<FinderFooter chosen={names.join(', ') || t('entry.noWords')} primary={t('common.done')} onPrimary={() => setFinding(false)} />}
      />
      <ShareSheet visible={visible && sharing} ids={[checkIn.id]} onClose={() => setSharing(false)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl, paddingTop: space.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, rowGap: bubble.rowGap },
  delete: { alignSelf: 'center' },
});
