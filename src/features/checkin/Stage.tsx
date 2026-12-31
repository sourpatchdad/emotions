import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { usePalette } from '../../theme';
import { searchOn, startSearch, type Fit, type Land, type Search } from './fit';

type Props = {
  /** Names everything that can change how tall the words are. A new one is measured again. */
  shown: string;
  /** Every way to set the page, the roomiest first. `reading` is true while the wheel spells out a word. */
  ways: (reading: boolean) => readonly Fit[];
  /** From the top edge of the words to the rim of the wheel. */
  above: number;
  /** The paper the land takes over the rim. */
  landSpace: (land: Land) => number;
  /** The whole page, under the status bar. */
  height: number;
  insets: { top: number; left: number; right: number };
  /** The words stand beside the wheel, not over it. */
  beside: boolean;
  words: (fit: Fit, reading: { on: boolean; measuring: boolean; onChange: (reading: boolean) => void }) => React.ReactNode;
  behind: (land: Land) => React.ReactNode;
  front: (land: Land) => React.ReactNode;
  /** The wheel. It is not drawn again while the words find their place. */
  children: React.ReactNode;
};

/** The first way that fits what is shown, found by measuring. `sure` once it is. */
type Found = Search & { shown: string; sure: boolean; land: Land; over: boolean };

const web = Platform.OS === 'web';

/**
 * Sets the words over the wheel without anything to scroll. The words are laid out at their own height,
 * measured before they are painted, and given less to say until they fit. Only when nothing more can go,
 * with text much larger than usual, does the page itself scroll, all of it together.
 */
export function Stage({ shown, ways, above, landSpace, height, insets, beside, words, behind, front, children }: Props) {
  const p = usePalette();
  const [reading, setReading] = useState(false);
  const all = ways(reading);
  const key = `${shown}|${reading}|${above}|${height}`;
  const [found, setFound] = useState<Found>({ ...startSearch(all.length), shown: '', sure: false, land: all[0].land, over: false });
  const now: Found = found.shown === key ? found : { ...found, ...startSearch(all.length), shown: key, sure: false };
  const fit = all[Math.min(now.step, all.length - 1)];
  // The land stays as it was until the words have found their place, so it is drawn once and not at every try.
  const land = now.sure ? fit.land : now.land;

  const box = useRef<React.ComponentRef<typeof View>>(null);
  const check = (tall: number) => {
    const room = above - landSpace(fit.land);
    const fits = tall <= room + 0.5;
    // Settled, and it still fits or still does not.
    if (now.sure && now.over !== fits) return;
    // Something changed after it settled. What was known not to fit may fit now, or the other way around.
    const { done, ...next } = searchOn(now.sure ? { step: now.step, short: now.over ? -1 : now.short, enough: all.length } : now, fits, all.length);
    setFound({ ...now, ...next, sure: done, land: done ? all[next.step].land : now.land });
  };
  const checkNow = useRef(check);
  checkNow.current = check;
  const tallNow = () => (box.current as unknown as { getBoundingClientRect?: () => { height: number } } | null)?.getBoundingClientRect?.().height;
  useLayoutEffect(() => {
    if (!now.sure) checkNow.current(tallNow() ?? 0);
  });
  // Once everything fits again nothing can scroll, so nothing may be left scrolled.
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (!now.over) scroller.current?.scrollTo({ y: 0, animated: false });
  }, [now.over]);
  // Something grew without a new name, such as a font that arrived late. The news can be about a way that was
  // only tried, so what stands there now is measured.
  const onLayout = useCallback((e: LayoutChangeEvent) => checkNow.current(tallNow() ?? e.nativeEvent.layout.height), []);

  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <ScrollView
        ref={scroller}
        // A browser has nothing to scroll while everything fits, and there a page can still be pinched larger.
        scrollEnabled={web || now.over}
        bounces={false}
        overScrollMode="never"
        style={styles.fill}
        contentContainerStyle={[styles.page, beside && styles.beside, { minHeight: height, paddingTop: insets.top }, beside && { paddingLeft: insets.left, paddingRight: insets.right }]}
      >
        {behind(land)}
        <View style={[beside ? styles.fill : styles.words, { minHeight: above, paddingBottom: landSpace(land) }]}>
          <View ref={box} onLayout={onLayout} testID="over-the-wheel">
            {words(fit, { on: reading, measuring: !now.sure, onChange: setReading })}
          </View>
        </View>
        {/* When the page scrolls, a drag that starts on the wheel still turns it. */}
        <View style={web && now.over ? turns : null}>{children}</View>
        {front(land)}
      </ScrollView>
    </View>
  );
}

const turns = { touchAction: 'pinch-zoom' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1 },
  beside: { flexDirection: 'row' },
  words: { flexGrow: 1 },
});
