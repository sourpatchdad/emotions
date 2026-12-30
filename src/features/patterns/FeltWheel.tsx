import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useLang } from '../../i18n/useLang';
import { balanced, figures, space, type, ui, usePalette } from '../../theme';
import { soft, type Band } from '../../ui/art/bands';

const R = 100;
const at = (turn: number) => `${(-R * Math.cos(turn * Math.PI)).toFixed(2)} ${(-R * Math.sin(turn * Math.PI)).toFixed(2)}`;
/** A little paper between two families, so each can be counted. */
const GAP = 0.012;

/**
 * The top half of the wheel with only the families that were named, in the wheel's order, each as long
 * as its share of what was named. The rows under it say the same in words and numbers, so a screen
 * reader hears those.
 */
export function FeltWheel({ bands, children }: { bands: readonly Band[]; children: string }) {
  const p = usePalette();
  const { t } = useLang();
  const { width: window } = useWindowDimensions();
  if (bands.length === 0) return <Text style={[type.body, figures, { color: p.ink }]}>{children}</Text>;

  const total = bands.reduce((sum, b) => sum + b.share, 0);
  const width = Math.min(window - space.lg * 2, 300) * 0.83;
  const last = bands.length - 1;
  let from = 0;
  return (
    <View style={styles.wheel}>
      <Svg aria-hidden width={width} height={width * 0.5} viewBox="-116 -114 232 116">
        {bands.map((b, i) => {
          const to = from + b.share / total;
          const d = `M ${at(from + (i === 0 ? 0 : GAP / 2))} A ${R} ${R} 0 0 1 ${at(to - (i === last ? 0 : GAP / 2))}`;
          from = to;
          return <Path key={b.color} d={d} fill="none" stroke={soft(b.color, p)} strokeWidth={26} />;
        })}
      </Svg>
      <Text style={[type.callout, ui.medium, figures, styles.within, { color: p.ink }]}>{children}</Text>
      <Text style={[type.footnote, balanced, styles.meaning, { color: p.inkSoft }]}>{t('patterns.meaning')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: { alignItems: 'center' },
  within: { marginTop: -50, maxWidth: 128, minHeight: 48, textAlign: 'center' },
  meaning: { marginTop: space.md, maxWidth: 300 },
});
