import React, { memo, useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import type { Part } from '../domain/when';

export type Moment = 'sunrise' | 'sun' | 'dusk' | 'moon' | 'day';

/** The sky at a time of day, by minutes after midnight. */
export function momentOf(minutes: number, allDay?: boolean): Moment {
  if (allDay) return 'day';
  if (minutes < 5 * 60 || minutes >= 21 * 60) return 'moon';
  return minutes < 12 * 60 ? 'sunrise' : minutes < 17 * 60 ? 'sun' : 'dusk';
}

export type DayPart = Part | 'allDay';
/** The picture that stands for a part of the day. */
export const MOMENT: Record<DayPart, Moment> = { morning: 'sunrise', afternoon: 'sun', evening: 'dusk', allDay: 'day' };

type Scene = { sky: string; hills: readonly [far: string, middle: string, near: string] };

const DAWN: Scene = { sky: '#fddfca', hills: ['#a6bfda', '#80b0ba', '#5f9a8a'] };
const DAY: Scene = { sky: '#aed9ef', hills: ['#92c4d0', '#9cc8a2', '#7bad80'] };
const NIGHT: Scene = { sky: '#6b759f', hills: ['#566686', '#41576f', '#2b4a5e'] };
/** The sunrise again, later and redder, over hills already turning. */
const DUSK: Scene = { sky: '#e8b6bd', hills: ['#ab94c2', '#7f7aa8', '#58668c'] };
const DUSK_LIGHT = ['#f8cba6', '#f7ae83', '#ee8a66'] as const;
const DAWN_LIGHT = ['#ffdcae', '#ffd095', '#ffb85c'] as const;
const SUN = { light: '#ffc766', halo: '#f6ebc0' };
const MOON = { light: '#f1e6c4', halo: '#868db4' };

/** Three lines of hills, back to front, in a box of 100 by 100. */
const HILLS = [
  'M0 62C20 58 35 68 55 66C75 64 85 56 100 58V100H0Z',
  'M0 78C30 82 60 73 100 74V100H0Z',
  'M0 90C30 85 70 88 100 83V100H0Z',
] as const;

function Sky({ scene, children }: { scene: Scene; children: React.ReactNode }) {
  return (
    <>
      <Rect width={100} height={100} fill={scene.sky} />
      {children}
      {HILLS.map((d, i) => (
        <Path key={d} d={d} fill={scene.hills[i]} />
      ))}
    </>
  );
}

function Light({ x, y, r, of }: { x: number; y: number; r: number; of: typeof SUN }) {
  return (
    <>
      <Circle cx={x} cy={y} r={r * 1.55} fill={of.halo} />
      <Circle cx={x} cy={y} r={r} fill={of.light} />
    </>
  );
}

const Stars = ({ at }: { at: readonly (readonly [x: number, y: number, r: number])[] }) =>
  at.map(([x, y, r]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={MOON.light} />);

function Picture({ moment, half }: { moment: Moment; half: string }) {
  if (moment === 'sunrise') {
    return (
      <Sky scene={DAWN}>
        {DAWN_LIGHT.map((fill, i) => (
          <Circle key={fill} cx={50} cy={63} r={[43, 30, 18][i]} fill={fill} />
        ))}
      </Sky>
    );
  }
  if (moment === 'dusk') {
    return (
      <Sky scene={DUSK}>
        {DUSK_LIGHT.map((fill, i) => (
          <Circle key={fill} cx={50} cy={57} r={[40, 28, 17][i]} fill={fill} />
        ))}
      </Sky>
    );
  }
  if (moment === 'sun') {
    return (
      <Sky scene={DAY}>
        <Light x={50} y={35} r={16} of={SUN} />
      </Sky>
    );
  }
  if (moment === 'moon') {
    return (
      <Sky scene={NIGHT}>
        <Stars at={[[20, 18, 1.8], [80, 28, 2], [78, 50, 1.6], [12, 48, 1.5]]} />
        <Light x={50} y={35} r={16} of={MOON} />
      </Sky>
    );
  }
  // A whole day: day on one side and night on the other, over the same hills.
  return (
    <>
      <Sky scene={DAY}>
        <Light x={27} y={38} r={13} of={SUN} />
      </Sky>
      <G clipPath={`url(#${half})`}>
        <Sky scene={NIGHT}>
          <Stars at={[[61, 14, 2], [73, 11, 1.6]]} />
          <Light x={73} y={38} r={13} of={MOON} />
        </Sky>
      </G>
    </>
  );
}

/**
 * The small round picture beside a time: the sky over the same hills at sunrise, by day, at
 * sunset, by night, or half and half for a whole day. `size` is its width in points. Always decoration: the words
 * next to it say the same.
 */
export const TimeMark = memo(function TimeMark({ moment, size = 20 }: { moment: Moment; size?: number }) {
  // In a browser an id counts for the whole page, and the journal shows many of these.
  const id = useId();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id={`${id}-round`}>
            <Circle cx={50} cy={50} r={50} />
          </ClipPath>
          <ClipPath id={`${id}-half`}>
            <Path d="M54 0H100V100H46Z" />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${id}-round)`}>
          <Picture moment={moment} half={`${id}-half`} />
        </G>
      </Svg>
    </View>
  );
});
