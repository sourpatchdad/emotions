import React, { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import {
  AccessibilityActionEvent,
  Animated,
  GestureResponderEvent,
  PanResponder,
  PanResponderGestureState,
  PixelRatio,
  Platform,
  View,
  type ViewStyle,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Stop,
  Text as SvgText,
  TextPath,
} from 'react-native-svg';
import { labelFloor, planLabel, readsAlongRadius, visibleArc as arcOnScreen, type LabelPlan } from './wheelLabels';
import { RINGS, SETTLE, inView, mixHex, mixLabel, mixRadii, mixScene, mixWedge, near, openUp, type Scene, type Wedge } from './wheelScene';
import { useReduceMotion } from '../../ui/useReduceMotion';
import type { Emotion } from '../../domain/vocabulary/emotions';
import type { Direction, Ring, Selections, Stage } from '../../domain/types';
import type { Palette } from '../../theme';

const HUB_BASE_R = 128;

// ---------- Geometry ----------
// The wheel is a full circle whose center sits on the bottom edge of the
// visible window, so only the top half shows. The viewBox frames the top
// VB_HEIGHT units above the center; rings may extend past it (overflow is
// visible) toward the panel above.

const VB_W = 375;
const VB_H = 780;
const CX = VB_W / 2;
const CY = VB_H; // center sits at the bottom edge
const VB_X = 0;
const VB_HEIGHT = 470; // the largest outer radius (464) plus room for its stroke
const VB_Y_TOP = CY - VB_HEIGHT;
const ARC_START = 0; // math convention: 0 deg points right, angles grow counterclockwise
const ARC_END = 360;
const ARC_SPAN = ARC_END - ARC_START;

type RingLayout = Record<Ring, [number, number]>;

// State -> ring sizes. The ring being chosen opens up and core names draw in. A ring of feelings or
// body signals is never less than 109 deep: that is what the longest name needs to go on reading
// along the radius once its wedge is picked, the way it did before.
export function getRingLayout(stage: Stage, direction: Direction): RingLayout {
  if (stage === 'done') return { core: [99, 150], nuance: [161, 273], symptom: [284, 393] };
  if (direction === 'inside-out') {
    if (stage === 'nuance') return { core: [99, 160], nuance: [173, 397], symptom: [420, 464] };
    if (stage === 'symptom') return { core: [99, 147], nuance: [157, 269], symptom: [281, 464] };
  } else {
    if (stage === 'symptom') return { core: [99, 182], nuance: [193, 305], symptom: [318, 464] };
    if (stage === 'nuance') return { core: [99, 154], nuance: [165, 344], symptom: [355, 464] };
  }
  return { core: [99, 221], nuance: [232, 344], symptom: [355, 464] };
}

// ---------- Color ----------
// Continuous spectrum mapped across the full circle. Each segment computes
// its color from the *angular* center, not from its category. Adjacent
// segments share an edge angle so colors meet smoothly (no hard breaks).

// Core emotions sit every 60 degrees clockwise from the top: Joy at 90, then
// Anger, Surprise, Fear, Sadness, Disgust. Their OKLCH hues run yellow, red,
// pink, purple, blue, green, and the loop closes back on Joy's yellow through
// yellow-green. Hues are unwrapped (decreasing past 0) so interpolation always
// goes the short way between neighbors.
const CORE_HUES = [75, 25, -10, -65, -125, -205, -285];

function wrapHue(d: number): number {
  return ((((d + 180) % 360) + 360) % 360) - 180;
}

function hueAt(angle: number): number {
  // u is the clockwise distance from the top, in degrees [0, 360).
  const u = (((90 - angle) % 360) + 360) % 360;
  const i = Math.floor(u / 60);
  const t = (u - i * 60) / 60;
  const h = CORE_HUES[i] + (CORE_HUES[i + 1] - CORE_HUES[i]) * t;
  return ((h % 360) + 360) % 360;
}

// OKLCH (L in [0..1], C, hueDeg) → sRGB hex. react-native-svg cannot parse
// the CSS `oklch()` string from the web version, so we convert.
function oklchToHex(L: number, C: number, hueDeg: number): string {
  const h = (hueDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const lRgb = l_ * l_ * l_;
  const mRgb = m_ * m_ * m_;
  const sRgb = s_ * s_ * s_;
  let R = 4.0767416621 * lRgb - 3.3077115913 * mRgb + 0.2309699292 * sRgb;
  let G2 = -1.2684380046 * lRgb + 2.6097574011 * mRgb - 0.3413193965 * sRgb;
  let B = -0.0041960863 * lRgb - 0.7034186147 * mRgb + 1.7076147010 * sRgb;
  const toSrgb = (v: number) => {
    if (v <= 0) return 0;
    if (v >= 1) return 1;
    return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  };
  R = toSrgb(R);
  G2 = toSrgb(G2);
  B = toSrgb(B);
  const toHex = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0');
  return `#${toHex(R)}${toHex(G2)}${toHex(B)}`;
}

/** How much of a yellow a hue is, 0 to 1. Yellows only look yellow when light; darker they turn mustard. */
const yellowness = (h: number) => Math.exp(-Math.pow(wrapHue(h - 95) / 32, 2));

/** Pastels, a step deeper with each ring out from the hub. */
const PASTEL: Record<Ring, { l: number; c: number }> = {
  core: { l: 0.875, c: 0.072 },
  nuance: { l: 0.815, c: 0.098 },
  symptom: { l: 0.755, c: 0.122 },
};

/** A wedge of the wheel. A picked one goes a little deeper than its ring. */
export function colorAt(
  angle: number,
  ring: Ring,
  isSelected: boolean,
  isDimmed: boolean,
  scheme: 'light' | 'dark' = 'light',
): string {
  const h = hueAt(angle);
  // Dimmed segments recede into the ground, so they track the appearance.
  if (isDimmed) return scheme === 'dark' ? oklchToHex(0.3, 0.02, h) : oklchToHex(0.95, 0.015, h);
  const { l, c } = PASTEL[ring];
  const lift = 0.05 * yellowness(h);
  return isSelected ? oklchToHex(l + lift - 0.03, c + 0.015, h) : oklchToHex(l + lift, c, h);
}

/** The same hue a touch deeper than the outer ring, for dots, day rings and every other page. */
export function markColor(angle: number): string {
  const h = hueAt(angle);
  const { l, c } = PASTEL.symptom;
  return oklchToHex(l + 0.05 * yellowness(h) - 0.03, c + 0.01, h);
}

function luminance(hex: string): number {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = v.map((c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

const LABEL_LIGHT = '#ffffff';
const LABEL_DARK = '#1c1a18';

/** Pick whichever label color has more contrast against the segment fill. */
export function labelColorOn(fillHex: string): string {
  const L = luminance(fillHex);
  const vsWhite = 1.05 / (L + 0.05);
  const vsInk = (L + 0.05) / (luminance(LABEL_DARK) + 0.05);
  return vsWhite >= vsInk ? LABEL_LIGHT : LABEL_DARK;
}

// ---------- SVG helpers ----------

function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}

function wedgePath(rIn: number, rOut: number, aStart: number, aEnd: number): string {
  if (aEnd - aStart >= 359.99) {
    // A full annulus: an arc whose start and end coincide draws nothing, so
    // trace each circle as two half arcs, the inner one in reverse.
    const o1 = polar(CX, CY, rOut, 0);
    const o2 = polar(CX, CY, rOut, 180);
    const i1 = polar(CX, CY, rIn, 0);
    const i2 = polar(CX, CY, rIn, 180);
    return (
      `M ${o1.x},${o1.y} A ${rOut},${rOut} 0 1 0 ${o2.x},${o2.y} A ${rOut},${rOut} 0 1 0 ${o1.x},${o1.y} Z` +
      ` M ${i1.x},${i1.y} A ${rIn},${rIn} 0 1 1 ${i2.x},${i2.y} A ${rIn},${rIn} 0 1 1 ${i1.x},${i1.y} Z`
    );
  }
  const p1 = polar(CX, CY, rIn, aStart);
  const p2 = polar(CX, CY, rOut, aStart);
  const p3 = polar(CX, CY, rOut, aEnd);
  const p4 = polar(CX, CY, rIn, aEnd);
  const large = aEnd - aStart > 180 ? 1 : 0;
  return (
    `M ${p1.x},${p1.y}` +
    ` L ${p2.x},${p2.y}` +
    ` A ${rOut},${rOut} 0 ${large} 0 ${p3.x},${p3.y}` +
    ` L ${p4.x},${p4.y}` +
    ` A ${rIn},${rIn}  0 ${large} 1 ${p1.x},${p1.y} Z`
  );
}

// Path along the centerline of a wedge (used as a textPath target).
// Goes from aEnd -> aStart along the upper arc so text reads outward-correctly.
function labelArcPath(r: number, aStart: number, aEnd: number): string {
  const p1 = polar(CX, CY, r, aStart);
  const p2 = polar(CX, CY, r, aEnd);
  return `M ${p2.x},${p2.y} A ${r},${r} 0 0 1 ${p1.x},${p1.y}`;
}

// ---------- Segment data ----------

export type SegmentData = {
  /** Stable id path from src/data/emotions.ts, e.g. "joy.excited". */
  id: string;
  ring: Ring;
  idx: number;
  parent: number;
  globalIdx?: number;
  coreParent?: number;
  aStart: number;
  aEnd: number;
  identityAngle: number;
  name: string;
  blurb: string;
  datum: unknown;
};

export function buildSegments(emotions: Emotion[]): {
  core: SegmentData[];
  nuance: SegmentData[];
  symptom: SegmentData[];
} {
  const core: SegmentData[] = [];
  const nuance: SegmentData[] = [];
  const symptom: SegmentData[] = [];
  const CORE_COUNT = emotions.length; // 6
  const coreSpan = ARC_SPAN / CORE_COUNT;

  emotions.forEach((em, i) => {
    const center = (90 - i * coreSpan + ARC_SPAN) % ARC_SPAN;
    const aStart = center - coreSpan / 2 < ARC_START ? center - coreSpan / 2 + ARC_SPAN : center - coreSpan / 2;
    const aEnd = aStart + coreSpan;
    const idA = center;
    core.push({
      id: em.id,
      ring: 'core',
      idx: i,
      parent: -1,
      aStart,
      aEnd,
      identityAngle: idA,
      name: em.name,
      blurb: em.blurb,
      datum: em,
    });

    const nuanceCount = em.children.length;
    const nuanceSpan = coreSpan / nuanceCount;
    em.children.forEach((n, j) => {
      const naEnd = aEnd - j * nuanceSpan;
      const naStart = naEnd - nuanceSpan;
      const nIdA = (naStart + naEnd) / 2;
      nuance.push({
        id: n.id,
        ring: 'nuance',
        idx: j,
        parent: i,
        globalIdx: nuance.length,
        aStart: naStart,
        aEnd: naEnd,
        identityAngle: nIdA,
        name: n.name,
        blurb: n.blurb,
        datum: n,
      });

      const symCount = n.symptoms.length;
      const symSpan = nuanceSpan / symCount;
      n.symptoms.forEach((s, k) => {
        const saEnd = naEnd - k * symSpan;
        const saStart = saEnd - symSpan;
        const sIdA = (saStart + saEnd) / 2;
        symptom.push({
          id: s.id,
          ring: 'symptom',
          idx: k,
          parent: nuance.length - 1,
          coreParent: i,
          globalIdx: symptom.length,
          aStart: saStart,
          aEnd: saEnd,
          identityAngle: sIdA,
          name: s.name,
          blurb: s.blurb,
          datum: s,
        });
      });
    });
  });

  return { core, nuance, symptom };
}

/**
 * A wheel that stays free while several feelings are picked on it. Every ring can be tapped, the
 * rings keep their size and nothing is pulled to the top. It turns by itself only to bring the
 * next choices into view.
 */
export type FreeWheel = {
  /** What a screen reader moves through. */
  choices: { ring: Ring; items: SegmentData[] };
  picked: (ring: Ring, seg: SegmentData) => boolean;
  opacity: (ring: Ring, seg: SegmentData) => number;
};

export interface EmotionWheelProps {
  /** Emotion tree already resolved to the display language. */
  emotions: Emotion[];
  palette: Palette;
  layout: WheelLayout;
  direction: Direction;
  selections: Selections;
  stage: Stage;
  /** Set with empty `selections` and the first stage, to pick several feelings on one wheel. */
  free?: FreeWheel;
  onPick: (ring: Ring, seg: SegmentData) => void;
  onDeselect: (ring: Ring) => void;
  /**
   * A segment to describe without picking it: one a finger holds, or one a screen reader moves to.
   * Null when the next touch lets a held one go.
   */
  onHover: (ring: Ring, seg: SegmentData | null) => void;
  /** Whether a held word stays described after the finger lifts, until the next touch. Default true. */
  holdStays?: boolean;
  /** False once the screen has let go of the words, so the outline goes with them. */
  describing?: boolean;
  a11y: {
    label: string;
    hint: string;
    value: (ring: Ring, name: string, item: SegmentData) => string;
  };
}

export type WheelLayout = {
  /** Screen points. The wheel is centered and may run off both side edges. */
  width: number;
  height: number;
  /** Screen points per viewBox unit. */
  scale: number;
};

/**
 * Fit the wheel window to the space left under the panel. The window always
 * holds the full outer ring (VB_HEIGHT units tall), so nothing overflows onto
 * the panel; on tall phones the wheel grows past the side edges, on short ones
 * it shrinks so the panel keeps room for its text.
 */
/**
 * The wheel's size for a window. The panel above keeps up to 320pt; on short
 * phones it keeps 44% of the height and scrolls, so the wheel stays big enough
 * for every label to fit at its floor size.
 */
export function wheelLayout(
  screenWidth: number,
  availableHeight: number,
  minPanel = Math.min(320, Math.round(availableHeight * 0.44)),
): WheelLayout {
  const width = Math.min(screenWidth, 560);
  const byWidth = (width / VB_W) * 1.1;
  const byHeight = (availableHeight - minPanel) / VB_HEIGHT;
  const scale = Math.max((width / VB_W) * 0.6, Math.min(byWidth, byHeight));
  return { width, height: VB_HEIGHT * scale, scale };
}

// A browser answers a long press by selecting text or opening a menu. On the wheel it asks what a
// word means.
const webHold =
  Platform.OS === 'web' ? ({ userSelect: 'none', WebkitTouchCallout: 'none' } as unknown as ViewStyle) : null;
const webNoMenu =
  Platform.OS === 'web' ? { onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault() } : null;

/** How long a still finger waits before the wheel says what the word under it means. */
const HOLD_MS = 380;

const NATIVE_DRIVER = Platform.OS !== 'web';

// Wheel labels use the UI face. Core names are a weight heavier.
const LABEL_FONT = 'Karla_400Regular';
const LABEL_FONT_STRONG = 'Karla_500Medium';

/** Signed shortest difference between two angles, in (-180, 180]. */
function wrap180(d: number): number {
  const x = ((((d + 180) % 360) + 360) % 360) - 180;
  return x === -180 ? 180 : x;
}

export default function EmotionWheel(props: EmotionWheelProps) {
  const { emotions, palette, direction, selections, stage, free, onHover } = props;
  const { width: screenWidth, height: wheelHeight, scale: wheelScale } = props.layout;
  // On the web every SVG shares the page's ids, and two wheels can be mounted at once.
  const wheelId = useId();
  const reduceMotion = useReduceMotion();
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  const segments = useMemo(() => buildSegments(emotions), [emotions]);
  // PanResponder is created once; read the latest props and size through refs.
  const propsRef = useRef(props);
  propsRef.current = props;
  const scaleRef = useRef(wheelScale);
  scaleRef.current = wheelScale;
  const activeRing: Ring | null = stage === 'done' ? null : (stage as Ring);

  // Rotation lives in an Animated value on the native driver. See "Rotation" below.
  const rot = useRef(new Animated.Value(0)).current;
  const rotRef = useRef(0);

  // ----- What is on the dial -----
  // Before anything is picked the wheel turns freely and every ring shows all
  // of its segments. Once something is picked the wheel is tethered: the
  // picked core is turned to the top and the ring being chosen spreads its
  // few options across the arc that is actually on screen, so nothing needs
  // spinning to be reached.

  const halfWidthUnits = screenWidth / 2 / wheelScale;
  const anySelected = selections.core != null || selections.nuance != null || selections.symptom != null;
  const targetLayout = getRingLayout(stage, direction);

  /** The on-screen arc [lo, hi] at radius r when the wheel is at rest at 0. */
  const visibleArc = (r: number) => arcOnScreen(r, halfWidthUnits);

  // Which core ends up at the top while tethered.
  const anchorCore: number | null = (() => {
    if (selections.core != null) return selections.core;
    if (selections.nuance != null) return segments.nuance[selections.nuance].parent;
    if (selections.symptom != null) return segments.symptom[selections.symptom].coreParent ?? null;
    return null;
  })();
  // The rotation that puts it there, by the short way from wherever the wheel is. The wheel is never
  // re-zeroed: what is on it is laid out around this angle instead, so nothing can jump.
  const tether = useRef<{ core: number | null; home: number }>({ core: null, home: 0 });
  if (tether.current.core !== anchorCore) {
    const middle = anchorCore == null ? 0 : (segments.core[anchorCore].aStart + segments.core[anchorCore].aEnd) / 2;
    tether.current = {
      core: anchorCore,
      home: anchorCore == null ? 0 : rotRef.current + wrap180(middle - 90 - rotRef.current),
    };
  }
  const home = tether.current.home;

  // Wheel labels prefer a size that follows the system text size, and never
  // go below a floor in screen points, whatever the wheel's scale.
  const fontScale = Math.min(PixelRatio.getFontScale(), 1.3);
  const LABEL_PT: Record<Ring, number> = { core: 16, nuance: 14, symptom: 12 };

  function ringOpacityFor(ringName: Ring): number {
    // Initial: every ring full, except that starting from the body the inner
    // rings step back to 0.6 so the outer ring is what asks to be touched.
    // Then the ring being chosen is full, the ring just chosen 0.85, the one
    // before 0.7 (pastels fade out sooner than full colors), untouched rings 0.6. Done: 0.75.
    if (stage === 'done') return 0.75;
    if (!anySelected) return direction === 'outside-in' && ringName !== 'symptom' ? 0.6 : 1;
    if (ringName === stage) return 1;
    const order: Ring[] = direction === 'inside-out' ? ['core', 'nuance', 'symptom'] : ['symptom', 'nuance', 'core'];
    const activeIdx = order.indexOf(stage as Ring);
    const ringIdx = order.indexOf(ringName);
    if (ringIdx < activeIdx) return activeIdx - ringIdx === 1 ? 0.85 : 0.7;
    return 0.6;
  }

  /** Where each wedge of a ring sits, and which ones are part of the dial. */
  function placesOf(ringName: Ring): { spans: [number, number][]; shown: (s: SegmentData) => boolean } {
    const all = segments[ringName];
    const { core: c, nuance: n, symptom: y } = selections;
    const open = (chosen: SegmentData[], [lo, hi]: [number, number]) =>
      openUp(
        all,
        [Math.min(...chosen.map((s) => s.aStart)), Math.max(...chosen.map((s) => s.aEnd))],
        [lo + home, hi + home],
      );
    /** A choice made: it closes into a full band around the hub. */
    const band = (i: number) => ({ spans: open([all[i]], [-90, 270]), shown: (s: SegmentData) => s === all[i] });
    const across = (r: Ring) => visibleArc((targetLayout[r][0] + targetLayout[r][1]) / 2);
    if (ringName === 'core') {
      if (c == null && n != null) return band(segments.nuance[n].parent);
    } else if (ringName === 'nuance') {
      if (n != null) return band(n);
      if (c != null) return { spans: open(all.filter((s) => s.parent === c), across('nuance')), shown: (s) => s.parent === c };
      if (y != null) return band(segments.symptom[y].parent);
    } else {
      if (y != null) return band(y);
      if (n != null) return { spans: open(all.filter((s) => s.parent === n), across('symptom')), shown: (s) => s.parent === n };
      // Not its turn yet: it opens along with the feelings, so each body signal stays over its own.
      if (c != null) return { spans: open(all.filter((s) => s.coreParent === c), across('nuance')), shown: () => true };
    }
    return { spans: all.map((s) => [s.aStart, s.aEnd]), shown: () => true };
  }

  function wedgesOf(ringName: Ring): Wedge[] {
    const all = segments[ringName];
    const { spans, shown } = placesOf(ringName);
    const [rIn, rOut] = targetLayout[ringName];
    const isActiveRing = activeRing === ringName;
    const ringOpacity = ringOpacityFor(ringName);
    // A free wheel labels every ring all the way round, so nothing turns into
    // view blank. Once tethered, the ring being chosen, the choices made and
    // small rings carry labels; the rest reads as color context.
    const ringLabeled = !anySelected || isActiveRing || all.filter(shown).length <= 8;
    return all.map((s, i) => {
      const [a0, a1] = spans[i];
      const on = shown(s);
      const isSelected = free ? free.picked(ringName, s) : selections[ringName] === i;
      const isDimmed = on && !isActiveRing && !isSelected && selections[ringName] != null;
      // Zoomed in, the picks behind keep their ring's color, so each step out is the deeper one.
      const fill = colorAt(s.identityAngle, ringName, isSelected && !!free, isDimmed, palette.scheme);
      const strength = free ? free.opacity(ringName, s) : ringName === 'core' && selections.core != null && !isSelected ? 0.3 : 1;
      const alpha = on ? ringOpacity * strength : 0;
      let label: LabelPlan | null = null;
      if (on && (ringLabeled || isSelected)) {
        // A band's name sits on the part of it that is on screen.
        const full = a1 - a0 >= 359;
        const [lo, hi] = full ? visibleArc((rIn + rOut) / 2).map((a) => a + home) : [a0, a1];
        label = planLabel({
          name: s.name,
          strong: ringName === 'core',
          rIn,
          rOut,
          aStart: lo,
          aEnd: hi,
          // Once tethered, the choices on offer and the choices made sit on
          // wide wedges, so they read at the core size.
          size: ((anySelected && (isActiveRing || isSelected) ? LABEL_PT.core : LABEL_PT[ringName]) * fontScale) / wheelScale,
          minSize: labelFloor(wheelScale) / wheelScale,
          radialOnly: readsAlongRadius(ringName),
        });
      }
      return {
        a0,
        a1,
        fill,
        alpha,
        shown: on ? 1 : 0,
        edge: isSelected ? 1 : 0,
        label,
        // Pick the label color against what the eye actually sees: the fill
        // faded by ring and segment opacity over the paper.
        labelColor: isDimmed ? palette.inkSoft : labelColorOn(mixHex(palette.bg, fill, alpha)),
        labelOn: label ? 1 : 0,
      };
    });
  }

  const scene = useMemo<Scene>(
    () => ({
      radii: targetLayout,
      hub: HUB_BASE_R * (stage === 'nuance' || stage === 'done' ? 0.75 : stage === 'symptom' ? 0.55 : 1),
      rings: { core: wedgesOf('core'), nuance: wedgesOf('nuance'), symptom: wedgesOf('symptom') },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [segments, stage, direction, selections, free, palette, wheelScale, screenWidth, fontScale, home],
  );

  // ----- From one look to the next -----
  // One clock moves everything a tap sets off: ring sizes, wedge edges, colors and words. It starts
  // from whatever is on screen, so a second tap mid-way simply bends the movement.

  const size = `${wheelScale} ${screenWidth} ${fontScale} ${palette.scheme}`;
  const flow = useRef({ source: scene, from: scene, to: scene, t: 1, turn: 0, size, segments });
  if (flow.current.source !== scene) {
    const f = flow.current;
    // A new phone size, language or appearance is not a movement.
    const jump = reduceMotion || f.size !== size || f.segments !== segments;
    const from = jump ? scene : mixScene(f.from, f.to, f.t);
    const to = jump ? scene : near(scene, from);
    flow.current = { source: scene, from: jump ? to : from, to, t: jump ? 1 : 0, turn: rotRef.current, size, segments };
  }

  const progress = useRef(new Animated.Value(1)).current;
  const [, setFrame] = useState(0);
  useEffect(() => {
    const sub = progress.addListener(({ value }) => {
      flow.current.t = Math.min(1, value);
      setFrame((n) => n + 1);
    });
    return () => {
      progress.stopAnimation();
      progress.removeListener(sub);
    };
  }, [progress]);

  useLayoutEffect(() => {
    if (anySelected) goHome();
    if (flow.current.t === 1) return;
    progress.setValue(0);
    Animated.spring(progress, {
      toValue: 1,
      ...SETTLE,
      restDisplacementThreshold: 0.002,
      restSpeedThreshold: 0.02,
      useNativeDriver: false,
    }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  /** The wedges of a ring that are part of the dial, where they are headed. */
  const contentsOf = (ringName: Ring): SegmentData[] =>
    segments[ringName].flatMap((s, i) => {
      const w = flow.current.to.rings[ringName][i];
      return w.shown ? [{ ...s, aStart: w.a0, aEnd: w.a1 }] : [];
    });

  // Refs for the gesture handlers, which are created once.
  const activeRingRef = useRef<Ring | null>(activeRing);
  const contentsOfRef = useRef(contentsOf);
  const segmentsRef = useRef(segments);
  const selectionsRef = useRef(selections);
  const tetheredRef = useRef(anySelected);
  activeRingRef.current = activeRing;
  contentsOfRef.current = contentsOf;
  segmentsRef.current = segments;
  selectionsRef.current = selections;
  tetheredRef.current = anySelected;

  // ----- Touch -----
  // The wedge under the finger darkens the moment it is touched, before the tap is decided.
  const [pressed, setPressed] = useState<string | null>(null);

  // ----- Rotation: a weighted dial with detents -----
  // Rotation lives in an Animated value on the native driver, so dragging,
  // coasting and settling never re-render React. Degrees, clockwise positive.

  const NATIVE = NATIVE_DRIVER;
  const runningRef = useRef<Animated.CompositeAnimation | null>(null);
  const lastTickRef = useRef<{ id: string | null; t: number }>({ id: null, t: 0 });

  /** The active-ring segment nearest the top for a rotation. */
  function detentAt(r: number): { seg: SegmentData; target: number } | null {
    const ring = activeRingRef.current;
    const items = ring ? contentsOfRef.current(ring) : [];
    let best: { seg: SegmentData; target: number } | null = null;
    let bestD = Infinity;
    for (const seg of items) {
      const c = (seg.aStart + seg.aEnd) / 2;
      const d = wrap180(c - 90 - r);
      if (Math.abs(d) < bestD) {
        bestD = Math.abs(d);
        best = { seg, target: r + d };
      }
    }
    return best;
  }

  // Haptic click each time a new segment passes under the top while the
  // wheel turns freely, like the detents of a physical dial.
  function tickAt(r: number) {
    if (tetheredRef.current || Platform.OS === 'web') return;
    const d = detentAt(r);
    const id = d ? `${d.seg.ring}-${d.seg.globalIdx ?? d.seg.idx}` : null;
    const now = Date.now();
    if (id && id !== lastTickRef.current.id && now - lastTickRef.current.t > 35) {
      lastTickRef.current = { id, t: now };
      Haptics.selectionAsync().catch(() => {});
    } else if (id) {
      lastTickRef.current.id = id;
    }
  }

  useEffect(() => {
    const sub = rot.addListener(({ value }) => {
      rotRef.current = value;
      tickAt(value);
    });
    return () => rot.removeListener(sub);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopRotation(): number {
    runningRef.current?.stop();
    runningRef.current = null;
    rot.stopAnimation((v) => (rotRef.current = v));
    return rotRef.current;
  }

  function run(anim: Animated.CompositeAnimation, landing: number) {
    runningRef.current = anim;
    anim.start(({ finished }) => {
      if (!finished) return;
      runningRef.current = null;
      rotRef.current = landing;
    });
  }

  function jumpTo(r: number) {
    stopRotation();
    rot.setValue(r);
    rotRef.current = r;
  }

  /** Spring to an angle, carrying the finger's velocity (deg/ms) into it. */
  function springTo(target: number, velocity = 0) {
    if (reduceMotionRef.current) return jumpTo(target);
    run(
      Animated.spring(rot, {
        toValue: target,
        velocity: velocity * 1000, // the spring integrates per second
        ...SETTLE,
        restDisplacementThreshold: 0.01,
        restSpeedThreshold: 0.05,
        useNativeDriver: NATIVE,
      }),
      target,
    );
  }

  /** Back to where a tethered wheel rests. */
  function goHome() {
    const { home: rest } = tether.current;
    if (Math.abs(rotRef.current - rest) > 0.01) springTo(rest);
  }

  /**
   * Let go of a free wheel. It coasts with friction, and the friction is tuned
   * for this throw so the wheel comes to rest exactly on the nearest detent
   * instead of stopping and then snapping.
   */
  function fling(from: number, v: number) {
    if (reduceMotionRef.current) {
      const d = detentAt(from);
      return jumpTo(d ? d.target : from);
    }
    const FRICTION = 0.9972; // per ms; a heavy dial, not a fidget spinner
    if (Math.abs(v) < 0.04) {
      const d = detentAt(from);
      return springTo(d ? d.target : from, v);
    }
    const coastEnd = from + v / (1 - FRICTION);
    const d = detentAt(coastEnd);
    const target = d ? d.target : coastEnd;
    const travel = target - from;
    if (Math.sign(travel) !== Math.sign(v) || Math.abs(travel) < 1) return springTo(target, v);
    const friction = 1 - v / travel;
    if (friction < 0.99 || friction > 0.9988) return springTo(target, v);
    // Decay ends itself once it moves under ~0.1 deg a frame, a degree or two
    // short of its asymptote; a soft spring carries that last stretch onto the
    // detent at the speed the wheel was still moving.
    const coast = Animated.decay(rot, { velocity: v, deceleration: friction, useNativeDriver: NATIVE });
    runningRef.current = coast;
    coast.start(({ finished }) => {
      if (!finished) return;
      runningRef.current = null;
      springTo(target, Math.sign(v) * 0.006);
    });
  }

  // What a free wheel asks for next can lie past the side of the phone. Turn it only as far as it
  // takes to bring every choice into view, and leave it alone when they all are.
  const nextKey = free && free.choices.ring !== 'core' ? free.choices.items.map((s) => s.id).join() : null;
  useEffect(() => {
    if (!nextKey || !free) return;
    const { ring, items } = free.choices;
    const [rIn, rOut] = targetLayout[ring];
    const [lo, hi] = visibleArc((rIn + rOut) / 2);
    const from = rotRef.current;
    const mid = (Math.min(...items.map((s) => s.aStart)) + Math.max(...items.map((s) => s.aEnd))) / 2;
    const half = (Math.max(...items.map((s) => s.aEnd)) - Math.min(...items.map((s) => s.aStart))) / 2;
    const seen = 90 + wrap180(mid - from - 90); // where their middle is on screen
    const target = Math.max(lo + half, Math.min(hi - half, seen));
    if (hi - lo < half * 2) springTo(from + seen - 90);
    else if (Math.abs(target - seen) > 0.5) springTo(from + seen - target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextKey]);

  useEffect(() => () => void stopRotation(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- Gesture -----

  const containerRef = useRef<React.ComponentRef<typeof View>>(null);
  const centerRef = useRef({ cx: 0, cy: 0 });

  // The wheel can be on a page that is still sliding in, so every touch measures it again.
  function refreshCenter(then?: () => void) {
    containerRef.current?.measureInWindow((x, y, w, h) => {
      // The wheel's center is the bottom-middle of the window.
      centerRef.current = { cx: x + w / 2, cy: y + h };
      then?.();
    });
  }

  function ptAngle(pageX: number, pageY: number): number {
    const c = centerRef.current;
    return (Math.atan2(-(pageY - c.cy), pageX - c.cx) * 180) / Math.PI;
  }

  function hitTest(pageX: number, pageY: number): { ring: Ring; seg: SegmentData } | null {
    const c = centerRef.current;
    if (c.cx === 0 && c.cy === 0) return null;
    const scale = scaleRef.current;
    const { from, to, t } = flow.current;
    const radii = mixRadii(from, to, t);
    const dx = (pageX - c.cx) / scale;
    const dy = (pageY - c.cy) / scale;
    const r = Math.hypot(dx, dy);
    // Undo the clockwise rotation to get back to the segment frame.
    const a = (((Math.atan2(-dy, dx) * 180) / Math.PI + rotRef.current) % 360 + 360) % 360;
    for (const ringName of RINGS) {
      const [rIn, rOut] = radii[ringName];
      if (r < rIn || r > rOut) continue;
      const wedges = to.rings[ringName];
      for (let i = 0; i < wedges.length; i++) {
        if (!wedges[i].shown) continue;
        const { a0, a1 } = mixWedge(from.rings[ringName][i], wedges[i], t, { from: from.radii[ringName], to: to.radii[ringName] });
        if ((((a - a0) % 360) + 360) % 360 <= a1 - a0) return { ring: ringName, seg: segmentsRef.current[ringName][i] };
      }
    }
    return null;
  }

  /** Stretch with growing resistance, like pulling against a tether. */
  function rubber(x: number): number {
    const LIMIT = 28;
    return Math.sign(x) * LIMIT * (1 - 1 / (Math.abs(x) / LIMIT + 1));
  }

  const drag = useRef({
    base: 0,
    raw: 0,
    lastAngle: 0,
    moved: 0,
    start: { x: 0, y: 0 },
    samples: [] as { t: number; v: number }[],
  });

  /** Whether a finger is down. */
  const held = useRef(false);

  function onPicked(ring: Ring, seg: SegmentData) {
    const id = ring === 'core' ? seg.idx : seg.globalIdx ?? seg.idx;
    if (selectionsRef.current[ring] === id) {
      propsRef.current.onDeselect(ring);
      return;
    }
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    propsRef.current.onPick(ring, seg);
  }

  // ----- Press and hold: what a word means -----
  // Holding still on a segment describes it instead of picking it. It stays described after the
  // finger lifts, long enough to read, until the wheel is touched again.

  const [described, setDescribed] = useState<string | null>(null);
  const holdRef = useRef<{ timer: ReturnType<typeof setTimeout> | null; ring: Ring | null; now: boolean }>({
    timer: null,
    ring: null,
    now: false,
  });
  const endHoldTimer = () => {
    if (holdRef.current.timer) clearTimeout(holdRef.current.timer);
    holdRef.current.timer = null;
  };
  useEffect(() => endHoldTimer, []);

  function letGo() {
    const h = holdRef.current;
    if (!h.ring) return;
    propsRef.current.onHover(h.ring, null);
    h.ring = null;
    setDescribed(null);
  }

  function touchDown(x: number, y: number, moving: boolean) {
    const h = holdRef.current;
    endHoldTimer();
    h.now = false;
    letGo();
    // A hand that stops a turning wheel is not asking about a word.
    if (moving) return;
    h.timer = setTimeout(() => {
      h.timer = null;
      const hit = hitTest(x, y);
      if (!hit) return;
      h.now = true;
      h.ring = hit.ring;
      setPressed(null);
      setDescribed(keyOf(hit.ring, hit.seg));
      if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
      propsRef.current.onHover(hit.ring, hit.seg);
    }, HOLD_MS);
  }

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        // Touching a moving wheel catches it, like a hand on a real dial.
        const moving = runningRef.current != null;
        const now = stopRotation();
        const { pageX, pageY } = e.nativeEvent;
        touchDown(pageX, pageY, moving);
        const touch = {
          base: now,
          raw: 0,
          lastAngle: ptAngle(pageX, pageY),
          moved: 0,
          start: { x: pageX, y: pageY },
          samples: [{ t: Date.now(), v: now }],
        };
        drag.current = touch;
        held.current = true;
        refreshCenter(() => {
          if (drag.current !== touch || !held.current || touch.moved > 6) return;
          touch.lastAngle = ptAngle(pageX, pageY);
          const under = hitTest(pageX, pageY);
          setPressed(under ? keyOf(under.ring, under.seg) : null);
        });
      },
      onPanResponderMove: (e: GestureResponderEvent, _g: PanResponderGestureState) => {
        const { pageX, pageY } = e.nativeEvent;
        const d = drag.current;
        const a = ptAngle(pageX, pageY);
        const delta = wrap180(a - d.lastAngle);
        d.lastAngle = a;
        d.moved = Math.max(d.moved, Math.hypot(pageX - d.start.x, pageY - d.start.y));
        if (d.moved <= 6 || holdRef.current.now) return;
        endHoldTimer();
        // It is a turn, not a tap. React drops the update once this is already null.
        setPressed(null);
        // A counterclockwise finger (positive math angle) turns the wheel counterclockwise.
        d.raw -= delta;
        const value = d.base + (tetheredRef.current ? rubber(d.raw) : d.raw);
        rot.setValue(value);
        rotRef.current = value;
        const t = Date.now();
        d.samples.push({ t, v: value });
        while (d.samples.length > 2 && t - d.samples[0].t > 80) d.samples.shift();
      },
      onPanResponderRelease: (e: GestureResponderEvent) => {
        const d = drag.current;
        held.current = false;
        setPressed(null);
        endHoldTimer();
        // The wheel was at rest when the hold began and has not moved since.
        if (holdRef.current.now) {
          if (propsRef.current.holdStays === false) letGo();
          return;
        }
        if (d.moved <= 6) {
          const { pageX, pageY } = e.nativeEvent;
          refreshCenter(() => {
            const hit = hitTest(pageX, pageY);
            // The touch stopped the wheel. Let it finish its turn, whatever the tap goes on to do.
            if (tetheredRef.current) goHome();
            else if (!hit) fling(rotRef.current, 0);
            if (hit) onPicked(hit.ring, hit.seg);
          });
          return;
        }
        // Release velocity from the last ~80ms of movement, in deg/ms.
        const first = d.samples[0];
        const last = d.samples[d.samples.length - 1];
        const dt = Math.max(1, last.t - first.t);
        let v = Date.now() - last.t > 60 ? 0 : (last.v - first.v) / dt;
        v = Math.max(-2.5, Math.min(2.5, v));
        if (tetheredRef.current) springTo(tether.current.home, v);
        else fling(rotRef.current, v);
      },
      onPanResponderTerminate: () => {
        held.current = false;
        setPressed(null);
        endHoldTimer();
        if (holdRef.current.now) {
          if (propsRef.current.holdStays === false) letGo();
          return;
        }
        if (tetheredRef.current) goHome();
        else fling(rotRef.current, 0);
      },
    }),
  ).current;

  // ----- Screen reader: the wheel is one adjustable control -----
  // Swiping up or down moves through the active ring's segments (the wheel
  // turns to show each one and the panel describes it); double tap selects.

  const [a11yIdx, setA11yIdx] = useState<number | null>(null);
  const freeChoices = free ? `${free.choices.ring}:${free.choices.items[0]?.id}` : null;
  useEffect(() => setA11yIdx(null), [stage, direction, freeChoices]);

  const a11yRing: Ring | null = free ? free.choices.ring : activeRing;
  const a11yItems = free ? free.choices.items : a11yRing ? contentsOf(a11yRing) : [];
  const a11yItem = a11yIdx != null ? a11yItems[a11yIdx] : undefined;

  function onAccessibilityAction(e: AccessibilityActionEvent) {
    if (!a11yRing || a11yItems.length === 0) return;
    const name = e.nativeEvent.actionName;
    if (name === 'increment' || name === 'decrement') {
      const step = name === 'increment' ? 1 : -1;
      const start = a11yIdx ?? (step === 1 ? -1 : 0);
      const next = (start + step + a11yItems.length) % a11yItems.length;
      const seg = a11yItems[next];
      setA11yIdx(next);
      if (!tetheredRef.current) {
        const c = (seg.aStart + seg.aEnd) / 2;
        springTo(rotRef.current + wrap180(c - 90 - rotRef.current));
      }
      onHover(a11yRing, seg);
    } else if (name === 'activate' && a11yItem) {
      onPicked(a11yRing, a11yItem);
    }
  }

  const a11yValue = a11yRing && a11yItem ? props.a11y.value(a11yRing, a11yItem.name, a11yItem) : undefined;

  // ----- Rendering -----

  const sepColor = palette.scheme === 'dark' ? 'rgba(23,20,15,0.6)' : 'rgba(255,255,255,0.45)';
  const selColor = palette.scheme === 'dark' ? palette.bg : '#ffffff';
  const { from, to, t, turn } = flow.current;
  const radii = mixRadii(from, to, t);
  const settled = anySelected ? home : turn;
  const fills: React.ReactNode[] = [];
  const edges: React.ReactNode[] = [];
  const labels: React.ReactNode[] = [];
  // Outer ring first, so the rings nearer the hub lie over it.
  for (const ringName of ['symptom', 'nuance', 'core'] as Ring[]) {
    const ring = { from: from.radii[ringName], to: to.radii[ringName] };
    segments[ringName].forEach((s, i) => {
      const a = from.rings[ringName][i];
      const b = to.rings[ringName][i];
      // What stays below the edge of the phone goes straight to its new place and is left alone.
      const at = t < 1 && (inView(a, turn) || inView(b, settled)) ? t : 1;
      const w = mixWedge(a, b, at, ring);
      if (w.shown < 0.004) return;
      const key = keyOf(ringName, s);
      const d = wedgePath(...(at === 1 ? ring.to : radii[ringName]), w.a0, w.a1);
      const outlined = described === key && props.describing !== false;
      const heavy = w.edge > 0.5 || outlined || (a11yRing === ringName && a11yItem?.id === s.id);
      fills.push(<WedgeShape key={key} d={d} fill={w.fill} opacity={w.alpha} />);
      edges.push(
        <WedgeShape
          key={key}
          d={d}
          fill={pressed === key ? palette.ink : 'transparent'}
          fillOpacity={pressed === key ? 0.12 : 1}
          stroke={outlined ? labelColorOn(w.fill) : heavy ? selColor : sepColor}
          // The lines between wedges are dark in dark mode, so the outline has to be heavier there.
          strokeWidth={outlined ? (palette.scheme === 'dark' ? 4 : 2) : heavy ? 1.5 : 0.6}
          opacity={w.shown}
        />,
      );
      // A word on its way from ink to white changes when the wedge under it calls for it. Fading
      // between the two would leave it gray on gray in the middle.
      const color =
        at < 1 && a.labelColor !== b.labelColor ? labelColorOn(mixHex(palette.bg, w.fill, w.alpha)) : w.labelColor;
      mixLabel(a, b, at, ring).forEach(({ plan, opacity }) => {
        if (opacity < 0.01) return;
        labels.push(
          <WheelLabel
            key={`${key}-${plan.kind}-${plan.lines.length}`}
            id={`${wheelId}-${key}`}
            plan={plan}
            family={ringName === 'core' ? LABEL_FONT_STRONG : LABEL_FONT}
            color={color}
            opacity={opacity}
          />,
        );
      });
    });
  }

  // The rotating disc is a square around the wheel's center, which sits on
  // the bottom edge of the window; the window clips everything below.
  const R = VB_HEIGHT * wheelScale;
  const rotate = rot.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] });

  return (
    <View
      ref={containerRef}
      style={[{ width: screenWidth, height: wheelHeight, alignSelf: 'center', overflow: 'hidden' }, webHold]}
      onLayout={() => refreshCenter()}
      {...webNoMenu}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={props.a11y.label}
      accessibilityHint={props.a11y.hint}
      accessibilityValue={a11yValue ? { text: a11yValue } : undefined}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
      onAccessibilityAction={onAccessibilityAction}
      {...panResponder.panHandlers}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: R * 2,
          height: R * 2,
          left: screenWidth / 2 - R,
          top: wheelHeight - R,
          transform: [{ rotate }],
        }}
      >
        <Svg width={R * 2} height={R * 2} viewBox={`${CX - VB_HEIGHT} ${CY - VB_HEIGHT} ${VB_HEIGHT * 2} ${VB_HEIGHT * 2}`}>
          {fills}
          {edges}
          {labels}
        </Svg>
      </Animated.View>

      {/* The hub stays still while the dial turns around it. */}
      <Svg
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, top: 0 }}
        width={screenWidth}
        height={wheelHeight}
        viewBox={`${CX - screenWidth / 2 / wheelScale} ${CY - VB_HEIGHT} ${screenWidth / wheelScale} ${VB_HEIGHT}`}
      >
        <Defs>
          <RadialGradient id={`${wheelId}-center-glow`} cx={CX} cy={CY} r={144} gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor={palette.hubGlow} stopOpacity={0.96} />
            <Stop offset="65%" stopColor={palette.hubGlow} stopOpacity={0.72} />
            <Stop offset="100%" stopColor={palette.hubGlow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={CX} cy={CY} r={from.hub + (to.hub - from.hub) * t} fill={`url(#${wheelId}-center-glow)`} />
      </Svg>
    </View>
  );
}

function keyOf(ring: Ring, seg: SegmentData): string {
  return `${ring}-${seg.globalIdx ?? seg.idx}`;
}

/** Most wedges are still, or off screen, while a few move. Those are not drawn again. */
const WedgeShape = memo(Path);

type LabelProps = { id: string; plan: LabelPlan; family: string; color: string; opacity: number };

/** One word on the dial. Only the words that are moving render again. */
const WheelLabel = memo(function WheelLabel({ id, plan, family, color, opacity }: LabelProps) {
  // Baseline sits a third of the size below the line's center, which centers the ink on it.
  const drop = plan.size * 0.33;
  if (plan.kind === 'arc') {
    return (
      <G opacity={opacity}>
        {plan.lines.map((line, i) => (
          <React.Fragment key={i}>
            <Path id={`${id}-${i}`} d={labelArcPath(plan.r + line.offset - drop, plan.aStart, plan.aEnd)} fill="none" stroke="none" />
            <SvgText fontSize={plan.size} fontFamily={family} fill={color} textAnchor="middle">
              <TextPath href={`#${id}-${i}`} startOffset="50%">
                {line.text}
              </TextPath>
            </SvgText>
          </React.Fragment>
        ))}
      </G>
    );
  }
  // Along the radius, printed on the dial: it reads from the hub outward however the wheel turns.
  const at = polar(CX, CY, plan.r, plan.angle);
  return (
    <G opacity={opacity} transform={`rotate(${-plan.angle} ${at.x} ${at.y})`}>
      {plan.lines.map((line, i) => (
        <SvgText key={i} x={at.x} y={at.y + line.offset + drop} fontSize={plan.size} fontFamily={family} fill={color} textAnchor="middle">
          {line.text}
        </SvgText>
      ))}
    </G>
  );
});
