import React, { useLayoutEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLang } from '../../i18n/useLang';
import { HIT_CLOSE, space, type, ui, usePalette } from '../../theme';
import { ChevronLeft, ChevronRight } from '../../ui/Icons';
import { Swap } from '../../ui/Swap';
import { Tap } from '../../ui/Tap';
import { ZOOMED, useFrame } from '../../ui/layout';
import { BETWEEN, Bubble, Bubbles, type Item } from './Bubbles';
import { pagesOf, pageWith } from './pages';

type Picks = { items: readonly Item[]; picked: string | null; onPick: (id: string) => void };
type Props = Picks & {
  /** The calendar, over the line. */
  children: React.ReactNode;
};

const ARROW = 30;
/** The way to all of them, until it has been measured. */
const ALL = 42;
/** Feelings to a page. */
const THREE = 3;

/**
 * The feelings of a month on one line under its calendar, three at a time, however many there are. The arrows, or a finger, go to the
 * next ones. "All" fades the calendar into every one of them, in the same place and just as tall, so nothing under it moves.
 */
export function FeelingsRow({ items, picked, onPick, children }: Props) {
  const { t, lang } = useLang();
  const { fontScale } = useWindowDimensions();
  const zoomed = useFrame().width < ZOOMED;
  const [room, setRoom] = useState(0);
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>({});
  const tall = useRef(0);
  const id = items.map((i) => i.id).join();
  /** Whose feelings are all on show, and how tall the calendar was. Another month has its calendar again. */
  const [all, setAll] = useState<{ id: string; height: number } | null>(null);
  const whole = all?.id === id;

  // Measured again when the letters change. A guess, until each has been drawn.
  const keyOf = (item: string) => `${item}|${lang}|${fontScale}`;
  const sizes = items.map((item) => widths[keyOf(item.id)] ?? item.label.length * 8 * fontScale + 34);
  const fits = room === 0 || sizes.reduce((sum, w) => sum + w + BETWEEN, -BETWEEN) <= room;
  const open = () => setAll({ id, height: tall.current });
  const bubble = (i: number) => {
    const item = items[i];
    return (
      <View
        key={item.id}
        style={styles.one}
        onLayout={({ nativeEvent: { layout } }) => {
          // Only ever wider. Between the arrows a long one is held in, and with that width it would seem to fit without them, for ever in turn.
          if (layout.width > (widths[keyOf(item.id)] ?? 0) + 0.5) setWidths((was) => ({ ...was, [keyOf(item.id)]: layout.width }));
        }}
      >
        <Bubble item={item} on={picked === item.id} onPick={onPick} />
      </View>
    );
  };

  return (
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.width - 2 * space.sm || room)}>
      <Swap id={whole ? 'all' : 'month'}>
        {whole ? (
          <View style={{ height: all.height }}>
            <ScrollView nestedScrollEnabled style={styles.list} contentContainerStyle={styles.all}>
              <Bubbles
                close
                items={items}
                picked={picked}
                onPick={(to) => {
                  setAll(null);
                  onPick(to);
                }}
              />
            </ScrollView>
            {/* Where "All" was, so the same place leads there and back. */}
            <View style={styles.back}>
              <More back label={t('patterns.calendar')} onPress={() => setAll(null)} />
            </View>
          </View>
        ) : (
          <View onLayout={(e) => void (tall.current = e.nativeEvent.layout.height || tall.current)}>
            {children}
            {items.length === 0 ? null : (
              <Swap id={id} style={styles.under}>
                {fits ? (
                  // Out of sight until its room is known.
                  <View style={[styles.page, room === 0 && styles.unseen]}>{items.map((_, i) => bubble(i))}</View>
                ) : zoomed ? (
                  // Zoomed in, nothing is to be pushed sideways to be read.
                  <View style={styles.page}>
                    <More label={t('patterns.allFeelings', { n: items.length })} onPress={open} />
                  </View>
                ) : (
                  <Line items={items} sizes={sizes} room={room} picked={picked} bubble={bubble} onAll={open} />
                )}
              </Swap>
            )}
          </View>
        )}
      </Swap>
    </View>
  );
}

type LineProps = { items: readonly Item[]; sizes: readonly number[]; room: number; picked: string | null; bubble: (i: number) => React.ReactNode; onAll: () => void };

function Line({ items, sizes, room, picked, bubble, onAll }: LineProps) {
  const p = usePalette();
  const { t } = useLang();
  /** Between the arrows. */
  const [view, setView] = useState(room - 2 * ARROW - ALL);
  const pages = pagesOf(sizes, view, BETWEEN, THREE);
  const last = pages.length - 1;
  const cut = pages.map((page) => page.join('.')).join();
  const home = picked ? pageWith(pages, items.findIndex((i) => i.id === picked)) : null;
  /** Every turn to another page is another strip, so one melts into the next where it stands. `at` is the page on show. */
  const [turn, setTurn] = useState({ n: 0, page: home ?? 0, at: home ?? 0 });
  const { at } = turn;
  const turnTo = (page: number) => setTurn({ n: turn.n + 1, page, at: page });

  // The one in use is on show, also when the pages turn out differently.
  const laid = `${view}|${cut}`;
  const [seen, setSeen] = useState({ laid, home });
  if (seen.laid !== laid || seen.home !== home) {
    setSeen({ laid, home });
    if (seen.laid !== laid) setTurn({ ...turn, at: home ?? 0 });
    else if (home !== null && home !== at) turnTo(home);
  }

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
        hitSlop={{ left: by < 0 ? 8 : 7, right: 7, top: 2, bottom: 2 }}
        onPress={() => turnTo(to)}
        style={({ pressed }) => [styles.arrow, pressed && styles.pressed, off && styles.off]}
      >
        <Icon size={16} color={p.ink} />
      </Tap>
    );
  };

  return (
    <View style={styles.line}>
      {arrow(-1)}
      <View style={styles.view} onLayout={(e) => setView(e.nativeEvent.layout.width || view)}>
        <Swap id={String(turn.n)}>
          <Strip
            start={turn.page}
            home={home ?? 0}
            cut={cut}
            view={view}
            // A strip on its way out has no say in where the row stands.
            onAt={(page) => setTurn((now) => {
              const to = Math.max(0, Math.min(last, page));
              return now.n === turn.n && now.at !== to ? { ...now, at: to } : now;
            })}
          >
            {pages.map((page) => (
              <View key={items[page[0]].id} style={[styles.page, { width: view }]}>
                {page.map(bubble)}
              </View>
            ))}
          </Strip>
        </Swap>
      </View>
      {arrow(1)}
      <More label={t('patterns.all')} says={t('patterns.allFeelings', { n: items.length })} onPress={onAll} />
    </View>
  );
}

type StripProps = { start: number; home: number; cut: string; view: number; onAt: (page: number) => void; children: React.ReactNode };

/** The pages side by side, for a finger. It stands on its first page before anyone sees it. */
function Strip({ start, home, cut, view, onAt, children }: StripProps) {
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [first] = useState({ x: start * view, y: 0 });
  const laid = useRef('');
  useLayoutEffect(() => {
    if (view <= 0) return;
    const now = `${view}|${cut}`;
    if (laid.current === now) return;
    list.current?.scrollTo({ x: (laid.current ? home : start) * view, animated: false });
    laid.current = now;
  }, [view, cut, home, start]);
  return (
    <ScrollView
      ref={list}
      horizontal
      pagingEnabled
      contentOffset={first}
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={32}
      // Only when another page has come: a drag draws nothing again.
      onScroll={({ nativeEvent: { contentOffset } }) => {
        if (view > 0) onAt(Math.round(contentOffset.x / view));
      }}
    >
      {children}
    </ScrollView>
  );
}

type MoreProps = { label: string; /** For a screen reader, when it says more. */ says?: string; back?: boolean; onPress: () => void };

/** Opens every feeling in place of the calendar, or brings the calendar back. */
function More({ label, says, back, onPress }: MoreProps) {
  const p = usePalette();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={says ?? label}
      hitSlop={{ right: 8, top: 2, bottom: 2 }}
      onPress={onPress}
      style={({ pressed }) => [styles.more, pressed && styles.pressed]}
    >
      <View style={[styles.pill, { borderColor: p.hair }]}>
        {back ? <ChevronLeft size={12} color={p.ink} /> : null}
        <Text style={[type.footnote, ui.medium, { color: p.ink }]}>{label}</Text>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center' },
  view: { flex: 1, minWidth: 0, pointerEvents: 'box-none' },
  page: { flexDirection: 'row', justifyContent: 'center', columnGap: BETWEEN },
  one: { flexShrink: 0, maxWidth: '100%' },
  arrow: { width: ARROW, minHeight: HIT_CLOSE, alignItems: 'center', justifyContent: 'center' },
  more: { minHeight: HIT_CLOSE, justifyContent: 'center' },
  pill: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 2, borderWidth: 1, borderRadius: 19 },
  // Its height stays in a month with nothing in it.
  under: { marginTop: space.sm, minHeight: HIT_CLOSE, paddingHorizontal: space.sm, paddingBottom: 6 },
  list: { flex: 1 },
  back: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: space.sm, paddingBottom: 6 },
  all: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.lg },
  pressed: { opacity: 0.6 },
  off: { opacity: 0.25 },
  unseen: { opacity: 0 },
});
