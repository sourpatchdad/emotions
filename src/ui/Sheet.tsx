import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { HIT, radius, space, type, usePalette } from '../theme';
import { FeelingWash, washTop } from './FeelingWash';
import { Tap } from './Tap';
import { TopStrip } from './TopStrip';
import { COLUMN, ZOOMED, useFrame } from './layout';
import { useBrowserBack } from './useBrowserBack';
import { Fade } from './Fade';
import { Unfold } from './Unfold';
import { Melt } from './Melt';
import { MELT, useTurn } from './ease';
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
  /** Stays along the bottom of the page, over what scrolls, with `under` left free for it after the last words. */
  foot?: { drawing: React.ReactNode; under: number };
  /** The colors of the feelings the page is about, which fade into the paper from its top. */
  colors?: readonly string[];
  /** What the page is showing. When it changes, the page starts again from its top. */
  part?: string;
  /** Two columns inside, on a tablet. */
  broad?: boolean;
  /** True while leaving would interrupt something. */
  busy?: boolean;
  /** Once the page has slid away. iOS can open another page only then. */
  onGone?: () => void;
  children: React.ReactNode;
};

/** True inside a page that is sliding away. iOS keeps it, with all it holds, until it is gone. */
export const LeavingContext = React.createContext(false);

/** Inside this a page is not laid over the screen. It stands in its place beside a list. */
export const InPane = React.createContext(false);

const WASH = 260;
const web = Platform.OS === 'web';
const iPhone = Platform.OS === 'ios' && !Platform.isPad;
/**
 * A page over the page. A phone slides it up over the screen; a wide window sets it in the middle.
 * What is inside mounts when it opens, so it always starts fresh.
 */
export function Sheet({ visible, onClose, onGone, label, ...rest }: Props) {
  const p = usePalette();
  const reduceMotion = useReduceMotion();
  const pane = React.useContext(InPane);
  const { wide } = useFrame();
  const card = wide && web;
  const leave = () => {
    // While it slides away its buttons are still there, and it has been left already.
    if (visible && !rest.busy) onClose();
  };
  useBrowserBack(visible, 'page', leave);
  // Gone only once it has faded away.
  const [there, setThere] = useState(visible && !pane);
  if (visible && !pane && !there) setThere(true);
  // In its place beside a list it goes at once, and nothing of it may stay over the screen.
  if (pane && there) setThere(false);
  // What it held stays while it does.
  const last = useRef(rest);
  useEffect(() => {
    if (visible) last.current = rest;
  });
  // In a browser the page is a dialog, and a dialog has a name. One that another page covers stays a dialog.
  const named = web ? ({ 'aria-label': label ?? rest.title, accessibilityRole: 'dialog' } as object) : null;
  if (pane) {
    return visible ? (
      <InPane.Provider value={false}>
        <View role="region" aria-label={label ?? rest.title} style={styles.full}>
          <Page card={false} pane onClose={leave} {...rest} />
        </View>
      </InPane.Provider>
    ) : null;
  }
  return (
    <Modal
      {...named}
      visible={web ? there : visible}
      animationType={web || reduceMotion ? 'none' : 'slide'}
      presentationStyle={card ? undefined : 'pageSheet'}
      // In a browser anything else is a white page behind this one, which shows for a moment as it closes.
      transparent={card || web}
      // On a phone the same white is behind it as it slides away, unless it has a color.
      backdropColor={card || web ? undefined : p.bg}
      onRequestClose={leave}
      onDismiss={onGone}
    >
      {web ? (
        <Rise open={visible} onGone={() => setThere(false)}>
          <LeavingContext.Provider value={!visible}>
            <Page card={card} onClose={leave} {...(visible ? rest : last.current)} />
          </LeavingContext.Provider>
        </Rise>
      ) : (
        // It keeps what it held until iOS has slid it away and takes it out. Otherwise an empty page goes down.
        <LeavingContext.Provider value={!visible}>
          <Page card={card} onClose={leave} {...(visible ? rest : last.current)} />
        </LeavingContext.Provider>
      )}
    </Modal>
  );
}

/** In a browser the whole page melts in over what was there, and out again, as one tab does into another. */
const Rise = ({ open, onGone, children }: { open: boolean; onGone: () => void; children: React.ReactNode }) => (
  <Fade shown={open} arrives soft ms={MELT} onDone={open ? undefined : onGone} style={[styles.full, { pointerEvents: open ? 'auto' : 'none' }]}>
    {children}
  </Fade>
);

function Page({ title, closeLabel, actions, foot, footer, colors = [], part, busy, children, card, pane, broad, onClose }: Omit<Props, 'visible' | 'onGone'> & { card: boolean; pane?: boolean }) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useFrame();
  const zoomed = width < ZOOMED;
  // In large letters what is beside Close goes under it, as it does zoomed in.
  const large = width / Math.max(1, useWindowDimensions().fontScale) < ZOOMED;
  const edge = zoomed ? styles.closer : null;
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const toTop = () => scroller.current?.scrollTo({ y: 0, animated: false });
  // Reading and changing are two sides of one page, and one melts into the other. A browser does both at once, in Melt.
  const turn = useTurn(part ?? '');
  const turned = web ? undefined : turn;
  useEffect(() => {
    if (!web) toTop();
  }, [part]);
  // iOS says where the keyboard is on the screen, and this page begins lower than the screen does. Without the difference the
  // keyboard would cover as much of the footer. The room a footer keeps for the home indicator may go
  // under the keyboard. On an iPad the page stands in the middle, so its height does not tell.
  const screen = useWindowDimensions().height;
  const [tall, setTall] = useState(0);
  const lower = iPhone && !pane && tall > 0 ? Math.max(0, screen - tall - (footer ? insets.bottom : 0)) : 0;
  // An iOS page sheet starts below the status bar. Android and the web fill the screen.
  const top = card || pane || Platform.OS === 'ios' ? space.sm : insets.top + space.sm;
  const page = (
    <KeyboardAvoidingView
      behavior={web ? undefined : 'padding'}
      keyboardVerticalOffset={lower}
      // Two fingers drawn in a Z close the page for VoiceOver.
      onAccessibilityEscape={Platform.OS === 'ios' ? onClose : undefined}
      onLayout={iPhone ? (e) => setTall(e.nativeEvent.layout.height) : undefined}
      style={[card ? styles.card : styles.full, broad && styles.broad, { backgroundColor: p.bg }]}
    >
      <View style={card ? styles.inCard : styles.full}>
      {colors.length > 0 ? (
        <Fade soft ms={MELT} turn={turned} pointerEvents="none" style={styles.wash}>
          <FeelingWash colors={colors} palette={p} />
        </Fade>
      ) : null}
      <View style={[styles.header, large && styles.wraps, { paddingTop: top }]}>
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
      <View style={card ? styles.inCard : styles.full}>
        <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" keyboardDismissMode={iPhone ? 'interactive' : 'none'} style={web && foot ? ({ scrollPaddingBottom: foot.under } as object) : undefined}>
          <Melt id={part ?? ''} onTurn={toTop} inner={[styles.content, broad && styles.broad, edge, { paddingBottom: (foot?.under ?? space.xl) + (footer ? 0 : insets.bottom) }]}>
            {title ? (
              <Text accessibilityRole="header" style={[type.title, zoomed && type.day, styles.title, { color: p.ink }]}>
                {title}
              </Text>
            ) : null}
            <Fade soft ms={MELT} turn={turned}>{children}</Fade>
          </Melt>
        </ScrollView>
        {foot?.drawing}
      </View>
      <Unfold open={!!footer}>
        <View style={[styles.footer, edge, { borderTopColor: p.hair, paddingBottom: (card ? 0 : insets.bottom) + space.md }]}>
          <View style={styles.footerColumn}>{footer}</View>
        </View>
      </Unfold>
      </View>
      {card || pane ? null : <TopStrip color={washTop(colors, p)} />}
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
  broad: { maxWidth: 940 },
  inCard: { flexShrink: 1 },
  wash: { position: 'absolute', top: 0, left: 0, right: 0, height: WASH },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md },
  close: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  actions: { flexDirection: 'row', alignItems: 'center' },
  content: { paddingHorizontal: space.xl, paddingTop: space.xs, maxWidth: COLUMN, width: '100%', alignSelf: 'center' },
  title: { marginBottom: space.md },
  // Zoomed in, what does not fit beside Close goes under it.
  wraps: { flexWrap: 'wrap' },
  closer: { paddingHorizontal: space.md },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, paddingHorizontal: space.xl },
  footerColumn: { width: '100%', maxWidth: COLUMN - space.xl * 2, alignSelf: 'center', gap: space.sm },
});
