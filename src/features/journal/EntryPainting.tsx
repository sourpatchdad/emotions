import React, { memo, useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { feelingsOf, type CheckIn } from '../../domain/checkIn';
import { minutesOf } from '../../domain/when';
import { usePalette, type Palette } from '../../theme';
import { momentOf } from '../../ui/TimeMark';
import { Birds, Bush, Cloud, Light, OldTree, Poplar, tonesOf } from '../../ui/art/Drawn';
import { blendStops, colorAlong, underInk } from '../../ui/art/bands';
import { PLACES, landOf, litOf, pickOf, seedOf, type Hour } from '../../ui/art/places';
import { mix } from '../../ui/dayColor';
import { feelingColor } from '../wheel/wheelColors';

/** What a painting is made from. A check-in that is not saved yet has one too. */
export type Painted = Pick<CheckIn, 'id' | 'createdAt' | 'entries'> & { allDay?: boolean };
type Props = {
  checkIn: Painted;
  /** In these colors, whatever the screen has. For a picture that is shared. */
  palette?: Palette;
} & (
  /** For a picture that is shared. */
  | { shape: 'dome'; width: number }
  /** Along the foot of its own page, cut to fit. */
  | { shape: 'foot'; width: number; height: number }
  /** The section it rises from. Words stand over it, so its colors stay close to the section's. */
  | { shape: 'edge'; section: string }
);

const W = 100;
const H = 64;
/** In a section of the journal. Both are whole numbers, as iOS rounds the size of a mask down. */
const EDGE = { width: 160, height: 102 };
/** How much of the sky is left, going out from the bottom right corner, and of the land, going from left to right. */
const SKY = [[0.3, 0.75], [0.55, 0.45], [0.75, 0.14], [0.92, 0]];
const LAND = [[0, 0], [0.15, 0.06], [0.35, 0.35], [0.6, 0.85], [0.75, 1]];
/** How much of it is there at the foot of a page, going down. What passes under it fades there, and is gone before the land. */
const RISE = [[0, 0], [0.1, 0.2], [0.24, 0.72], [0.36, 1]];

/** How large the things on the land are drawn. */
const U = 0.62;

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
 *
 * Along the foot of its own page its land is in full color and its sky fades up into the paper. In the journal
 * the same place rises from the bottom right corner of its section and fades into it, quiet enough to read over.
 */
export const EntryPainting = memo(function EntryPainting(props: Props) {
  const section = props.shape === 'edge' ? props.section : null;
  const size = props.shape === 'edge' ? EDGE : { width: props.width, height: props.shape === 'foot' ? props.height : (props.width * H) / W };
  const screen = usePalette();
  const id = `foot-${useId().replace(/\W/g, '')}`;
  if (props.shape === 'foot') {
    // Cut at the sides when it is tall and at the top when it is wide, and always with its light in it.
    const across = Math.min(W, (H * size.width) / size.height);
    const down = (across * size.height) / size.width;
    // The big tree stands on the other side of the light, so the light goes to its own side.
    const { x } = lightOf(props.checkIn);
    const left = Math.max(0, Math.min(W - across, x > 50 ? x + 13 - across : x - 13));
    return (
      <View aria-hidden pointerEvents="none" style={size}>
        <Svg {...size} viewBox={`${left} ${H - down} ${across} ${down}`}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              {RISE.map(([at, much]) => <Stop key={at} offset={at} stopColor="#fff" stopOpacity={much} />)}
            </LinearGradient>
            <Mask id={`${id}-mask`} x={left} y={H - down} width={across} height={down} maskUnits="userSpaceOnUse">
              <Rect x={left} y={H - down} width={across} height={down} fill={`url(#${id})`} />
            </Mask>
          </Defs>
          <G mask={`url(#${id}-mask)`}>
            <Place checkIn={props.checkIn} palette={props.palette ?? screen} whole />
          </G>
        </Svg>
      </View>
    );
  }
  return (
    <View aria-hidden pointerEvents="none" style={[size, section !== null && styles.edge]}>
      <Svg {...size} viewBox={`0 0 ${W} ${H}`} {...(section ? { preserveAspectRatio: 'xMaxYMax slice' } : null)}>
        <Place checkIn={props.checkIn} palette={props.palette ?? screen} section={section} />
      </Svg>
    </View>
  );
});

/** Where the light stands. The sun crosses from five to nine in the evening, and the moon has the rest. */
function lightOf(c: Painted): { x: number; y: number } {
  const minutes = minutesOf(new Date(c.createdAt));
  const night = momentOf(minutes, c.allDay) === 'moon';
  const along = c.allDay ? 0.5 : night ? ((minutes - 21 * 60 + 1440) % 1440) / (8 * 60) : (minutes - 5 * 60) / (16 * 60);
  return { x: 17 + 66 * along, y: 38 - 18 * Math.sin(Math.PI * along) };
}

/** What is painted, in a box of 100 by 64, for a drawing that has more in it. */
export function Place({ checkIn: c, palette: p, section = null, whole = false }: { checkIn: Painted; palette: Palette; section?: string | null; /** To its corners. Otherwise it is a dome. */ whole?: boolean }) {
  const id = useId().replace(/\W/g, '');
  const dark = p.scheme === 'dark';
  const tone = (color: string) => (section ? underInk(color, section, p) : color);
  const minutes = minutesOf(new Date(c.createdAt));
  const moment = momentOf(minutes, c.allDay);
  const hour: Hour = moment === 'day' ? 'sun' : moment;
  const place = PLACES[hour];
  const night = hour === 'moon';
  const seed = seedOf(c.id);
  const key = feelingsOf(c).join();

  const { x: lx, y: ly } = lightOf(c);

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
      const r = 11 + (farthest - 11) * ((k + 1) / count) ** 1.08;
      // Not quite circles, as a brush would go around.
      const points = Array.from({ length: 14 }, (_, n) => {
        const a = (n / 14) * 2 * Math.PI;
        const q = r * (1 + 0.035 * Math.sin(3 * a + 7 * pickOf(seed, 20 + k)) + 0.02 * Math.sin(5 * a + k));
        return [lx + q * Math.cos(a), ly + q * Math.sin(a)] as const;
      });
      return { color, d: closed(points) };
    }).reverse();
  }, [key, place, lx, ly, night, hour, dark, seed]);

  const land = useMemo(() => {
    const set = LANDS[seed % LANDS.length];
    const y = (i: number, x: number) => {
      const [base, a, la, b, lb] = set[i];
      const turn = 6.28 * pickOf(seed, i + 1);
      return H * base + 0.72 * (a * Math.sin((6.28 * x) / la + turn) + b * Math.sin((6.28 * x) / lb + turn * 2));
    };
    const line = (i: number, down: number) => {
      let d = `M-2 ${(y(i, -2) + down).toFixed(1)}`;
      for (let x = 1; x <= 102; x += 3) d += `L${x} ${(y(i, x) + down).toFixed(1)}`;
      return `${d}V${H + 2}H-2Z`;
    };
    return { y, lines: [0, 1, 2].map((i) => [line(i, 0), line(i, 0.9 + 0.5 * i * U)] as const) };
  }, [seed]);

  const hills = place.hills.map((h) => landOf(h, p, 0.2));
  const tones = toned(tonesOf(place.hills[2], p, night), tone);
  const farTones = toned(tonesOf(mix(place.hills[1], place.hills[2], 0.5), p, night), tone);
  // The big tree keeps clear of the light, and the small ones of the big one.
  const left = pickOf(seed, 7);
  const treeX = lx > 50 ? 16 + 22 * left : 62 + 22 * left;
  const others = pickOf(seed, 8);
  const farX = treeX > 50 ? 12 + 26 * others : 60 + 26 * others;
  const kind = seed % 5;
  const put = (x: number, i: number, size: number) => `translate(${x.toFixed(1)} ${(land.y(i, x) + 0.6).toFixed(1)}) scale(${(size * U).toFixed(2)})`;
  const high = (n: number) => 7 + 14 * pickOf(seed, n);

  // Whole inside the dome. Half over its edge, a pale cloud looks like a piece missing.
  const cloudX = Math.max(26, Math.min(74, lx > 50 ? lx - 34 : lx + 34));
  const cloudY = Math.max(13, high(9));

  const fade = (way: 'out' | 'across') => (section ? `url(#${id}-${way}-mask)` : undefined);

  return (
    <>
      <Defs>
        {section ? (
          <>
            <RadialGradient id={`${id}-out`} cx="0.95" cy="1" r="1" fx="0.95" fy="1">
              {SKY.map(([at, much]) => <Stop key={at} offset={at} stopColor="#fff" stopOpacity={much} />)}
            </RadialGradient>
            <LinearGradient id={`${id}-across`} x1="0" y1="0" x2="1" y2="0">
              {LAND.map(([at, much]) => <Stop key={at} offset={at} stopColor="#fff" stopOpacity={much} />)}
            </LinearGradient>
            {(['out', 'across'] as const).map((way) => (
              <Mask key={way} id={`${id}-${way}-mask`} x="0" y="0" width={W} height={H} maskUnits="userSpaceOnUse">
                <Rect width={W} height={H} fill={`url(#${id}-${way})`} />
              </Mask>
            ))}
          </>
        ) : whole ? null : (
          <ClipPath id={`${id}-in`}>
            <Path d={`M0 ${H - 5}V50C0 20 22 0 50 0S100 20 100 50V${H - 5}Q100 ${H} 95 ${H}H5Q0 ${H} 0 ${H - 5}Z`} />
          </ClipPath>
        )}
      </Defs>
      <G clipPath={section || whole ? undefined : `url(#${id}-in)`}>
        <G mask={fade('out')}>
          <Rect width={W} height={H} fill={tone(rings[0].color)} />
          {rings.slice(1).map((r, i) => (
            <Path key={i} d={r.d} fill={tone(r.color)} />
          ))}
        </G>
        <G mask={fade('across')}>
          {night
            ? Array.from({ length: 15 }, (_, n) => (
                <Circle key={n} cx={6 + 88 * pickOf(seed, 40 + n)} cy={H * 0.06 + H * 0.42 * pickOf(seed, 60 + n)} r={0.42 * (0.75 + 0.6 * pickOf(seed, 80 + n))} fill={tone('#fff6df')} />
              ))
            : null}
          <G transform={`translate(${lx.toFixed(1)} ${ly.toFixed(1)})`}>
            <Light of={place.light.map(tone)} r={5.2} moon={night} seas={tone('#d9cba6')} />
          </G>
          {hour === 'sun' ? (
            <G transform={`translate(${cloudX.toFixed(1)} ${cloudY.toFixed(1)}) scale(${(0.72 * U).toFixed(2)})`}>
              <Cloud color={tone(dark ? '#a9b7bd' : '#fffaf0')} lit={tone(dark ? '#c3ced2' : '#ffffff')} />
            </G>
          ) : hour === 'sunrise' ? (
            <G transform={`translate(${(lx + 34).toFixed(1)} ${(high(9) + 4).toFixed(1)}) scale(0.5)`}>
              <Birds color={tone(dark ? '#e9d5c8' : '#6f5a60')} />
            </G>
          ) : null}
          {[0, 1, 2].map((i) => (
            <G key={i}>
              <Path d={land.lines[i][0]} fill={tone(litOf(hills[i], hour, p))} />
              <Path d={land.lines[i][1]} fill={tone(hills[i])} />
              {i === 1 && kind !== 0
                ? (kind < 3 ? [0, 4.6 * U, 9 * U] : [0]).map((dx, n) => (
                    <G key={n} transform={put(farX + dx, 1, [0.62, 0.8, 0.56][n])}>{kind < 4 ? <Poplar tones={farTones} /> : <Bush tones={farTones} />}</G>
                  ))
                : null}
              {i === 2 && kind !== 3 ? (
                <G transform={put(treeX, 2, 0.95)}>
                  <OldTree tones={tones} flip={lx < treeX} />
                </G>
              ) : null}
            </G>
          ))}
        </G>
      </G>
    </>
  );
}

const toned = <T extends Record<string, string>>(tones: T, tone: (color: string) => string) =>
  Object.fromEntries(Object.entries(tones).map(([part, color]) => [part, tone(color)])) as T;

const styles = StyleSheet.create({ edge: { position: 'absolute', right: 0, bottom: 0 } });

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
