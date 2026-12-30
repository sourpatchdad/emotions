import React, { memo, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { usePalette } from '../../theme';
import type { Moment } from '../../ui/TimeMark';
import { Birds, Bush, Cloud, Grass, Light, OldTree, Poplar, Streak, tonesOf } from '../../ui/art/Drawn';
import { PLACES, landOf, litOf, type Hour } from '../../ui/art/places';
import { mix } from '../../ui/dayColor';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { behindName } from './DayArc';
import { SIZES, type WheelLayout } from '../wheel/wheelGeometry';

type Props = {
  moment: Moment;
  layout: WheelLayout;
  height: number;
  /** Closer to the rim, on a short window. */
  low: boolean;
  /** Where the chosen time stands over the wheel, in points from the middle. */
  lightAt: number;
  /** How far over the rim the sun's path runs. */
  path: number;
  /** All of it, only the nearest hills where words come down to them, or only the air. */
  shows: 'all' | 'hills' | 'air';
};

/**
 * The wheel as a small world. Its air lies close around it and thins out into the paper, and its
 * hills and trees stand on the rim. The sun or the moon is the time that was chosen. It does not turn
 * with the wheel, and it follows the check-in's hour, never the light or dark setting.
 */
export const World = memo(function World(props: Props) {
  const reduce = useReduceMotion();
  const [was, setWas] = useState(props);
  const [before, setBefore] = useState<Props | null>(null);
  const show = useRef(new Animated.Value(1)).current;
  if (was !== props) {
    // A new hour, or land that makes way for words, melts into the next. A new window size does not.
    if (was.layout === props.layout && (was.moment !== props.moment || was.shows !== props.shows || was.low !== props.low)) setBefore(was);
    setWas(props);
  }
  useLayoutEffect(() => {
    if (before === null) return;
    show.setValue(reduce ? 1 : 0);
    const run = Animated.timing(show, { toValue: 1, duration: reduce ? 0 : 420, useNativeDriver: Platform.OS !== 'web' });
    // The one underneath goes once it is covered.
    run.start(({ finished }) => finished && setBefore(null));
    return () => run.stop();
  }, [before, reduce, show]);
  return (
    <View pointerEvents="none" aria-hidden style={[styles.box, { height: props.height }]}>
      {before ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: show.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
          <Scene {...before} />
        </Animated.View>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: show }]}>
        <Scene {...props} />
      </Animated.View>
    </View>
  );
});

/** Each line of hills: how high over the rim, and its two waves, in points along the rim. */
const RIDGES = [
  { base: 31, a: 8.5, la: 158, pa: 0.5, b: 3.2, lb: 61, pb: 2.1, crest: 2.6 },
  { base: 20, a: 6.5, la: 205, pa: 3.5, b: 1.8, lb: 83, pb: 0.4, crest: 2.2 },
  { base: 10, a: 3.4, la: 262, pa: 1.4, b: 1, lb: 97, pb: 4, crest: 1.6 },
] as const;
const lift = (i: number, s: number) => {
  const r = RIDGES[i];
  return r.base + r.a * Math.sin((2 * Math.PI * s) / r.la + r.pa) + r.b * Math.sin((2 * Math.PI * s) / r.lb + r.pb);
};

/** What stands where: points along the rim from the top, the line of hills it stands on, and its size. */
const TREES: readonly (readonly [s: number, ridge: 0 | 1 | 2, size: number, kind: 'old' | 'poplar' | 'bush' | 'grass'])[] = [
  [-352, 1, 0.8, 'old'], [-330, 2, 0.8, 'bush'], [-262, 1, 0.8, 'poplar'], [-253, 1, 0.65, 'poplar'], [-206, 2, 0.7, 'bush'],
  [38, 0, 0.42, 'poplar'], [44, 0, 0.55, 'poplar'], [50, 0, 0.45, 'poplar'],
  [-62, 1, 0.55, 'bush'], [124, 1, 0.9, 'poplar'], [133, 1, 1.12, 'poplar'], [142, 1, 0.82, 'poplar'],
  [-112, 2, 1.12, 'old'], [-92, 2, 0.75, 'bush'], [104, 2, 0.8, 'bush'], [-28, 2, 0.8, 'grass'], [18, 2, 1, 'grass'], [66, 2, 0.8, 'grass'], [-138, 2, 0.9, 'grass'], [160, 2, 1, 'grass'],
  [224, 1, 0.85, 'old'], [244, 2, 0.7, 'bush'], [306, 1, 0.9, 'poplar'], [316, 1, 0.7, 'poplar'], [372, 2, 1, 'old'],
];
const STARS: readonly (readonly [s: number, up: number, r: number])[] = [
  [-190, 58, 1.7], [-176, 88, 1.2], [-104, 56, 1.3], [-103, 86, 1.9], [-91, 50, 1.1], [-97, 112, 1.3], [-31, 54, 1.2], [-15, 106, 1.6], [14, 120, 1.2],
  [29, 57, 1.7], [1, 134, 1.1], [90, 52, 1.2], [102, 80, 1.8], [111, 60, 1.1], [98, 110, 1.4], [174, 62, 1.5], [188, 92, 1.2], [-236, 72, 1.5], [-268, 96, 1.2], [-312, 70, 1.4], [232, 68, 1.6], [262, 94, 1.1], [308, 74, 1.4],
];

function Scene({ moment, layout, height, low, lightAt, path, shows }: Props) {
  const p = usePalette();
  const id = useId().replace(/\W/g, '');
  const { width, scale } = layout;
  const rim = SIZES.whole.body[1] * scale;
  const cx = width / 2;
  const k = low ? 0.72 : 1;
  const day = moment === 'day';
  const reach = low ? 122 : 176;
  // Words that come down to the hills keep clean paper behind them.
  const edge = rim + reach * (shows === 'all' ? 1.25 : 0.8);
  const box = { cx, cy: height, rim, k, layout, low, reach, edge, lightAt, path, shows };
  return (
    <Svg width={width} height={height}>
      <Defs>
        {(day ? (['sun', 'moon'] as const) : [moment]).map((hour) => {
          const [low, high] = PLACES[hour].air[p.scheme];
          const from = rim / edge;
          const at = (t: number) => from + (1 - from) * t;
          return (
            <RadialGradient key={hour} id={`${id}-${hour}`} cx={cx} cy={height} r={edge} gradientUnits="userSpaceOnUse">
              <Stop offset={from} stopColor={low} stopOpacity={0.95} />
              <Stop offset={at(0.16)} stopColor={low} stopOpacity={0.84} />
              <Stop offset={at(0.36)} stopColor={mix(low, high, 0.6)} stopOpacity={0.6} />
              <Stop offset={at(0.58)} stopColor={high} stopOpacity={0.32} />
              <Stop offset={at(0.8)} stopColor={high} stopOpacity={0.1} />
              <Stop offset={1} stopColor={high} stopOpacity={0} />
            </RadialGradient>
          );
        })}
        {day ? (
          <ClipPath id={`${id}-late`}>
            {/* The same slanted line as in the round picture of a whole day. */}
            <Path d={`M${cx + 16} 0H${width}V${height}H${cx - 16}Z`} />
          </ClipPath>
        ) : null}
      </Defs>
      {day ? (
        <>
          <Land hour="sun" air={`${id}-sun`} {...box} lit={false} />
          <G clipPath={`url(#${id}-late)`}>
            <Circle cx={cx} cy={height} r={edge} fill={p.bg} />
            <Land hour="moon" air={`${id}-moon`} {...box} lit={false} />
          </G>
        </>
      ) : (
        <Land hour={moment} air={`${id}-${moment}`} {...box} lit={shows === 'all'} />
      )}
      {/* The wheel stands on clean paper, so no land shows between its rings. */}
      <Circle cx={cx} cy={height} r={rim + 4} fill={p.bg} />
    </Svg>
  );
}

type LandProps = { hour: Hour; air: string; cx: number; cy: number; rim: number; k: number; layout: WheelLayout; low: boolean; reach: number; edge: number; lightAt: number; path: number; shows: Props['shows']; lit: boolean };

function Land({ hour, air, cx, cy, rim, k, layout, low, reach, edge, lightAt, path, shows, lit }: LandProps) {
  const bare = shows !== 'all';
  const p = usePalette();
  const dark = p.scheme === 'dark';
  const place = PLACES[hour];
  const night = hour === 'moon';
  /** A point `s` along the rim and `up` over it, and the turn that stands things upright there. */
  const spot = (s: number, up: number) => {
    const a = s / rim;
    return { x: cx + (rim + up) * Math.sin(a), y: cy - (rim + up) * Math.cos(a), turn: (a * 180) / Math.PI };
  };
  const stand = (s: number, up: number, size: number) => {
    const { x, y, turn } = spot(s, up);
    return `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${size.toFixed(2)})`;
  };
  const far = Math.min(Math.PI / 2, (cx * 1.08) / rim) * rim;
  const ridges = useMemo(() => {
    const line = (i: number, less: (s: number) => number) => {
      let d = '';
      for (let s = -far; s <= far; s += 6) {
        const a = s / rim;
        const r = rim + (lift(i, s / k) - less(s)) * k;
        d += `${d ? 'L' : 'M'}${(cx + r * Math.sin(a)).toFixed(1)} ${(cy - r * Math.cos(a)).toFixed(1)}`;
      }
      return `${d}L${cx + far} ${cy + 20}H${cx - far}Z`;
    };
    // The crest catches the light, more on some slopes than on others, as a loaded brush would leave it.
    return RIDGES.map((r, i) => [line(i, () => 0), line(i, (s) => r.crest * Math.max(0, 0.7 + 1.1 * Math.sin(s / (27 + 9 * i) + i * 2)))] as const);
  }, [cx, cy, rim, k, far]);
  const hills = place.hills.map((h) => landOf(h, p));
  const tones = [0, 1, 2].map((i) => tonesOf(i === 2 ? place.hills[2] : mix(place.hills[i], place.hills[2], 0.45), p, night));
  // A low sun is behind the hills. A high one stands on its path.
  const behind = hour === 'sunrise' || hour === 'dusk';
  // On the path it stands as far from the middle as the gap the path leaves for it.
  const light = behind ? spot(lightAt, 34 * k + 6) : spot(rim * Math.asin(lightAt / (rim + path)), path);
  const things = (ridge: 0 | 1 | 2) =>
    TREES.filter(([s, on, , kind]) => on === ridge && Math.abs(s * k) < far && (!bare || kind === 'grass')).map(([s, , size, kind]) => (
      <G key={`${s}`} transform={stand(s * k, (lift(ridge, s) - 1) * k, size * (small(k) ? 0.8 : 1))}>
        {kind === 'old' ? <OldTree tones={tones[ridge]} /> : kind === 'poplar' ? <Poplar tones={tones[ridge]} /> : kind === 'bush' ? <Bush tones={tones[ridge]} /> : <Grass color={tones[2].lit} />}
      </G>
    ));
  return (
    <>
      <Circle cx={cx} cy={cy} r={edge} fill={`url(#${air})`} />
      {night && !bare
        ? STARS.filter(([s, up]) => Math.abs(s) < far && !behindName(s * k, up * k, layout, low)).map(([s, up, r]) => {
            const { x, y } = spot(s * k, up * k);
            return <Circle key={s} cx={x} cy={y} r={r * (small(k) ? 0.85 : 1)} fill={dark ? '#f1e6c4' : '#fffaf0'} fillOpacity={dark ? 0.9 : 1} />;
          })
        : null}
      {bare ? null : (
        <>
          {hour === 'dusk' ? (
            <>
              <Circle {...pointOf(spot(103 * k, 86 * k))} r={1.7} fill="#fff6df" />
              <G transform={stand(-101 * k, 66 * k, 0.72 * k)}>
                <Streak color={dark ? '#b9707a' : '#fbd9c6'} />
              </G>
              <G transform={stand(97 * k, 54 * k, 0.8 * k)}>
                <Streak color={dark ? '#a5657c' : '#f8cfc6'} />
              </G>
            </>
          ) : null}
          {hour === 'sunrise' ? (
            <G transform={stand(2 * k, 70 * k, 0.95 * k)}>
              <Birds color={dark ? '#e3b9ae' : '#8a6a72'} />
            </G>
          ) : null}
          {hour === 'sun' ? (
            <>
              <G transform={stand(99 * k, 62 * k, 0.95 * k)}>
                <Cloud color={dark ? '#5e8da0' : '#eef7fb'} lit={dark ? '#7ba7b7' : '#ffffff'} />
              </G>
              <G transform={stand(-150 * k, 50 * k, 0.78 * k)}>
                <Cloud color={dark ? '#527f92' : '#e4f2f8'} lit={dark ? '#6b98a9' : '#fbfeff'} />
              </G>
            </>
          ) : null}
          {lit ? (
            <G transform={`translate(${light.x} ${light.y})`}>
              <Light of={place.light} r={(behind ? 12.8 : 13.5) * (small(k) ? 0.86 : 1)} moon={night} />
            </G>
          ) : null}
        </>
      )}
      {([0, 1, 2] as const).map((i) =>
        shows === 'air' || (bare && i === 0) ? null : (
          <G key={i}>
            <Path d={ridges[i][0]} fill={litOf(hills[i], hour, p)} />
            <Path d={ridges[i][1]} fill={hills[i]} />
            {things(i)}
          </G>
        ),
      )}
    </>
  );
}

const small = (k: number) => k < 1;
const pointOf = ({ x, y }: { x: number; y: number }) => ({ cx: x, cy: y });

const styles = StyleSheet.create({ box: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' } });
