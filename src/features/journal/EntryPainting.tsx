import React, { memo, useId, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { feelingsOf, type CheckIn } from '../../domain/checkIn';
import { minutesOf } from '../../domain/when';
import { usePalette } from '../../theme';
import { momentOf } from '../../ui/TimeMark';
import { Birds, Bush, Cloud, Light, OldTree, Poplar, tonesOf } from '../../ui/art/Drawn';
import { blendStops, colorAlong } from '../../ui/art/bands';
import { PLACES, landOf, litOf, pickOf, seedOf, type Hour } from '../../ui/art/places';
import { mix } from '../../ui/dayColor';
import { feelingColor } from '../wheel/wheelColors';

type Props = {
  checkIn: Pick<CheckIn, 'id' | 'createdAt' | 'allDay' | 'entries'>;
  width: number;
  /** A small arched window in the journal, or the same place under a wide sky on its own page. */
  shape: 'arch' | 'dome';
};

/** Three lines of hills in a box of 100 wide: how far down, and how they roll. */
const LANDS = [
  [[0.62, 5, 74, 2.4, 31], [0.75, 4, 96, 1.4, 40], [0.87, 2.6, 120, 0.8, 47]],
  [[0.66, 6.5, 104, 1.8, 37], [0.74, 3, 62, 1.6, 28], [0.88, 3, 90, 0.6, 33]],
  [[0.6, 4, 58, 3, 96], [0.77, 5, 110, 1.2, 36], [0.86, 2, 70, 1, 29]],
] as const;

/**
 * One check-in as a place. The feelings are the sky, in rings around the light, the first one
 * nearest to it. The light stands where the sun or moon was at that minute, and the land is the
 * hour's. The lie of the hills and what grows there come from the check-in's own id, so it is the same
 * picture every time and another check-in gets its own. It is drawn from what is already saved, and kept nowhere.
 */
export const EntryPainting = memo(function EntryPainting({ checkIn: c, width, shape }: Props) {
  const p = usePalette();
  const id = useId().replace(/\W/g, '');
  const dark = p.scheme === 'dark';
  const small = shape === 'arch';
  const W = 100;
  const H = small ? 100 : 64;
  const minutes = minutesOf(new Date(c.createdAt));
  const moment = momentOf(minutes, c.allDay);
  const hour: Hour = moment === 'day' ? 'sun' : moment;
  const place = PLACES[hour];
  const night = hour === 'moon';
  const seed = seedOf(c.id);
  const key = feelingsOf(c).join();
  const u = small ? 1.5 : 0.62;

  // The sun crosses from five to nine in the evening, and the moon has the rest.
  const along = c.allDay ? 0.5 : night ? ((minutes - 21 * 60 + 1440) % 1440) / (8 * 60) : (minutes - 5 * 60) / (16 * 60);
  const lx = small ? 24 + 52 * along : 17 + 66 * along;
  const ly = small ? 53 - 24 * Math.sin(Math.PI * along) : 38 - 18 * Math.sin(Math.PI * along);

  const rings = useMemo(() => {
    const colors = key ? key.split(',').flatMap((f) => feelingColor(f) ?? []) : [];
    const none = colors.length === 0;
    const stops = blendStops((none ? [place.sky] : colors).map((color) => ({ color, share: 1 })));
    const count = none ? 4 : Math.max(6, colors.length * 2 + 1);
    const farthest = Math.hypot(Math.max(lx, W - lx), Math.max(ly, H * 0.7 - ly)) * 0.98;
    return Array.from({ length: count }, (_, k) => {
      const t = k / (count - 1);
      const near = (1 - t) ** 1.4;
      let color = colorAlong(stops, t);
      // The hour is in the air too: cream in the morning, rose toward evening, deep blue at night.
      // The night gathers away from the moon. Mixed in evenly it would turn gold to mud.
      if (night) color = mix(mix(color, '#474c8c', none ? 0 : 0.1 + 0.34 * t), '#f0e6e4', near * 0.3);
      else color = mix(hour === 'dusk' ? mix(color, '#b86f8e', 0.12) : color, '#fff4dc', (none ? 0.42 : 0.1) + near * 0.42);
      if (dark) color = mix(color, '#1b1a24', none ? 0.24 : 0.12);
      const r = (small ? 15 : 11) + (farthest - (small ? 15 : 11)) * ((k + 1) / count) ** 1.08;
      // Not quite circles, as a brush would go around.
      const points = Array.from({ length: 14 }, (_, n) => {
        const a = (n / 14) * 2 * Math.PI;
        const q = r * (1 + 0.035 * Math.sin(3 * a + 7 * pickOf(seed, 20 + k)) + 0.02 * Math.sin(5 * a + k));
        return [lx + q * Math.cos(a), ly + q * Math.sin(a)] as const;
      });
      return { color, d: closed(points) };
    }).reverse();
  }, [key, place, lx, ly, H, night, hour, dark, small, seed]);

  const land = useMemo(() => {
    const set = LANDS[seed % LANDS.length];
    const y = (i: number, x: number) => {
      const [base, a, la, b, lb] = set[i];
      const turn = 6.28 * pickOf(seed, i + 1);
      const squash = small ? 1 : 0.72;
      return H * base + squash * (a * Math.sin((6.28 * x) / la + turn) + b * Math.sin((6.28 * x) / lb + turn * 2));
    };
    const line = (i: number, down: number) => {
      let d = `M-2 ${(y(i, -2) + down).toFixed(1)}`;
      for (let x = 1; x <= 102; x += small ? 5 : 3) d += `L${x} ${(y(i, x) + down).toFixed(1)}`;
      return `${d}V${H + 2}H-2Z`;
    };
    return { y, lines: [0, 1, 2].map((i) => [line(i, 0), line(i, (small ? 1.7 : 0.9) + 0.5 * i * u)] as const) };
  }, [seed, H, small, u]);

  const hills = place.hills.map((h) => landOf(h, p, 0.2));
  const tones = tonesOf(place.hills[2], p, night);
  const farTones = tonesOf(mix(place.hills[1], place.hills[2], 0.5), p, night);
  // The big tree keeps clear of the light, and the small ones of the big one.
  const left = pickOf(seed, 7);
  const treeX = lx > 50 ? 16 + 22 * left : 62 + 22 * left;
  const others = pickOf(seed, 8);
  const farX = treeX > 50 ? 12 + 26 * others : 60 + 26 * others;
  const kind = seed % 5;
  const put = (x: number, i: number, size: number) => `translate(${x.toFixed(1)} ${(land.y(i, x) + 0.6).toFixed(1)}) scale(${(size * u).toFixed(2)})`;
  const high = (n: number) => (small ? 12 + 20 * pickOf(seed, n) : 7 + 14 * pickOf(seed, n));

  return (
    <View aria-hidden style={{ width, height: (width * H) / W }}>
      <Svg width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`}>
        <Defs>
          <ClipPath id={`${id}-in`}>
            {small ? <Path d="M0 94V50A50 50 0 0 1 100 50V94Q100 100 94 100H6Q0 100 0 94Z" /> : <Path d={`M0 ${H - 5}V50C0 20 22 0 50 0S100 20 100 50V${H - 5}Q100 ${H} 95 ${H}H5Q0 ${H} 0 ${H - 5}Z`} />}
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${id}-in)`}>
          <Rect width={W} height={H} fill={rings[0].color} />
          {rings.slice(1).map((r, i) => (
            <Path key={i} d={r.d} fill={r.color} />
          ))}
          {night
            ? Array.from({ length: small ? 6 : 15 }, (_, n) => (
                <Circle key={n} cx={6 + 88 * pickOf(seed, 40 + n)} cy={H * (small ? 0.1 : 0.06) + H * 0.42 * pickOf(seed, 60 + n)} r={(small ? 1.3 : 0.42) * (0.75 + 0.6 * pickOf(seed, 80 + n))} fill="#fff6df" />
              ))
            : null}
          <G transform={`translate(${lx.toFixed(1)} ${ly.toFixed(1)})`}>
            <Light of={place.light} r={small ? 9 : 5.2} moon={night} />
          </G>
          {hour === 'sun' ? (
            <G transform={`translate(${(lx > 50 ? lx - 34 : lx + 34).toFixed(1)} ${high(9).toFixed(1)}) scale(${(0.72 * u).toFixed(2)})`}>
              <Cloud color={dark ? '#a9b7bd' : '#fffaf0'} lit={dark ? '#c3ced2' : '#ffffff'} />
            </G>
          ) : hour === 'sunrise' && !small ? (
            <G transform={`translate(${(lx + 34).toFixed(1)} ${(high(9) + 4).toFixed(1)}) scale(0.5)`}>
              <Birds color={dark ? '#e9d5c8' : '#6f5a60'} />
            </G>
          ) : null}
          {[0, 1, 2].map((i) => (
            <G key={i}>
              <Path d={land.lines[i][0]} fill={litOf(hills[i], hour, p)} />
              <Path d={land.lines[i][1]} fill={hills[i]} />
              {i === 1 && kind !== 0
                ? (kind < 3 ? [0, 4.6 * u, 9 * u] : [0]).map((dx, n) => (
                    <G key={n} transform={put(farX + dx, 1, [0.62, 0.8, 0.56][n])}>{kind < 4 ? <Poplar tones={farTones} /> : <Bush tones={farTones} />}</G>
                  ))
                : null}
              {i === 2 && kind !== 3 ? (
                <G transform={put(treeX, 2, small ? 0.86 : 0.95)}>
                  <OldTree tones={tones} flip={lx < treeX} />
                </G>
              ) : null}
            </G>
          ))}
        </G>
      </Svg>
    </View>
  );
});

/** A smooth closed line through some points. */
function closed(points: readonly (readonly [number, number])[]): string {
  const n = points.length;
  const at = (i: number) => points[(i + n) % n];
  let d = `M${at(0)[0].toFixed(1)} ${at(0)[1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
  }
  return `${d}Z`;
}
