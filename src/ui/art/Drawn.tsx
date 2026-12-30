// The few things the pictures draw more than once. Flat shapes in two or three tones, like the round skies.
import React from 'react';
import { Circle, G, Path } from 'react-native-svg';
import type { Palette } from '../../theme';
import { mix } from '../dayColor';
import { landOf } from './places';

type Tones = { trunk: string; shade: string; leaf: string; lit: string };

/** Leaves take their color from the land they stand on. `lit` is the side toward the light. */
export function tonesOf(near: string, p: Palette, night: boolean): Tones {
  const land = landOf(near, p);
  return {
    trunk: mix(land, night ? '#14202c' : '#5a3b2a', night ? 0.6 : 0.78),
    shade: mix(land, '#16323a', night ? 0.5 : 0.42),
    leaf: mix(land, '#1d4a42', night ? 0.24 : 0.2),
    lit: mix(land, night ? '#c9d2ea' : '#f7e9b0', night ? 0.24 : 0.34),
  };
}

/** An old tree the wind has leaned on. Its foot is at 0,0 and it is about 36 tall. */
export function OldTree({ tones: c, flip }: { tones: Tones; flip?: boolean }) {
  return (
    <G transform={flip ? 'scale(-1 1)' : undefined}>
      <Path d="M-3.4 1.4C-2 -1 -1.9 -6 -2.5 -10.6C-3.4 -13.4 -6 -15.6 -8.6 -17.4L-7.4 -18.8C-5 -17.6 -2.8 -16 -1.2 -14.2C-0.9 -17.6 -0.3 -21 0.8 -24L2.6 -23.6C1.7 -20 1.5 -16.8 1.7 -13.6C3.6 -15.8 5.8 -17.4 8.4 -18.6L9.2 -17.2C6.2 -15 3.6 -12.2 2.5 -8.8C2 -5 2.7 -1.4 4.4 1.4Z" fill={c.trunk} />
      <Path d="M-14.6 -17.6C-17.4 -19.8 -16.8 -24.4 -13.4 -25.4C-13.6 -29.6 -9.4 -32.2 -6 -30.4C-4 -34.6 2.2 -35.8 5.2 -32.2C9.2 -33.4 13.2 -30.2 12.6 -26.2C16.4 -25 17 -19.8 13.8 -17.8C11 -15.8 7.6 -16.4 5.6 -18.2C3 -16.6 -0.6 -16.8 -2.6 -18.6C-5.6 -15.8 -11 -15.2 -14.6 -17.6Z" fill={c.shade} />
      <Path d="M-14.8 -20.6C-15.6 -23 -14.4 -25 -12 -25.6C-12 -29 -8.8 -31 -5.8 -29.6C-3.8 -33.4 1.6 -34.4 4.4 -31.2C7.6 -31.8 10.4 -29.8 10.4 -26.8C8.6 -24.8 5.4 -24.8 3.6 -23C1 -24 -2 -23.2 -3.4 -21C-6.8 -22.4 -10.6 -18.4 -14.8 -20.6Z" fill={c.leaf} />
      <Path d="M-11 -26C-10.4 -28.8 -8 -30 -5.6 -29.2C-3.8 -32.6 0.6 -33.6 3.2 -31C0.8 -31 -1 -29.4 -2.2 -27.4C-5 -28.2 -7.4 -27.6 -8.8 -25.4C-9.6 -26 -10.2 -26.2 -11 -26Z" fill={c.lit} />
    </G>
  );
}

/** A slim tree far away, about 20 tall. */
export const Poplar = ({ tones: c }: { tones: Tones }) => (
  <>
    <Path d="M-0.7 1L-0.4 -5H0.5L0.8 1Z" fill={c.trunk} />
    <Path d="M0.3 -20.4C3.6 -16 4.8 -10 3.4 -5.4C2.2 -2.4 -1.8 -2.2 -3 -5C-4.6 -9.4 -3 -16 0.3 -20.4Z" fill={c.shade} />
    <Path d="M0.3 -20.4C1.4 -15.4 1 -9 -1.4 -3.8C-2.2 -4 -2.8 -4.4 -3 -5C-4.6 -9.4 -3 -16 0.3 -20.4Z" fill={c.leaf} />
  </>
);

export const Bush = ({ tones: c }: { tones: Tones }) => (
  <>
    <Path d="M-6.4 0.8C-8 -2 -5.8 -5 -3 -4.6C-2 -7.4 2.4 -7.6 3.4 -4.8C6.2 -5 7.6 -1.8 6 0.8Z" fill={c.shade} />
    <Path d="M-6.2 -1.4C-6 -3.8 -4.6 -4.8 -3 -4.6C-2 -7.4 2.4 -7.6 3.4 -4.8C1 -4.6 -0.6 -3.6 -1.6 -2C-3 -2.6 -4.8 -2.4 -6.2 -1.4Z" fill={c.leaf} />
  </>
);

/** Blades of grass, leaning a little apart. */
export const Grass = ({ color }: { color: string }) => <Path d="M-3 0.6C-3 -1.4 -3.6 -3 -4.6 -4.2M-0.4 0.6C-0.2 -2 -0.4 -4 -0.8 -5.8M2 0.6C2.2 -1.2 3 -2.8 4.2 -3.8" fill="none" stroke={color} strokeWidth={0.9} strokeLinecap="round" />;

/** Three birds a long way off. */
export const Birds = ({ color }: { color: string }) => (
  <Path d="M-11 1C-9.6 -1.6 -7.4 -1.6 -6 0.4C-4.8 -1.8 -2.6 -2 -1 0M2 -6C3 -7.8 4.8 -7.8 5.8 -6.4C6.8 -8 8.4 -8 9.6 -6.6M8 2.4C8.8 1 10.2 1 11 2.2C11.8 0.8 13.2 0.8 14 1.8" fill="none" stroke={color} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
);

/** A small cloud with a flat floor, 34 wide. */
export const Cloud = ({ color, lit }: { color: string; lit: string }) => (
  <>
    <Path d="M-15 0C-18.6 -0.4 -18.4 -5.6 -14.2 -5.8C-13.4 -10.4 -7 -11.4 -4.6 -7.8C-2 -13 6.4 -12.4 7.4 -7C11 -8.6 14.6 -6.4 14 -3.4C17.4 -3.2 17.6 -0.2 14.6 0Z" fill={color} />
    <Path d="M-14.2 -5.8C-13.4 -10.4 -7 -11.4 -4.6 -7.8C-2 -13 6.4 -12.4 7.4 -7C4 -8.4 0.6 -7 -1 -4.4C-4.4 -6.4 -8.8 -5.6 -10.6 -3C-11.6 -4.6 -12.8 -5.4 -14.2 -5.8Z" fill={lit} />
  </>
);

/** A long evening cloud, 60 wide, thin at both ends. */
export const Streak = ({ color }: { color: string }) => <Path d="M-30 0.4C-20 -1.8 -10 -1.4 -2 -2.6C8 -3.6 18 -1.4 30 -0.8C20 0.8 10 0.6 2 1.6C-8 2.6 -18 1.2 -30 0.4Z" fill={color} />;

/** The sun as rings of its own light, or the moon with its halo and its two pale seas. */
export function Light({ of, r, moon, seas = '#d9cba6' }: { of: readonly string[]; r: number; moon?: boolean; seas?: string }) {
  const widest = of.length === 3 ? 2.35 : 1.5;
  return (
    <>
      {of.map((fill, i) => (
        <Circle key={fill} r={r * (widest - ((widest - 1) * i) / (of.length - 1))} fill={fill} fillOpacity={i === of.length - 1 ? 1 : of.length === 3 ? 0.8 : 0.75} />
      ))}
      {moon ? (
        <Path
          transform={`scale(${r / 16})`}
          d="M-7.6 -5.4C-5.4 -8.6 -0.6 -8.2 0.2 -5C0.8 -2.4 -2.4 -1.6 -3.6 0.2C-4.8 1.8 -7.6 0.8 -8.4 -1.2C-8.9 -2.6 -8.6 -4.2 -7.6 -5.4ZM3.6 3.2C5.6 1.6 8.8 2.8 8.4 5.2C8 7.6 4.8 8.6 3 7.2C1.6 6.2 2 4.4 3.6 3.2Z"
          fill={seas}
          fillOpacity={0.55}
        />
      ) : null}
    </>
  );
}
