import React, { useEffect, useRef } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { HIT, radius, space, type, usePalette } from '../theme';
import { FeelingWash, washTop } from './FeelingWash';
import { Tap } from './Tap';
import { TopStrip } from './TopStrip';
import { COLUMN, useFrame } from './layout';
import { useBrowserBack } from './useBrowserBack';
import { useReduceMotion } from './useReduceMotion';

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** The button that leaves. "Close" unless leaving throws something away. */
  closeLabel?: string;
  /** Beside the close button, at the other end. */
  actions?: React.ReactNode;
  /** Stays in reach under what scrolls, above the keyboard. */
  footer?: React.ReactNode;
  /** The colors of the feelings the page is about, which fade into the paper from its top. */
  colors?: readonly string[];
  /** What the page is showing. When it changes, the page starts again from its top. */
  part?: string;
  /** True while leaving would interrupt something. */
  busy?: boolean;
  /** Once the page has slid away. iOS can open another page only then. */
  onGone?: () => void;
  children: React.ReactNode;
};

const WASH = 260;

/**
 * A page over the page. A phone slides it up over the screen; a wide window sets it in the middle.
 * What is inside mounts when it opens, so it always starts fresh.
 */
export function Sheet({ visible, onClose, onGone, ...rest }: Props) {
  const reduceMotion = useReduceMotion();
  const { wide } = useFrame();
  const card = wide && Platform.OS === 'web';
  const leave = () => {
    if (!rest.busy) onClose();
  };
  useBrowserBack(visible, 'page', leave);
  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : card ? 'fade' : 'slide'}
      presentationStyle={card ? undefined : 'pageSheet'}
      // In a browser anything else is a white page behind this one, which shows for a moment as it closes.
      transparent={card || Platform.OS === 'web'}
      onRequestClose={leave}
      onDismiss={onGone}
    >
      {visible ? <Page card={card} onClose={leave} {...rest} /> : null}
    </Modal>
  );
}

function Page({ title, closeLabel, actions, footer, colors = [], part, busy, children, card, onClose }: Omit<Props, 'visible' | 'onGone'> & { card: boolean }) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => scroller.current?.scrollTo({ y: 0, animated: false }), [part]);
  // An iOS page sheet starts below the status bar. Android and the web fill the screen.
  const top = card || Platform.OS === 'ios' ? space.sm : insets.top + space.sm;
  const page = (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[card ? styles.card : styles.full, { backgroundColor: p.bg }]}
    >
      {colors.length > 0 ? (
        <View pointerEvents="none" style={styles.wash}>
          <FeelingWash colors={colors} palette={p} />
        </View>
      ) : null}
      <View style={[styles.header, { paddingTop: top }]}>
        <Tap
          accessibilityRole="button"
          accessibilityState={{ disabled: !!busy }}
          disabled={busy}
          onPress={onClose}
          style={({ pressed }) => [styles.close, { opacity: busy ? 0.4 : pressed ? 0.6 : 1 }]}
        >
          <Text style={[type.body, { color: p.ink }]}>{closeLabel ?? t('common.close')}</Text>
        </Tap>
        <View style={styles.actions}>{actions}</View>
      </View>
      <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: space.xl + (footer ? 0 : insets.bottom) }]}>
        {title ? (
          <Text accessibilityRole="header" style={[type.title, styles.title, { color: p.ink }]}>
            {title}
          </Text>
        ) : null}
        {children}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { borderTopColor: p.hair, paddingBottom: (card ? 0 : insets.bottom) + space.md }]}>
          <View style={styles.footerColumn}>{footer}</View>
        </View>
      ) : null}
      {card ? null : <TopStrip color={washTop(colors, p)} />}
    </KeyboardAvoidingView>
  );
  if (!card) return page;
  return (
    <View style={styles.stage}>
      <Pressable accessible={false} focusable={false} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }]} />
      {page}
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: { width: '100%', maxWidth: COLUMN, maxHeight: '100%', flexShrink: 1, borderRadius: radius.box, overflow: 'hidden' },
  wash: { position: 'absolute', top: 0, left: 0, right: 0, height: WASH },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md },
  close: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  actions: { flexDirection: 'row', alignItems: 'center' },
  content: { paddingHorizontal: space.xl, paddingTop: space.xs, maxWidth: COLUMN, width: '100%', alignSelf: 'center' },
  title: { marginBottom: space.md },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, paddingHorizontal: space.xl },
  footerColumn: { width: '100%', maxWidth: COLUMN - space.xl * 2, alignSelf: 'center', gap: space.sm },
});
