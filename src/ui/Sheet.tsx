import React, { useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { HIT, radius, space, type, usePalette } from '../theme';
import { FeelingWash, washTop } from './FeelingWash';
import { Tap } from './Tap';
import { TopStrip } from './TopStrip';
import { COLUMN, ZOOMED, useFrame } from './layout';
import { useBrowserBack } from './useBrowserBack';
import { EASE, Unfold, useFade } from './Unfold';
import { useReduceMotion } from './useReduceMotion';

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** What a screen reader calls the page, when its heading is part of what is inside. */
  label?: string;
  /** The button that leaves. "Close" unless leaving throws something away. */
  closeLabel?: string;
  /** Beside the close button, at the other end. */
  actions?: React.ReactNode;
  /** Stays in reach under what scrolls, above the keyboard. */
  footer?: React.ReactNode;
  /** Drawn behind the end of what scrolls, down to the bottom edge, with `under` left free for it. */
  foot?: { drawing: React.ReactNode; under: number };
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
/** In a browser a page fades in over this short way up. Crossing the whole screen reads as a jolt. */
const RISE = 24;
/** The paper covers what was there, and only then do the words come, so two pages are never read at once. */
const COVER = 130;
const WORDS = 360;
const LEAVE = 110;
const UNCOVER = 220;

/**
 * A page over the page. A phone slides it up over the screen; a wide window sets it in the middle.
 * What is inside mounts when it opens, so it always starts fresh.
 */
export function Sheet({ visible, onClose, onGone, label, ...rest }: Props) {
  const reduceMotion = useReduceMotion();
  const { wide } = useFrame();
  const card = wide && Platform.OS === 'web';
  const leave = () => {
    if (!rest.busy) onClose();
  };
  useBrowserBack(visible, 'page', leave);
  const web = Platform.OS === 'web';
  // Gone only once it has faded away.
  const [there, setThere] = useState(visible);
  if (visible && !there) setThere(true);
  // What it held stays while it does.
  const last = useRef(rest);
  useEffect(() => {
    if (visible) last.current = rest;
  });
  // In a browser the page is a dialog, and a dialog has a name. One that another page covers stays a dialog.
  const named = web ? ({ 'aria-label': label ?? rest.title, accessibilityRole: 'dialog' } as object) : null;
  return (
    <Modal
      {...named}
      visible={web ? there : visible}
      animationType={web || reduceMotion ? 'none' : 'slide'}
      presentationStyle={card ? undefined : 'pageSheet'}
      // In a browser anything else is a white page behind this one, which shows for a moment as it closes.
      transparent={card || web}
      onRequestClose={leave}
      onDismiss={onGone}
    >
      {web ? (
        <Rise open={visible} still={reduceMotion} onGone={() => setThere(false)}>
          {(words) => <Page card={card} words={words} onClose={leave} {...(visible ? rest : last.current)} />}
        </Rise>
      ) : visible ? (
        <Page card={card} onClose={leave} {...rest} />
      ) : null}
    </Modal>
  );
}

function Rise({ open, still, onGone, children }: { open: boolean; still: boolean; onGone: () => void; children: (words: Animated.Value) => React.ReactNode }) {
  const [paper] = useState(() => new Animated.Value(still ? 1 : 0));
  const [words] = useState(() => new Animated.Value(still ? 1 : 0));
  const gone = useRef(onGone);
  gone.current = onGone;
  useEffect(() => {
    const to = (value: Animated.Value, toValue: number, duration: number) => Animated.timing(value, { toValue, duration: still ? 0 : duration, easing: EASE, useNativeDriver: true });
    const pause = still ? 0 : 90;
    const move = open
      ? Animated.parallel([to(paper, 1, COVER), Animated.sequence([Animated.delay(pause), to(words, 1, WORDS)])])
      : Animated.parallel([to(words, 0, LEAVE), Animated.sequence([Animated.delay(pause), to(paper, 0, UNCOVER)])]);
    move.start(({ finished }) => {
      if (finished && !open) gone.current();
    });
    return () => move.stop();
  }, [open, still, paper, words]);
  return <Animated.View style={[styles.full, { opacity: paper, pointerEvents: open ? 'auto' : 'none' }]}>{children(words)}</Animated.View>;
}

function Page({ title, closeLabel, actions, foot, footer, colors = [], part, busy, children, card, words, onClose }: Omit<Props, 'visible' | 'onGone'> & { card: boolean; words?: Animated.Value }) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const zoomed = useFrame().width < ZOOMED;
  const edge = zoomed ? styles.closer : null;
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => scroller.current?.scrollTo({ y: 0, animated: false }), [part]);
  // Reading and changing are two sides of one page, and one fades into the other.
  const turned = useFade(part ?? '');
  // An iOS page sheet starts below the status bar. Android and the web fill the screen.
  const top = card || Platform.OS === 'ios' ? space.sm : insets.top + space.sm;
  const page = (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[card ? styles.card : styles.full, { backgroundColor: p.bg }]}
    >
      <Animated.View style={[card ? styles.inCard : styles.full, words && { opacity: words, transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [RISE, 0] }) }] }]}>
      {colors.length > 0 ? (
        <Animated.View pointerEvents="none" style={[styles.wash, { opacity: turned }]}>
          <FeelingWash colors={colors} palette={p} />
        </Animated.View>
      ) : null}
      <View style={[styles.header, zoomed && styles.wraps, { paddingTop: top }]}>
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
      <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, edge, foot && styles.fills, { paddingBottom: (foot?.under ?? space.xl) + (footer ? 0 : insets.bottom) }]}>
        {foot?.drawing}
        {title ? (
          <Text accessibilityRole="header" style={[type.title, zoomed && type.day, styles.title, { color: p.ink }]}>
            {title}
          </Text>
        ) : null}
        <Animated.View style={{ opacity: turned }}>{children}</Animated.View>
      </ScrollView>
      <Unfold open={!!footer}>
        <View style={[styles.footer, edge, { borderTopColor: p.hair, paddingBottom: (card ? 0 : insets.bottom) + space.md }]}>
          <View style={styles.footerColumn}>{footer}</View>
        </View>
      </Unfold>
      </Animated.View>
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
  inCard: { flexShrink: 1 },
  wash: { position: 'absolute', top: 0, left: 0, right: 0, height: WASH },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md },
  close: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  actions: { flexDirection: 'row', alignItems: 'center' },
  content: { paddingHorizontal: space.xl, paddingTop: space.xs, maxWidth: COLUMN, width: '100%', alignSelf: 'center' },
  fills: { flexGrow: 1 },
  title: { marginBottom: space.md },
  // Zoomed in, what does not fit beside Close goes under it.
  wraps: { flexWrap: 'wrap' },
  closer: { paddingHorizontal: space.md },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, paddingHorizontal: space.xl },
  footerColumn: { width: '100%', maxWidth: COLUMN - space.xl * 2, alignSelf: 'center', gap: space.sm },
});
