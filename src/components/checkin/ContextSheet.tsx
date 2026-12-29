import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { HIT, radius, space, type, ui, usePalette } from '../../theme';
import { useReduceMotion } from '../ui/useReduceMotion';
import { PillButton } from '../ui/PillButton';
import { ContextFields, type ContextText } from './ContextFields';
import { WhenField } from './WhenField';
import type { RecentContext } from './recentContext';
import type { When } from './when';

/** What the sheet hands back. `when` is null for a check-in made now. */
export type CheckInContext = ContextText & { when: When | null };

type Props = {
  visible: boolean;
  /** What is about to be saved: one line per feeling, with its swatch color. */
  summary: { name: string; detail: string; color: string }[];
  /** When it happened as chosen over the wheel, or null for now. The person can change it here. */
  when: When | null;
  recent: RecentContext;
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (ctx: CheckInContext) => void;
};

const BLANK: ContextText = { who: '', what: '', where: '' };

/** Optional when / who / what / where step, shown as a sheet after the wheel. */
export function ContextSheet({ visible, summary, when: chosen, recent, saving, error, onCancel, onSave }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [text, setText] = useState(BLANK);
  const [when, setWhen] = useState<When | null>(null);

  useEffect(() => {
    if (!visible) return;
    setText(BLANK);
    setWhen(chosen);
    // Read once per opening; afterwards the sheet has its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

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
        {/* An iOS page sheet starts below the status bar. Android and the web fill the screen. */}
        <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? space.sm : insets.top + space.sm }]}>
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
          contentContainerStyle={styles.content}
        >
          <Text accessibilityRole="header" style={[type.title, { color: p.ink }]}>
            {t('context.title')}
          </Text>
          <Text style={[type.callout, { color: p.inkSoft, marginTop: space.xs }]}>{t('context.subtitle')}</Text>

          <View style={styles.when}>
            <WhenField value={when} onChange={setWhen} disabled={saving} />
          </View>

          <View style={[styles.summary, { backgroundColor: p.surface }]}>
            {summary.map((line, i) => (
              <View key={i} style={styles.summaryRow}>
                <View style={[styles.dot, { backgroundColor: line.color }]} />
                <Text style={[type.callout, { color: p.inkSoft, flexShrink: 1 }]}>
                  <Text style={[ui.strong, { color: p.ink }]}>{line.name}</Text>
                  {`  ${line.detail}`}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.form}>
            <ContextFields
              value={text}
              onChange={(key, next) => setText((c) => ({ ...c, [key]: next }))}
              editable={!saving}
              recent={recent}
            />
          </View>
        </ScrollView>
        {/* Everything here is optional, so Save stays in reach without scrolling, above the keyboard. */}
        <View style={[styles.footer, { borderTopColor: p.hair, paddingBottom: insets.bottom + space.md }]}>
          <View style={styles.footerColumn}>
            {error ? (
              <Text accessibilityLiveRegion="polite" style={[type.callout, { color: p.danger }]}>
                {error}
              </Text>
            ) : null}
            <PillButton label={t('context.save')} onPress={() => onSave({ ...text, when })} disabled={saving} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.4 },
  header: { flexDirection: 'row', paddingHorizontal: space.md },
  when: { marginTop: space.md },
  summary: { marginTop: space.md, borderRadius: radius.cell, paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.xs },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 28 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  headerButton: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl, maxWidth: 560, width: '100%', alignSelf: 'center' },
  form: { marginTop: space.lg, gap: space.lg },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, paddingHorizontal: space.xl },
  footerColumn: { width: '100%', maxWidth: 560 - space.xl * 2, alignSelf: 'center', gap: space.sm },
});
