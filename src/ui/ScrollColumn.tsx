import React, { useCallback, useEffect, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from 'react-native';
import { figures, type, ui, usePalette } from '../theme';

export const ROW = 40;
const SETTLED = 120; // ms without movement before a row counts as chosen

type Props = {
  label: string;
  items: readonly string[];
  index: number;
  onChange: (index: number) => void;
  disabled?: boolean;
  flex?: number;
};

// react-native-web has no snapToInterval, but the browser can snap by itself.
const webSnap = Platform.OS === 'web' ? ({ scrollSnapType: 'y mandatory' } as unknown as ViewStyle) : null;
const webRow = Platform.OS === 'web' ? ({ scrollSnapAlign: 'center' } as unknown as ViewStyle) : null;

/** A short column to scroll through, with the chosen row in the middle of three. */
export function ScrollColumn({ label, items, index, onChange, disabled, flex = 1 }: Props) {
  const p = usePalette();
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The row a tap asked for, until the column rests there. */
  const aim = useRef<number | null>(null);
  /** The row in the middle while a hand moves the column, and when it last clicked. Null while it moves by itself. */
  const passing = useRef<{ row: number; at: number } | null>(null);
  const latest = useRef({ index, onChange, count: items.length });
  latest.current = { index, onChange, count: items.length };

  const rowAt = (y: number) => Math.max(0, Math.min(latest.current.count - 1, Math.round(y / ROW)));

  const settle = useCallback((animated: boolean) => {
    const y = latest.current.index * ROW;
    if (Math.abs(offset.current - y) > 1) scroller.current?.scrollTo({ y, animated });
  }, []);

  // A choice can come back changed, such as a time later than now, so the column follows its value.
  useEffect(() => {
    if (!timer.current) settle(offset.current >= 0);
  });
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
    const row = rowAt(offset.current);
    if (passing.current && passing.current.row !== row) {
      // A click for each row, as the wheel has for each word.
      const now = Date.now();
      const clicks = now - passing.current.at > 35;
      if (clicks && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
      passing.current = { row, at: clicks ? now : passing.current.at };
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      passing.current = null;
      // Still on its way to a tapped row: that row is the choice, not the one it was passing.
      if (aim.current !== null) {
        aim.current = null;
        return settle(true);
      }
      const { index: now, onChange: change } = latest.current;
      const next = rowAt(offset.current);
      if (next !== now) change(next);
      else settle(true);
    }, SETTLED);
  };

  /** To a row at once. In a browser without the glide, so the next quick tap lands on what is seen. */
  function goTo(next: number) {
    if (disabled || next < 0 || next >= items.length) return;
    aim.current = next;
    passing.current = null;
    scroller.current?.scrollTo({ y: next * ROW, animated: Platform.OS !== 'web' });
    if (next !== latest.current.index) onChange(next);
  }

  const step = (e: AccessibilityActionEvent) => goTo(index + (e.nativeEvent.actionName === 'increment' ? 1 : -1));

  // react-native-web has no value text and no keys for an adjustable control.
  const KEYS: Record<string, number> = { ArrowDown: index + 1, ArrowUp: index - 1, PageDown: Math.min(items.length - 1, index + 7), PageUp: Math.max(0, index - 7), Home: 0, End: items.length - 1 };
  const forWeb =
    Platform.OS === 'web'
      ? {
          tabIndex: disabled ? -1 : 0,
          'aria-orientation': 'vertical',
          'aria-valuemin': 1,
          'aria-valuemax': items.length,
          'aria-valuenow': index + 1,
          'aria-valuetext': items[index],
          onKeyDown: (e: { key: string; preventDefault: () => void }) => {
            if (!(e.key in KEYS)) return;
            e.preventDefault();
            goTo(KEYS[e.key]);
          },
          // A hand on the column takes over from a tap.
          onWheel: () => void (aim.current = null),
          onTouchMove: () => void (aim.current = null),
        }
      : null;

  return (
    <View
      style={{ flex, height: ROW * 3 }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index] }}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={step}
      {...(forWeb as object)}
    >
      <ScrollView
        ref={scroller}
        scrollEnabled={!disabled}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        // A tap on the clock of an iPhone is for the page, and does nothing where two answer to it.
        scrollsToTop={false}
        onScrollBeginDrag={() => {
          aim.current = null;
          passing.current = { row: rowAt(offset.current), at: 0 };
        }}
        // The column is one stop for the keyboard, not one for each row.
        tabIndex={-1}
        onLayout={() => settle(false)}
        contentContainerStyle={styles.content}
        style={webSnap}
      >
        {items.map((item, i) => (
          <Pressable
            key={item}
            focusable={false}
            tabIndex={-1}
            disabled={disabled}
            onPress={() => goTo(i)}
            style={[styles.row, webRow]}
          >
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.4}
              style={[type.headline, i === index ? ui.strong : ui.regular, figures, { color: i === index ? p.ink : p.inkSoft }]}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: ROW },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center' },
});
