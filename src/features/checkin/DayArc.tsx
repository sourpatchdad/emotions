import React, { memo, useLayoutEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useLang } from '../../i18n/useLang';
import { HIT, type, ui, usePalette } from '../../theme';
import { Tap } from '../../ui/Tap';
import { MOMENT, TimeMark, type DayPart } from '../../ui/TimeMark';
import { mix } from '../../ui/dayColor';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { SIZES, type WheelLayout } from '../wheel/wheelGeometry';

/** Where each stop stands, from the middle of the wheel, in shares of the width. The middle is kept for the sun and the moon. */
const STOPS: readonly { part: DayPart; at: number }[] = [
  { part: 'morning', at: -0.364 },
  { part: 'afternoon', at: -0.15 },
  { part: 'evening', at: 0.15 },
  { part: 'allDay', at: 0.364 },
];
const LABEL = 21;
const GROWS = 1.15;

/** From the rim to the path, the ring around a picture, and the picture. The hills stand under the path. */
const measures = (low: boolean) => (low ? { gap: 54, disc: 38, picture: 30 } : { gap: 74, disc: 42, picture: 33 });

/** The paper the path takes over the rim. */
export function dayArcSpace(low: boolean): number {
  const m = measures(low);
  return m.gap + m.disc / 2 + LABEL * GROWS + 2;
}

/** Across a tablet the times stay as near each other as on a large phone. */
const spread = (width: number) => Math.min(width, 560);

/** Where a time of day stands, in points from the middle, and how far over the rim. Its light rises beside it. */
export const stopOf = (part: DayPart, layout: WheelLayout, low: boolean) => ({
  at: spread(layout.width) * (STOPS.find((s) => s.part === part)?.at ?? 0),
  up: measures(low).gap,
});

/** Whether a point over the rim, in points from the middle, is where the name of a time of day is written. */
export function behindName(x: number, up: number, layout: WheelLayout, low: boolean): boolean {
  const { gap, disc } = measures(low);
  const foot = gap + disc / 2;
  return up > foot - 5 && up < foot + LABEL + 5 && STOPS.some((s) => Math.abs(x - spread(layout.width) * s.at) < 46);
}

type Props = {
  layout: WheelLayout;
  /** On a short window the path runs closer to the rim. */
  low: boolean;
  value: DayPart;
  /** The path makes way for a light that stands on it, this far from the middle. */
  lightAt?: number;
  /** The evening is a sunset until nine, and the moon after it. */
  night: boolean;
  /** The parts of today that are still to come. */
  later: readonly DayPart[];
  /** It comes because words made room for it, not because the app was opened. */
  arrives: boolean;
  onChange: (part: DayPart) => void;
};

/** The day as the sun's way over the wheel: morning, afternoon, evening, or all of it. */
export const DayArc = memo(function DayArc({ layout, low, value, night, lightAt, later, arrives, onChange }: Props) {
  const reduce = useReduceMotion();
  const show = useRef(new Animated.Value(arrives && !reduce ? 0 : 1)).current;
  const stood = useRef(arrives ? null : low);
  // The land under it melts from one height to another, and this comes in with it.
  useLayoutEffect(() => {
    if (stood.current === low) return show.setValue(1);
    stood.current = low;
    show.setValue(reduce ? 1 : 0);
    if (reduce) return;
    const run = Animated.timing(show, { toValue: 1, duration: 420, useNativeDriver: Platform.OS !== 'web' });
    run.start();
    return () => run.stop();
  }, [low, reduce, show]);
  const p = usePalette();
  const { t } = useLang();
  const { fontScale } = useWindowDimensions();
  const { width, scale, height } = layout;
  const m = measures(low);
  const r = SIZES.whole.body[1] * scale + m.gap;
  const box = height + dayArcSpace(low);
  const y = (x: number) => box - Math.sqrt(r * r - x * x);
  const reach = spread(width);
  const wide = Math.min(88, reach * 0.24);
  // The names grow a little with a person's text, and the pictures stay on the path.
  const over = m.disc / 2 + LABEL * Math.min(Math.max(fontScale, 1), GROWS);
  const ends = reach * 0.6;
  const path = lightAt === undefined ? [[-ends, ends]] : [[-ends, lightAt - 25], [lightAt + 25, ends]];
  // Ink softened toward the paper: enough to tell which one is chosen, and no black line around a small sky.
  const chosen = mix(p.bg, p.ink, 0.74);

  return (
    <Animated.View pointerEvents="box-none" style={[styles.box, { width, height: box, marginLeft: -width / 2, opacity: show }]}>
      <Svg pointerEvents="none" width={width} height={box} style={StyleSheet.absoluteFill}>
        <Path
          d={path.map(([a, b]) => `M${width / 2 + a} ${y(a)}A${r} ${r} 0 0 1 ${width / 2 + b} ${y(b)}`).join('')}
          fill="none"
          stroke={p.ink}
          strokeOpacity={0.4}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeDasharray="0.1 7"
        />
      </Svg>
      {STOPS.map(({ part, at }) => {
        const x = reach * at;
        const on = part === value;
        const off = later.includes(part);
        const label = t(`filter.${part}`);
        return (
          <Tap
            key={part}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: on, disabled: off }}
            disabled={off}
            onPress={() => onChange(part)}
            style={({ pressed }) => [styles.stop, { left: width / 2 + x - wide / 2, top: y(x) - over, width: wide, height: over + HIT / 2, opacity: pressed ? 0.6 : 1 }]}
          >
            <Text numberOfLines={1} maxFontSizeMultiplier={GROWS} style={[type.footnote, styles.label, on && ui.strong, { color: p.ink, opacity: off ? 0.5 : 1 }]}>
              {label}
            </Text>
            <View style={[styles.disc, { width: m.disc, height: m.disc, borderRadius: m.disc, borderColor: on ? chosen : 'transparent' }]}>
              <View style={[styles.sky, { backgroundColor: p.bg }]}>
                <View style={{ opacity: off ? 0.4 : 1 }}>
                  <TimeMark moment={part === 'evening' && night ? 'moon' : MOMENT[part]} size={m.picture} />
                </View>
              </View>
            </View>
          </Tap>
        );
      })}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  box: { position: 'absolute', bottom: 0, left: '50%', overflow: 'hidden' },
  stop: { position: 'absolute', alignItems: 'center' },
  label: { lineHeight: LABEL, textAlign: 'center' },
  disc: { borderWidth: 1.6, alignItems: 'center', justifyContent: 'center' },
  // A hair of paper between the picture and the air.
  sky: { padding: 1.5, borderRadius: 99 },
});
