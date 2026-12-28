import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { HIT, radius, space, type, ui, usePalette } from '../../theme';
import { useReduceMotion } from '../ui/useReduceMotion';
import { PillButton } from '../ui/PillButton';

export type CheckInContext = { who: string; what: string; where: string };

type Props = {
  visible: boolean;
  /** What is about to be saved: one line per feeling, with its swatch color. */
  summary: { text: string; color: string }[];
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (ctx: CheckInContext) => void;
};

/** Optional who / what / where step, shown as a sheet after "Log this". */
export function ContextSheet({ visible, summary, saving, error, onCancel, onSave }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const whatInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [ctx, setCtx] = useState<CheckInContext>({ who: '', what: '', where: '' });

  useEffect(() => {
    if (visible) setCtx({ who: '', what: '', where: '' });
  }, [visible]);

  const fields: { key: keyof CheckInContext; label: string; placeholder: string; multiline?: boolean }[] = [
    { key: 'who', label: t('context.who'), placeholder: t('context.whoPlaceholder') },
    { key: 'what', label: t('context.what'), placeholder: t('context.whatPlaceholder'), multiline: true },
    { key: 'where', label: t('context.where'), placeholder: t('context.wherePlaceholder') },
  ];

  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, backgroundColor: p.bg }}
      >
        <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? insets.top + space.sm : space.sm }]}>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            accessibilityState={{ disabled: saving }}
            onPress={onCancel}
            style={[styles.headerButton, saving && styles.disabled]}
            hitSlop={4}
          >
            <Text style={[type.body, { color: p.inkSoft }]}>{t('context.cancel')}</Text>
          </Pressable>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
        >
          <Text accessibilityRole="header" style={[type.title, { color: p.ink }]}>
            {t('context.title')}
          </Text>
          <Text style={[type.callout, { color: p.inkSoft, marginTop: space.xs }]}>{t('context.subtitle')}</Text>

          <View style={[styles.summary, { backgroundColor: p.surface }]}>
            {summary.map((line, i) => (
              <View key={i} style={styles.summaryRow}>
                <View style={[styles.dot, { backgroundColor: line.color }]} />
                <Text style={[type.callout, ui.medium, { color: p.ink, flexShrink: 1 }]}>{line.text}</Text>
              </View>
            ))}
          </View>

          <View style={{ marginTop: space.xl, gap: space.lg }}>
            {fields.map((f) => (
              <View key={f.key}>
                <Text nativeID={`ctx-${f.key}`} style={[type.footnote, ui.strong, { color: p.inkSoft, marginBottom: space.xs }]}>
                  {f.label}
                </Text>
                <TextInput
                  ref={f.key === 'what' ? whatInput : undefined}
                  editable={!saving}
                  accessibilityLabel={f.label}
                  accessibilityLabelledBy={`ctx-${f.key}`}
                  value={ctx[f.key]}
                  onChangeText={(v) => setCtx((c) => ({ ...c, [f.key]: v }))}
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
            label={t('context.save')}
            onPress={() => onSave(ctx)}
            disabled={saving}
            style={{ marginTop: space.xl, alignSelf: 'stretch' }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.4 },
  header: { flexDirection: 'row', paddingHorizontal: space.md },
  summary: { marginTop: space.lg, borderRadius: radius.cell, paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.xs },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 28 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  headerButton: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  input: {
    minHeight: HIT,
    borderRadius: radius.cell,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
});
