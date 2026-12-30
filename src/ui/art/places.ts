// The times of day as places. The hills and the lights are the ones in the round pictures of TimeMark.
import type { Palette } from '../../theme';
import type { Moment } from '../TimeMark';
import { mix } from '../dayColor';

export type Hour = Exclude<Moment, 'day'>;

type Place = {
  /** The air at the horizon and higher up, on light paper and on dark. */
  air: { light: readonly [string, string]; dark: readonly [string, string] };
  sky: string;
  hills: readonly [far: string, middle: string, near: string];
  /** The light, from its widest ring to its middle. */
  light: readonly string[];
};

export const PLACES: Record<Hour, Place> = {
  sunrise: { air: { light: ['#fbd3b6', '#fde3d3'], dark: ['#84505f', '#4a3a50'] }, sky: '#fddfca', hills: ['#a6bfda', '#80b0ba', '#5f9a8a'], light: ['#ffdcae', '#ffd095', '#ffb85c'] },
  sun: { air: { light: ['#aed9ef', '#cfe8f4'], dark: ['#2f667d', '#25475a'] }, sky: '#aed9ef', hills: ['#92c4d0', '#9cc8a2', '#7bad80'], light: ['#f6ebc0', '#ffc766'] },
  dusk: { air: { light: ['#f3b3a0', '#dfc0de'], dark: ['#97515c', '#4f3a63'] }, sky: '#e8b6bd', hills: ['#ab94c2', '#7f7aa8', '#58668c'], light: ['#f8cba6', '#f7ae83', '#ee8a66'] },
  moon: { air: { light: ['#7f89b8', '#b4bbdb'], dark: ['#3a4679', '#262e52'] }, sky: '#6b759f', hills: ['#566686', '#41576f', '#2b4a5e'], light: ['#868db4', '#f1e6c4'] },
};

/** Land as it looks under this appearance. At night on dark paper it keeps its color and loses its light. */
export const landOf = (color: string, p: Palette, less = 0.4) => (p.scheme === 'dark' ? mix(color, '#17202c', less) : color);

/** The side of a hill the light falls on: its own color, warmer and paler. */
export const litOf = (hill: string, hour: Hour, p: Palette) => mix(hill, { sunrise: '#fff0da', sun: '#fdf6d2', dusk: '#ffd9cb', moon: '#cdd5f0' }[hour], (hour === 'moon' ? 0.2 : 0.38) * (p.scheme === 'dark' ? 0.55 : 1));

/** The same number for the same text, always. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  return (Math.imul(h, 2246822519) ^ (h >>> 13)) >>> 0;
}
/** The nth choice that a seed makes, from 0 up to 1. */
export const pickOf = (seed: number, n: number) => ((Math.imul(seed ^ (n * 0x9e3779b9), 2654435761) >>> 0) % 4096) / 4096;
