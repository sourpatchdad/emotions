import React, { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { localeTag } from '../../i18n/locale';
import { MAX_ENTRIES_PER_CHECK_IN, type CheckIn, type CheckInUpdate, type EntryRecord } from '../../storage/types';
import { labelFor } from '../../domain/vocabulary/lookup';
import { ChoicePill } from '../../ui/ChoicePill';
import { PillButton } from '../../ui/PillButton';
import { confirmDestructive } from '../../ui/dialog';
import { ContextFields, type ContextText } from '../checkin/ContextFields';
import { FeelingPicker } from '../checkin/FeelingPicker';
import { WhenField } from '../checkin/WhenField';
import { toDate, whenOf, type When } from '../checkin/when';
import { CloseIcon, StarIcon } from '../../ui/Icons';
import type { RecentContext } from '../checkin/recentContext';
import { bubble, HIT, radius, space, type, ui, usePalette } from '../../theme';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { coreColor } from './coreColor';
import { ShareSheet, type ShareScope } from '../sharing/ShareSheet';
import type { Lang } from './dates';

type Props = {
  /** The check-in to show. Null closes the sheet. */
  checkIn: CheckIn | null;
  lang: Lang;
  recent: RecentContext;
  onClose: () => void;
  /** Resolves once the change is stored; rejects to keep the sheet open with an error line. */
  onSave: (id: string, changes: CheckInUpdate) => Promise<void>;
  /** Called after the person confirms. Resolves once the check-in is gone. */
  onDelete: (id: string) => Promise<void>;
};

function toFields(c: CheckIn | null): ContextText {
  return { who: c?.who ?? '', what: c?.what ?? '', where: c?.where ?? '' };
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** A saved check-in, opened from History: its time, feelings and context, all editable, and Delete. */
export function CheckInDetailSheet({ checkIn, lang, recent, onClose, onSave, onDelete }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();

  // Keep the last check-in on screen while the sheet slides away.
  const lastShown = useRef<CheckIn | null>(checkIn);
  if (checkIn) lastShown.current = checkIn;
  const shown = checkIn ?? lastShown.current;

  const [fields, setFields] = useState<ContextText>(() => toFields(checkIn));
  // Null until changed, so an untouched time keeps its exact minute.
  const [when, setWhen] = useState<When | null>(null);
  const [newEntries, setNewEntries] = useState<EntryRecord[] | null>(null);
  const [newStar, setNewStar] = useState<boolean | null>(null);
  /** The feeling on the wheel: its place in the list, one past the end to add, null when closed. */
  const [picking, setPicking] = useState<number | null>(null);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Start fresh each time a different check-in opens, in the same render so the
  // previous check-in's text never flashes.
  const openId = checkIn?.id ?? null;
  const [fieldsFor, setFieldsFor] = useState(openId);
  if (openId && openId !== fieldsFor) {
    setFieldsFor(openId);
    setFields(toFields(checkIn));
    setWhen(null);
    setNewEntries(null);
    setNewStar(null);
    setPicking(null);
    setSharing(false);
    setBusy(null);
    setError(null);
  } else if (!openId && fieldsFor !== null) {
    setFieldsFor(null);
  }

  const starred = newStar ?? !!shown?.starred;
  const changed =
    !!shown &&
    (when !== null ||
      newEntries !== null ||
      starred !== !!shown.starred ||
      blankToNull(fields.who) !== shown.who ||
      blankToNull(fields.what) !== shown.what ||
      blankToNull(fields.where) !== shown.where);

  const locale = localeTag(lang);

  const entries = newEntries ?? shown?.entries ?? [];
  const useFeeling = (entry: EntryRecord) => {
    setNewEntries(picking! < entries.length ? entries.map((e, i) => (i === picking ? entry : e)) : [...entries, entry]);
    setPicking(null);
  };

  const close = () => {
    if (!busy) onClose();
  };

  const save = async () => {
    if (!shown || !changed || busy) return;
    setBusy('saving');
    setError(null);
    try {
      await onSave(shown.id, {
        who: blankToNull(fields.who),
        what: blankToNull(fields.what),
        where: blankToNull(fields.where),
        ...(when ? { when: { createdAt: toDate(when).toISOString(), allDay: !!when.allDay } } : {}),
        ...(starred !== !!shown.starred ? { starred } : {}),
        ...(newEntries ? { entries: newEntries } : {}),
      });
      setBusy(null);
      onClose();
    } catch {
      setBusy(null);
      setError(t('detail.saveError'));
    }
  };

  const shareScopes = useMemo<ShareScope[]>(() => {
    if (!shown) return [];
    const rangeLabel = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', year: 'numeric' }).format(
      new Date(shown.createdAt),
    );
    return [{ label: t('detail.share'), checkIns: [shown], rangeLabel, includeDayHeadings: true }];
  }, [shown, locale, t]);

  const confirmDelete = () => {
    if (!shown || busy) return;
    const id = shown.id;
    confirmDestructive(
      {
        title: t('history.deleteTitle'),
        body: t('history.deleteBody'),
        cancel: t('history.cancel'),
        confirm: t('history.delete'),
      },
      async () => {
        setBusy('deleting');
        setError(null);
        try {
          await onDelete(id);
          setBusy(null);
          onClose();
        } catch {
          setBusy(null);
          setError(t('detail.deleteError'));
        }
      },
    );
  };

  const saveDisabled = !changed || !!busy;

  return (
    <Modal
      visible={!!checkIn}
      animationType={reduceMotion ? 'none' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, backgroundColor: p.bg }}
      >
        {/* An iOS page sheet starts below the status bar. Android and the web fill the screen. */}
        <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? space.sm : insets.top + space.sm }]}>
          <Pressable
            accessibilityRole="button"
            disabled={!!busy}
            accessibilityState={{ disabled: !!busy }}
            onPress={close}
            style={[styles.headerButton, !!busy && styles.disabled]}
            hitSlop={4}
          >
            <Text style={[type.body, { color: p.inkSoft }]}>{t('detail.cancel')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={saveDisabled}
            accessibilityState={{ disabled: saveDisabled, busy: busy === 'saving' }}
            onPress={save}
            style={[styles.headerButton, saveDisabled && styles.disabled]}
            hitSlop={4}
          >
            <Text style={[type.body, ui.strong, { color: p.ink }]}>{t('detail.save')}</Text>
          </Pressable>
        </View>

        {shown ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
          >
            <WhenField value={when ?? whenOf(shown)} onChange={setWhen} disabled={!!busy} />

            <View style={[styles.feelings, { backgroundColor: p.surface }]}>
              {entries.map((e, i) => {
                const name = labelFor(e.nuanceId, lang);
                return (
                  <View key={`${e.symptomId}-${i}`} style={styles.entry}>
                    <View style={styles.flex}>
                      <View style={styles.nuanceLine}>
                        <View
                          style={[styles.swatch, { backgroundColor: coreColor(e.coreId, p.scheme) ?? p.inkFaint }]}
                          accessibilityElementsHidden
                          importantForAccessibility="no"
                        />
                        <Text style={[type.headline, styles.shrink, { color: p.ink }]}>{name}</Text>
                      </View>
                      <Text style={[type.callout, styles.indent, { color: p.inkSoft }]}>
                        {labelFor(e.coreId, lang)} · {labelFor(e.symptomId, lang)}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('a11y.breadcrumb', { name })}
                      disabled={!!busy}
                      onPress={() => setPicking(i)}
                      style={({ pressed }) => [styles.action, { opacity: busy ? 0.4 : pressed ? 0.5 : 1 }]}
                    >
                      <Text style={[type.callout, ui.strong, { color: p.ink }]}>{t('detail.change')}</Text>
                    </Pressable>
                    {/* A check-in keeps at least one feeling. */}
                    {entries.length > 1 ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('checkIn.removeEntry', { name })}
                        disabled={!!busy}
                        onPress={() => setNewEntries(entries.filter((_, n) => n !== i))}
                        style={({ pressed }) => [styles.remove, { opacity: busy ? 0.4 : pressed ? 0.5 : 1 }]}
                      >
                        <CloseIcon color={p.inkSoft} />
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
            </View>
            <View style={styles.under}>
              {entries.length < MAX_ENTRIES_PER_CHECK_IN ? (
                <ChoicePill
                  label={t('checkIn.addAnother')}
                  selected={false}
                  onPress={() => setPicking(entries.length)}
                  disabled={!!busy}
                />
              ) : null}
              <ChoicePill
                label={t(starred ? 'detail.starred' : 'detail.star')}
                mark={<StarIcon size={14} color={p.ink} filled={starred} />}
                selected={starred}
                accessibilityLabel={t('detail.star')}
                accessibilityHint={t('detail.starHint')}
                onPress={() => setNewStar(!starred)}
                disabled={!!busy}
              />
            </View>

            <View style={styles.fields}>
              <ContextFields
                value={fields}
                onChange={(key, text) => setFields((c) => ({ ...c, [key]: text }))}
                editable={!busy}
                recent={recent}
              />
            </View>

            {error ? (
              <Text accessibilityLiveRegion="polite" style={[type.callout, { color: p.danger, marginTop: space.lg }]}>
                {error}
              </Text>
            ) : null}

            <PillButton
              variant="outline"
              label={t('detail.share')}
              onPress={() => setSharing(true)}
              disabled={!!busy}
              style={styles.shareButton}
            />

            <Pressable
              accessibilityRole="button"
              disabled={!!busy}
              accessibilityState={{ disabled: !!busy, busy: busy === 'deleting' }}
              onPress={confirmDelete}
              style={({ pressed }) => [
                styles.deleteButton,
                { opacity: busy ? 0.4 : pressed ? 0.6 : 1 },
              ]}
            >
              <Text style={[type.callout, ui.medium, { color: p.inkSoft }]}>{t('detail.delete')}</Text>
            </Pressable>
          </ScrollView>
        ) : null}
      </KeyboardAvoidingView>

      <FeelingPicker
        visible={!!checkIn && picking !== null}
        entry={picking === null ? null : entries[picking] ?? null}
        onCancel={() => setPicking(null)}
        onPick={useFeeling}
      />
      <ShareSheet
        visible={!!checkIn && sharing}
        scopes={shareScopes}
        lang={lang}
        onClose={() => setSharing(false)}
      />
    </Modal>
  );
}

const SWATCH = 10;

const styles = StyleSheet.create({
  disabled: { opacity: 0.4 },
  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.md },
  headerButton: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  feelings: {
    marginTop: space.md,
    borderRadius: radius.card,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    gap: space.md,
  },
  flex: { flex: 1 },
  action: { minHeight: HIT, justifyContent: 'center', paddingLeft: space.md },
  // The icon lines up with the card's edge; its target reaches past it.
  remove: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center', marginRight: -space.lg },
  under: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap, marginTop: space.md },
  entry: { flexDirection: 'row', alignItems: 'center' },
  nuanceLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: SWATCH, height: SWATCH, borderRadius: SWATCH / 2 },
  shrink: { flexShrink: 1 },
  indent: { marginLeft: SWATCH + space.sm },
  fields: { marginTop: space.xl },
  deleteButton: {
    minHeight: HIT,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    marginTop: space.md,
  },
  shareButton: { marginTop: space.xxl, alignSelf: 'stretch' },
});
