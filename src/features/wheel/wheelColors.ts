import { FAMILIES, SENSATIONS, familyOf } from '../../domain/vocabulary';
import type { Palette } from '../../theme';
import { mix } from '../../ui/dayColor';

// The wheel's color. Every feeling takes its color from where it sits on the dial, so neighbors
// meet without an edge. The ring for the body has a spectrum of its own, which says where a word is
// on the rim and nothing about what was felt.

/** Hues at the middle of each family, clockwise from the top, unwrapped so they only ever go down. */
const HUES = FAMILIES.reduce<number[]>((out, f) => {
  const last = out[out.length - 1];
  return [...out, last === undefined ? f.hue : last - ((((last - f.hue) % 360) + 360) % 360)];
}, []);
const STEP = 360 / FAMILIES.length;

const wrapHue = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

function hueAt(angle: number): number {
  const u = (((90 - angle) % 360) + 360) % 360; // clockwise from the top
  const i = Math.floor(u / STEP);
  const next = i + 1 < HUES.length ? HUES[i + 1] : HUES[0] - 360;
  const h = HUES[i] + (next - HUES[i]) * ((u - i * STEP) / STEP);
  return ((h % 360) + 360) % 360;
}

/** OKLCH (L 0 to 1, C, hue in degrees) to sRGB hex, which is all react-native-svg can read. */
function oklchToHex(L: number, C: number, hue: number): string {
  const h = (hue * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channel = (v: number) => {
    const on = v <= 0 ? 0 : v >= 1 ? 1 : v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    return Math.round(on * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)}${channel(
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
  )}${channel(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)}`;
}

/** How much of a yellow a hue is, 0 to 1. Yellows only look yellow when light; darker they turn mustard. */
const yellowness = (h: number) => Math.exp(-Math.pow(wrapHue(h - 95) / 32, 2));

/** Pastels, a step deeper with each ring out from the hub. The last is for dots and squares on other pages. */
const PASTEL = {
  family: { l: 0.875, c: 0.072 },
  feeling: { l: 0.815, c: 0.098 },
  mark: { l: 0.725, c: 0.132 },
} as const;

/** A wedge of color. A picked one goes a little deeper than its ring. */
export function colorAt(angle: number, ring: 'family' | 'feeling', picked = false): string {
  const h = hueAt(angle);
  const { l, c } = PASTEL[ring];
  const lift = 0.05 * yellowness(h);
  return picked ? oklchToHex(l + lift - 0.03, c + 0.015, h) : oklchToHex(l + lift, c, h);
}

/**
 * Hues around the rim, clockwise from the top: chest, stomach, arms, the whole body, face, breath. As
 * full as the feelings' spectrum, and at every place about as far as a color can be from the feelings
 * next to it, so no sensation looks like it belongs to one.
 */
const RIM: readonly (readonly [turn: number, hue: number])[] = [
  [-22, 315], [22, 256], [73, 205], [118, 160], [150, 125], [185, 95], [215, 70], [250, 45], [292, 10], [338, -45], [382, -104],
];

/** The hue of a place on the rim, by its turn from the top. It only ever goes down, like the feelings'. */
function rimHue(turn: number): number {
  const next = RIM.findIndex(([at]) => at > turn);
  const [[a, from], [b, to]] = [RIM[next - 1], RIM[next]];
  return (((from + ((to - from) * (turn - a)) / (b - a)) % 360) + 360) % 360;
}

/** The wedge of one sensation, a step deeper where it is picked. */
export function bodyColor(index: number, palette: Pick<Palette, 'scheme' | 'bg'>, picked = false): string {
  const h = rimHue((index * 360) / SENSATIONS.length);
  const lift = 0.05 * yellowness(h);
  if (picked) return oklchToHex(0.74 + lift, 0.125, h);
  const color = oklchToHex(0.8 + lift, 0.094, h);
  return palette.scheme === 'dark' ? mix(palette.bg, color, 0.93) : color;
}

const marks = new Map<string, string>();

/** One color for a family, a touch deeper than the wheel, for dots and the calendar. */
export function familyColor(id: string): string | null {
  const i = FAMILIES.findIndex((f) => f.id === id);
  if (i < 0) return null;
  let color = marks.get(id);
  if (!color) {
    const h = hueAt(90 - i * STEP);
    color = oklchToHex(PASTEL.mark.l + 0.05 * yellowness(h), PASTEL.mark.c, h);
    marks.set(id, color);
  }
  return color;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const LABEL_LIGHT = '#ffffff';
const LABEL_DARK = '#1c1a18';

/** White or ink, whichever stands out more on this color. */
export function labelColorOn(fill: string): string {
  const L = luminance(fill);
  return 1.05 / (L + 0.05) >= (L + 0.05) / (luminance(LABEL_DARK) + 0.05) ? LABEL_LIGHT : LABEL_DARK;
}

/** The color of a feeling anywhere outside the wheel: its family's. Null for one this version does not know. */
export function feelingColor(id: string): string | null {
  const family = familyOf(id);
  return family ? familyColor(family.id) : null;
}
