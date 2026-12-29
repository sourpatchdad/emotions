import React, { useCallback, useEffect, useRef } from 'react';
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
import { figures, type, ui, usePalette } from '../../theme';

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
  const latest = useRef({ index, onChange, count: items.length });
  latest.current = { index, onChange, count: items.length };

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
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      const { index: now, onChange: change, count } = latest.current;
      const next = Math.max(0, Math.min(count - 1, Math.round(offset.current / ROW)));
      if (next !== now) change(next);
      else settle(true);
    }, SETTLED);
  };

  const step = (e: AccessibilityActionEvent) => {
    const next = index + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
    if (!disabled && next >= 0 && next < items.length) onChange(next);
  };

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
        onLayout={() => settle(false)}
        contentContainerStyle={styles.content}
        style={webSnap}
      >
        {items.map((item, i) => (
          <Pressable
            key={item}
            focusable={false}
            disabled={disabled}
            onPress={() => onChange(i)}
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
