import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { HIT, type, ui, usePalette } from '../../theme';
import type { WheelLayout } from '../../../components/EmotionWheel';
import { TimeMark, type Moment } from '../ui/TimeMark';
import type { Part } from './when';
import { Tap } from '../ui/Tap';

export type DayPart = Part | 'allDay';

const STOPS: { part: DayPart; moment: Moment; at: number }[] = [
  // `at` is the distance from the wheel's center line, in shares of the width.
  { part: 'morning', moment: 'sunrise', at: -0.364 },
  { part: 'afternoon', moment: 'sun', at: -0.123 },
  { part: 'evening', moment: 'moon', at: 0.123 },
  { part: 'allDay', moment: 'day', at: 0.364 },
];

const OUTER = 464; // the wheel's outer radius, in viewBox units
/** From the wheel's edge to the path. Closer on the shortest screens. */
const gapFor = (room: Room) => (room === 'tight' ? 24 : 36);
/** The ring around the chosen part, and the picture inside it. */
const DISC = 44;
const PICTURE = 34;
const LABEL = 21;

/** How much a screen leaves above the wheel. Text and spacing follow it; the wheel keeps its size. */
export type Room = 'full' | 'compact' | 'tight';

/** Room for a screen `above` points tall over the wheel. A zoomed small iPhone is `tight`. */
export const roomFor = (above: number): Room => (above < 230 ? 'tight' : above < 270 ? 'compact' : 'full');

/** The paper the path takes above the wheel. Short phones leave the words out; the title says them. */
export function dayArcSpace(room: Room): number {
  return gapFor(room) + (room !== 'full' ? HIT / 2 : DISC / 2 + LABEL);
}

type Props = {
  layout: WheelLayout;
  value: DayPart;
  /** Parts of today that have not come yet. */
  disabled: (part: DayPart) => boolean;
  onChange: (part: DayPart) => void;
  room: Room;
  /** Lies over the four stops, for the tutorial to point at. */
  spot?: React.Ref<React.ComponentRef<typeof View>>;
};

/** The day as the sun's path over the wheel: sunrise, sun, moon, or all of it. */
export function DayArc({ layout, value, disabled, onChange, room, spot }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const { width, scale, height } = layout;
  const r = OUTER * scale + gapFor(room);
  const top = dayArcSpace(room);
  const compact = room !== 'full';
  const box = height + top;
  const y = (x: number) => box - Math.sqrt(r * r - x * x);
  const stopWidth = Math.min(88, width * 0.24);

  return (
    // Only the stops take touches; the wheel under the rest keeps its own.
    <View pointerEvents="box-none" style={[styles.box, { width, height: box, marginLeft: -width / 2 }]}>
      <Svg pointerEvents="none" width={width} height={box} style={StyleSheet.absoluteFill}>
        <Circle cx={width / 2} cy={box} r={r} fill="none" stroke={p.ink} strokeOpacity={0.2} strokeWidth={1.6} />
      </Svg>
      <View
        ref={spot}
        collapsable={false}
        pointerEvents="none"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: y(width * STOPS[0].at) + DISC / 2 }}
      />
      {STOPS.map(({ part, moment, at }) => {
        const x = width * at;
        const on = part === value;
        const off = disabled(part);
        const label = t(part === 'allDay' ? 'context.allDay' : `settings.${part}`);
        const above = compact ? HIT / 2 : DISC / 2 + LABEL;
        return (
          <Tap
            key={part}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: on, disabled: off }}
            disabled={off}
            onPress={() => onChange(part)}
            style={({ pressed }) => [
              styles.stop,
              {
                left: width / 2 + x - stopWidth / 2,
                top: y(x) - above,
                width: stopWidth,
                height: above + (compact ? HIT / 2 : DISC / 2),
                paddingTop: compact ? (HIT - DISC) / 2 : 0,
                opacity: pressed ? 0.6 : 1,
              },
            ]}
          >
            {compact ? null : (
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
                style={[type.footnote, styles.label, on && ui.strong, { color: on ? p.ink : p.inkSoft, opacity: off ? 0.5 : 1 }]}
              >
                {label}
              </Text>
            )}
            <View style={[styles.disc, { backgroundColor: p.bg, borderColor: on ? p.ink : p.bg }]}>
              <View style={{ opacity: off ? 0.35 : 1 }}>
                <TimeMark moment={moment} size={PICTURE} />
              </View>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', bottom: 0, left: '50%', zIndex: 2, overflow: 'hidden' },
  stop: { position: 'absolute', alignItems: 'center' },
  label: { fontSize: 14, lineHeight: LABEL, textAlign: 'center' },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, borderWidth: 1.6, alignItems: 'center', justifyContent: 'center' },
});
