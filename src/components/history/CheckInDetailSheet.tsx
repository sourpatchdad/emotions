import React, { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { localeTag } from '../../i18n/locale';
import { MAX_ENTRIES_PER_CHECK_IN, type CheckIn, type CheckInUpdate, type EntryRecord } from '../../db/types';
import { labelFor } from '../../data/lookup';
import { formatCheckInsForShare } from '../../share/formatCheckIns';
import { reportFilesSupported } from '../../share/reportFile';
import { PillButton } from '../ui/PillButton';
import { confirmDestructive, showMessage } from '../ui/dialog';
import { ContextFields, type ContextText } from '../checkin/ContextFields';
import { FeelingPicker } from '../checkin/FeelingPicker';
import { WhenField } from '../checkin/WhenField';
import { toDate, whenOf, type When } from '../checkin/when';
import { CloseIcon } from '../ui/Icons';
import type { RecentContext } from '../checkin/recentContext';
import { figures, HIT, radius, space, type, ui, usePalette } from '../../theme';
import { useReduceMotion } from '../ui/useReduceMotion';
import { coreColor } from './coreColor';
import { ShareSheet, type ShareScope } from './ShareSheet';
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
  const [whenOpen, setWhenOpen] = useState(false);
  const [newEntries, setNewEntries] = useState<EntryRecord[] | null>(null);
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
    setWhenOpen(false);
    setNewEntries(null);
    setPicking(null);
    setSharing(false);
    setBusy(null);
    setError(null);
  } else if (!openId && fieldsFor !== null) {
    setFieldsFor(null);
  }

  const changed =
    !!shown &&
    (when !== null ||
      newEntries !== null ||
      blankToNull(fields.who) !== shown.who ||
      blankToNull(fields.what) !== shown.what ||
      blankToNull(fields.where) !== shown.where);

  const locale = localeTag(lang);
  const allDayText = t('context.allDay');
  const { heading, time } = useMemo(() => {
    if (!shown) return { heading: '', time: '' };
    const date = when ? toDate(when) : new Date(shown.createdAt);
    const allDay = when ? when.allDay : shown.allDay;
    const thisYear = date.getFullYear() === new Date().getFullYear();
    const raw = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      ...(thisYear ? {} : { year: 'numeric' as const }),
    }).format(date);
    return {
      heading: raw.charAt(0).toLocaleUpperCase(locale) + raw.slice(1),
      time: allDay
        ? allDayText
        : new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date),
    };
  }, [shown, when, locale, allDayText]);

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

  const shareOne = async () => {
    if (!shown) return;
    if (reportFilesSupported) {
      setSharing(true);
      return;
    }
    try {
      const { rangeLabel } = shareScopes[0];
      const message = formatCheckInsForShare([shown], {
        rangeLabel, lang, t, labelFor, locale, includeDayHeadings: true,
      });
      await Share.share({ message });
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') return;
      showMessage(t('history.shareError'), t('history.tryAgain'));
    }
  };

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
        <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? insets.top + space.sm : space.sm }]}>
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
            <Text accessibilityRole="header" style={[type.title, { color: p.ink }]}>
              {heading}
            </Text>
            {whenOpen ? (
              <View style={styles.when}>
                <WhenField saved value={when ?? whenOf(shown)} onChange={setWhen} disabled={!!busy} />
              </View>
            ) : (
              <View style={styles.time}>
                <Text style={[type.callout, figures, styles.flex, { color: p.inkSoft }]}>{time}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('a11y.breadcrumb', { name: time })}
                  disabled={!!busy}
                  onPress={() => setWhenOpen(true)}
                  style={({ pressed }) => [styles.action, { opacity: busy ? 0.4 : pressed ? 0.5 : 1 }]}
                >
                  <Text style={[type.callout, ui.strong, { color: p.ink }]}>{t('detail.change')}</Text>
                </Pressable>
              </View>
            )}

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
            {entries.length < MAX_ENTRIES_PER_CHECK_IN ? (
              <PillButton
                variant="outline"
                label={t('checkIn.addAnother')}
                onPress={() => setPicking(entries.length)}
                disabled={!!busy}
                style={styles.add}
              />
            ) : null}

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
              onPress={() => void shareOne()}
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
    marginTop: space.sm,
    borderRadius: radius.card,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    gap: space.md,
  },
  flex: { flex: 1 },
  time: { flexDirection: 'row', alignItems: 'center', minHeight: HIT },
  when: { marginTop: space.sm, marginBottom: space.md },
  action: { minHeight: HIT, justifyContent: 'center', paddingLeft: space.md },
  // The icon lines up with the card's edge; its target reaches past it.
  remove: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center', marginRight: -space.lg },
  add: { marginTop: space.md, alignSelf: 'flex-start' },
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
