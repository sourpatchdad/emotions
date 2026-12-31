import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLang } from '../../i18n/useLang';
import { HIT_CLOSE, figures, type, ui, usePalette } from '../../theme';
import { ChevronLeft, ChevronRight } from '../../ui/Icons';
import { Sheet } from '../../ui/Sheet';
import { EASE, FADE } from '../../ui/ease';
import { Swap } from '../../ui/Swap';
import { Tap } from '../../ui/Tap';
import { ZOOMED, useFrame } from '../../ui/layout';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { BETWEEN, Bubble, Bubbles, type Item } from './Bubbles';
import { pagesOf, pageWith } from './pages';

type Props = { items: readonly Item[]; picked: string | null; onPick: (id: string) => void };

const ARROW = 28;
const OUT = 140;

/**
 * The feelings of a month on one line over it, so nothing under them moves however many there are. The arrows, or a finger, go
 * to the next ones, and "All" opens every one on a page of its own. Those that fit on the line have neither.
 */
export function FeelingsRow({ items, picked, onPick }: Props) {
  const [whole, setWhole] = useState(false);
  const { fontScale } = useWindowDimensions();
  const { t, lang } = useLang();
  const id = items.map((i) => i.id).join();
  return (
    <>
      <Swap id={id}>
        {/* Measured again when the letters change. */}
        <Line key={`${lang}|${fontScale}`} items={items} picked={picked} onPick={onPick} onAll={() => setWhole(true)} />
      </Swap>
      <Sheet visible={whole} onClose={() => setWhole(false)} title={t('patterns.allFeelings', { n: items.length })}>
        <Bubbles
          items={items}
          picked={picked}
          onPick={(to) => {
            setWhole(false);
            onPick(to);
          }}
        />
      </Sheet>
    </>
  );
}

function Line({ items, picked, onPick, onAll }: Props & { onAll: () => void }) {
  const p = usePalette();
  const { t } = useLang();
  const { fontScale } = useWindowDimensions();
  const still = useReduceMotion();
  const zoomed = useFrame().width < ZOOMED;
  const [room, setRoom] = useState(0);
  const [view, setView] = useState(0);
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>({});
  const [at, setAt] = useState(0);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [shown] = useState(() => new Animated.Value(1));
  const going = useRef<Animated.CompositeAnimation | null>(null);
  useEffect(() => () => going.current?.stop(), []);

  // A guess, until each has been measured where it stands.
  const sizes = items.map(({ id, label }) => widths[id] ?? label.length * 8 * fontScale + 34);
  const fits = room === 0 || sizes.reduce((sum, w) => sum + w + BETWEEN, -BETWEEN) <= room;
  // In large text the way to all of them goes under the line, which needs the room.
  const under = fontScale > 1.15 || (room > 0 && room < 300);
  const pages = pagesOf(sizes, fits ? Infinity : view, BETWEEN);
  const last = pages.length - 1;
  const cut = pages.map((page) => page.length).join();
  const home = pageWith(pages, items.findIndex((i) => i.id === picked));

  /** To another page as the month goes to another: what is there fades out before the next comes. */
  const go = (page: number) => {
    setAt(page);
    going.current?.stop();
    const jump = () => list.current?.scrollTo({ x: page * view, animated: false });
    if (still) return jump();
    const fade = (toValue: number, duration: number) => Animated.timing(shown, { toValue, duration, easing: EASE, useNativeDriver: Platform.OS !== 'web' });
    going.current = fade(0, OUT);
    going.current.start(({ finished }) => {
      if (!finished) return;
      jump();
      going.current = fade(1, FADE);
      going.current.start();
    });
  };
  // The one in use is on show, also when the pages turn out differently.
  useEffect(() => {
    if (view > 0) list.current?.scrollTo({ x: home * view, animated: false });
  }, [home, view, cut]);

  const bubble = (i: number) => {
    const item = items[i];
    return (
      <View
        key={item.id}
        style={styles.one}
        onLayout={({ nativeEvent: { layout } }) => {
          // A browser says 0 about one that has just gone.
          if (layout.width > 0 && Math.abs((widths[item.id] ?? 0) - layout.width) > 0.5) setWidths((was) => ({ ...was, [item.id]: layout.width }));
        }}
      >
        <Bubble item={item} on={picked === item.id} onPick={onPick} />
      </View>
    );
  };
  const arrow = (by: 1 | -1) => {
    const to = at + by;
    const off = to < 0 || to > last;
    const Icon = by < 0 ? ChevronLeft : ChevronRight;
    return (
      <Tap
        accessibilityRole="button"
        accessibilityLabel={t(by < 0 ? 'patterns.feelingsBefore' : 'patterns.feelingsAfter')}
        accessibilityState={{ disabled: off }}
        disabled={off}
        hitSlop={{ left: 8, right: 8, top: 2, bottom: 2 }}
        onPress={() => go(to)}
        style={({ pressed }) => [styles.arrow, pressed && styles.pressed, off && styles.off]}
      >
        <Icon size={16} color={p.ink} />
      </Tap>
    );
  };

  return (
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.width || room)}>
      {fits ? (
        <View style={styles.page}>{items.map((_, i) => bubble(i))}</View>
      ) : zoomed ? (
        // Zoomed in, nothing is to be pushed sideways to be read.
        <View style={styles.below}>
          <More n={items.length} onPress={onAll} />
        </View>
      ) : (
        <>
          <View style={styles.line}>
            {arrow(-1)}
            <Animated.View style={[styles.view, { opacity: shown }]} onLayout={(e) => setView(e.nativeEvent.layout.width || view)}>
              <ScrollView
                ref={list}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={32}
                // Only when another page has come: a drag draws nothing again.
                onScroll={({ nativeEvent: { contentOffset } }) => {
                  if (view > 0) setAt(Math.max(0, Math.min(last, Math.round(contentOffset.x / view))));
                }}
              >
                {pages.map((page) => (
                  <View key={items[page[0]].id} style={[styles.page, { width: view }]}>
                    {page.map(bubble)}
                  </View>
                ))}
              </ScrollView>
            </Animated.View>
            {arrow(1)}
            {under ? null : <More n={items.length} onPress={onAll} />}
          </View>
          {under ? (
            <View style={styles.below}>
              <More n={items.length} onPress={onAll} />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

/** Opens every feeling. */
function More({ n, onPress }: { n: number; onPress: () => void }) {
  const p = usePalette();
  const { t } = useLang();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={t('patterns.allFeelings', { n })}
      hitSlop={{ top: 2, bottom: 2 }}
      onPress={onPress}
      style={({ pressed }) => [styles.more, pressed && styles.pressed]}
    >
      <View style={[styles.pill, { borderColor: p.hair }]}>
        <Text style={[type.footnote, ui.medium, figures, { color: p.ink }]}>{t('patterns.all', { n })}</Text>
        <ChevronRight size={12} color={p.ink} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center' },
  view: { flex: 1, minWidth: 0 },
  page: { flexDirection: 'row', justifyContent: 'center', columnGap: BETWEEN },
  one: { flexShrink: 0, maxWidth: '100%' },
  arrow: { width: ARROW, minHeight: HIT_CLOSE, alignItems: 'center', justifyContent: 'center' },
  more: { minHeight: HIT_CLOSE, minWidth: HIT_CLOSE, justifyContent: 'center' },
  pill: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 2, borderWidth: 1, borderRadius: 19 },
  below: { flexDirection: 'row', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  off: { opacity: 0.25 },
});
