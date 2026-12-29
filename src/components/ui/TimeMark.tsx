import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export type Moment = 'sunrise' | 'sun' | 'moon' | 'day';

/** The sky at a time of day, by minutes after midnight. */
export function momentOf(minutes: number, allDay?: boolean): Moment {
  if (allDay) return 'day';
  if (minutes < 5 * 60 || minutes >= 17 * 60) return 'moon';
  return minutes < 12 * 60 ? 'sunrise' : 'sun';
}

const EMOJI = { sun: '☀️', moon: '🌙', day: '🗓️' } as const;

/**
 * The small picture beside a time. The sun, moon and calendar are the phone's own emoji; the
 * sunrise is drawn to sit with them, because the emoji sunrises are square pictures. Always
 * decoration: the words next to it say the same.
 */
export function TimeMark({ moment, size = 18 }: { moment: Moment; size?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ width: size * 1.3, height: size * 1.3, alignItems: 'center', justifyContent: 'center' }}
    >
      {moment === 'sunrise' ? (
        <Svg width={size * 1.3} height={size * 1.17} viewBox="0 0 30 27" fill="none">
          <Path
            d="M15 2.5v4M5.6 6.4l2.7 2.9M24.4 6.4l-2.7 2.9M1.8 15.5h3.6M28.2 15.5h-3.6"
            stroke="#f9a825"
            strokeWidth={2.4}
            strokeLinecap="round"
          />
          <Path d="M7.5 20a7.5 7.5 0 0 1 15 0z" fill="#fcc21b" />
          <Path d="M2.5 21.6h25" stroke="#f2784b" strokeWidth={2.4} strokeLinecap="round" />
          <Path d="M8 25.4h14" stroke="#f2784b" strokeWidth={2} strokeLinecap="round" strokeOpacity={0.6} />
        </Svg>
      ) : (
        // No font of ours: the platform's emoji face draws it.
        <Text allowFontScaling={false} style={{ fontSize: size, lineHeight: size * 1.3 }}>
          {EMOJI[moment]}
        </Text>
      )}
    </View>
  );
}
