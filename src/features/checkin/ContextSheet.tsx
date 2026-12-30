import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { HIT, space, type, usePalette } from '../../theme';
import { TopStrip } from '../../ui/TopStrip';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { PillButton } from '../../ui/PillButton';
import { ContextFields, type ContextText } from './ContextFields';
import { FeelingWash, washTop } from '../../ui/FeelingWash';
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

/** One, two or three names side by side. */
const NAME_SIZE = [type.page, type.title, type.headline];
/** Scrolled this far, little of the color is left at the top. */
const PAST = 140;
const BLANK: ContextText = { who: '', what: '', where: '' };

/** A page for the feeling: when, what happened, who and where, all optional, after the wheel. */
export function ContextSheet({ visible, summary, when: chosen, recent, saving, error, onCancel, onSave }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [text, setText] = useState(BLANK);
  const [when, setWhen] = useState<When | null>(null);
  const colors = summary.map((line) => line.color);
  const top = Platform.OS === 'ios' ? space.sm : insets.top + space.sm;
  // The color ends just below the day and the time, however many feelings stand above them.
  const [headHeight, setHeadHeight] = useState(100);
  const washHeight = top + HIT + headHeight + 120;
  // It scrolls away with the page and stays put when the page is pulled down.
  const scrollY = useRef(new Animated.Value(0)).current;
  const scrolled = useRef(
    scrollY.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp' }),
  ).current;
  /** The page is scrolled past its color, so the clock's strip goes back to paper. */
  const [past, setPast] = useState(false);
  const onScroll = useRef(
    Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
      useNativeDriver: true,
      listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => setPast(e.nativeEvent.contentOffset.y > PAST),
    }),
  ).current;

  useEffect(() => {
    if (!visible) return;
    setText(BLANK);
    setWhen(chosen);
    scrollY.setValue(0);
    setPast(false);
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
        {summary.length > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.wash, { height: washHeight, transform: [{ translateY: Animated.multiply(scrolled, -1) }] }]}
          >
            <FeelingWash colors={colors} palette={p} />
          </Animated.View>
        ) : null}
        {/* An iOS page sheet starts below the status bar. Android and the web fill the screen. */}
        <View style={[styles.header, { paddingTop: top }]}>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            accessibilityState={{ disabled: saving }}
            onPress={onCancel}
            style={[styles.headerButton, saving && styles.disabled]}
            hitSlop={4}
          >
            <Text style={[type.body, { color: p.ink }]}>{t('context.cancel')}</Text>
          </Pressable>
        </View>
        <Animated.ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          scrollEventThrottle={16}
          onScroll={onScroll}
        >
          {/* Each feeling stands in its own color, in the order they were picked. */}
          <View onLayout={(e) => setHeadHeight(e.nativeEvent.layout.height)} style={styles.head}>
            {summary.map((line, i) => (
              <View key={i} style={styles.feeling}>
                <Text
                  accessibilityRole="header"
                  style={[NAME_SIZE[Math.min(summary.length, 3) - 1], styles.name, { color: p.ink }]}
                >
                  {line.name}
                </Text>
                {line.detail ? <Text style={[type.callout, styles.name, { color: p.ink }]}>{line.detail}</Text> : null}
              </View>
            ))}
          </View>

          <WhenField value={when} onChange={setWhen} disabled={saving} centered />

          <View style={styles.form}>
            <ContextFields
              value={text}
              onChange={(key, next) => setText((c) => ({ ...c, [key]: next }))}
              editable={!saving}
              recent={recent}
            />
          </View>
          <Text style={[type.footnote, styles.privacy, { color: p.inkSoft }]}>{t('context.subtitle')}</Text>
        </Animated.ScrollView>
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
      <TopStrip color={past ? p.bg : washTop(colors, p)} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.4 },
  header: { flexDirection: 'row', paddingHorizontal: space.md },
  wash: { position: 'absolute', top: 0, left: 0, right: 0 },
  head: { flexDirection: 'row', gap: space.sm, paddingBottom: space.lg },
  feeling: { flex: 1, alignItems: 'center' },
  name: { textAlign: 'center' },
  headerButton: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl, maxWidth: 560, width: '100%', alignSelf: 'center' },
  form: { marginTop: space.lg },
  privacy: { marginTop: space.xl },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, paddingHorizontal: space.xl },
  footerColumn: { width: '100%', maxWidth: 560 - space.xl * 2, alignSelf: 'center', gap: space.sm },
});
