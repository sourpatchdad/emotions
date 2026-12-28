import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { localeTag } from '../../i18n/locale';
import type { CheckIn, CheckInContextUpdate } from '../../db/types';
import { labelFor } from '../../data/lookup';
import { formatCheckInsForShare } from '../../share/formatCheckIns';
import { PillButton } from '../ui/PillButton';
import { HIT, radius, space, type, ui, usePalette } from '../../theme';
import { useReduceMotion } from '../ui/useReduceMotion';
import { coreColor } from './coreColor';
import type { Lang } from './dates';

type Fields = { who: string; what: string; where: string };

type Props = {
  /** The check-in to show. Null closes the sheet. */
  checkIn: CheckIn | null;
  lang: Lang;
  onClose: () => void;
  /** Resolves once the change is stored; rejects to keep the sheet open with an error line. */
  onSave: (id: string, context: CheckInContextUpdate) => Promise<void>;
  /** Called after the person confirms. Resolves once the check-in is gone. */
  onDelete: (id: string) => Promise<void>;
};

function toFields(c: CheckIn | null): Fields {
  return { who: c?.who ?? '', what: c?.what ?? '', where: c?.where ?? '' };
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** A saved check-in, opened from History: its feelings, editable context, and Delete. */
export function CheckInDetailSheet({ checkIn, lang, onClose, onSave, onDelete }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const whatInput = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Keep the last check-in on screen while the sheet slides away.
  const lastShown = useRef<CheckIn | null>(checkIn);
  if (checkIn) lastShown.current = checkIn;
  const shown = checkIn ?? lastShown.current;

  const [fields, setFields] = useState<Fields>(() => toFields(checkIn));
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Start fresh each time a different check-in opens, in the same render so the
  // previous check-in's text never flashes.
  const openId = checkIn?.id ?? null;
  const [fieldsFor, setFieldsFor] = useState(openId);
  if (openId && openId !== fieldsFor) {
    setFieldsFor(openId);
    setFields(toFields(checkIn));
    setBusy(null);
    setError(null);
  } else if (!openId && fieldsFor !== null) {
    setFieldsFor(null);
  }

  const changed =
    !!shown &&
    (blankToNull(fields.who) !== shown.who ||
      blankToNull(fields.what) !== shown.what ||
      blankToNull(fields.where) !== shown.where);

  const locale = localeTag(lang);
  const { heading, time } = useMemo(() => {
    if (!shown) return { heading: '', time: '' };
    const date = new Date(shown.createdAt);
    const thisYear = date.getFullYear() === new Date().getFullYear();
    const raw = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      ...(thisYear ? {} : { year: 'numeric' as const }),
    }).format(date);
    return {
      heading: raw.charAt(0).toLocaleUpperCase(locale) + raw.slice(1),
      time: new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date),
    };
  }, [shown, locale]);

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
      });
      setBusy(null);
      onClose();
    } catch {
      setBusy(null);
      setError(t('detail.saveError'));
    }
  };

  const shareOne = async () => {
    if (!shown) return;
    try {
      const rangeLabel = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', year: 'numeric' }).format(
        new Date(shown.createdAt),
      );
      const message = formatCheckInsForShare([shown], {
        rangeLabel, lang, t, labelFor, locale, includeDayHeadings: true,
      });
      await Share.share({ message });
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') return;
      Alert.alert(t('history.shareError'), t('history.tryAgain'));
    }
  };

  const confirmDelete = () => {
    if (!shown || busy) return;
    const id = shown.id;
    Alert.alert(t('history.deleteTitle'), t('history.deleteBody'), [
      { text: t('history.cancel'), style: 'cancel' },
      {
        text: t('history.delete'),
        style: 'destructive',
        onPress: async () => {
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
      },
    ]);
  };

  const fieldDefs: { key: keyof Fields; label: string; placeholder: string; multiline?: boolean }[] = [
    { key: 'who', label: t('context.who'), placeholder: t('context.whoPlaceholder') },
    { key: 'what', label: t('context.what'), placeholder: t('context.whatPlaceholder'), multiline: true },
    { key: 'where', label: t('context.where'), placeholder: t('context.wherePlaceholder') },
  ];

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
            <Text style={[type.footnote, styles.tabular, { color: p.inkSoft, marginTop: space.xs }]}>{time}</Text>

            <View style={[styles.feelings, { backgroundColor: p.surface }]}>
              {shown.entries.map((e, i) => (
                <View key={`${e.symptomId}-${i}`} style={styles.entry}>
                  <View style={styles.nuanceLine}>
                    <View
                      style={[styles.swatch, { backgroundColor: coreColor(e.coreId, p.scheme) ?? p.inkFaint }]}
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                    />
                    <Text style={[type.headline, styles.shrink, { color: p.ink }]}>{labelFor(e.nuanceId, lang)}</Text>
                  </View>
                  <Text style={[type.callout, styles.indent, { color: p.inkSoft }]}>
                    {labelFor(e.coreId, lang)} · {labelFor(e.symptomId, lang)}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.fields}>
              {fieldDefs.map((f) => (
                <View key={f.key}>
                  <Text
                    nativeID={`detail-${f.key}`}
                    style={[type.footnote, ui.strong, { color: p.inkSoft, marginBottom: space.xs }]}
                  >
                    {f.label}
                  </Text>
                  <TextInput
                    ref={f.key === 'what' ? whatInput : undefined}
                    editable={!busy}
                    accessibilityLabel={f.label}
                    accessibilityLabelledBy={`detail-${f.key}`}
                    value={fields[f.key]}
                    onChangeText={(v) => setFields((c) => ({ ...c, [f.key]: v }))}
                    placeholder={f.placeholder}
                    placeholderTextColor={p.inkSoft}
                    multiline={f.multiline}
                    maxLength={f.multiline ? 500 : 120}
                    returnKeyType={f.key === 'who' ? 'next' : f.multiline ? 'default' : 'done'}
                    submitBehavior={f.key === 'who' ? 'submit' : undefined}
                    onSubmitEditing={f.key === 'who' ? () => whatInput.current?.focus() : undefined}
                    selectionColor={p.ink}
                    cursorColor={p.ink}
                    style={[
                      type.body,
                      styles.input,
                      f.multiline && styles.multiline,
                      { color: p.ink, backgroundColor: p.surface, borderColor: p.hair },
                    ]}
                  />
                </View>
              ))}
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
    </Modal>
  );
}

const SWATCH = 10;

const styles = StyleSheet.create({
  disabled: { opacity: 0.4 },
  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.md },
  headerButton: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  feelings: {
    marginTop: space.lg,
    borderRadius: radius.card,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    gap: space.md,
  },
  entry: { gap: 2 },
  nuanceLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: SWATCH, height: SWATCH, borderRadius: SWATCH / 2 },
  shrink: { flexShrink: 1 },
  indent: { marginLeft: SWATCH + space.sm },
  fields: { marginTop: space.xl, gap: space.lg },
  input: {
    minHeight: HIT,
    borderRadius: radius.cell,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  deleteButton: {
    minHeight: HIT,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    marginTop: space.md,
  },
  shareButton: { marginTop: space.xxl, alignSelf: 'stretch' },
});
