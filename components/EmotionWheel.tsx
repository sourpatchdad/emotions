import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import {
  AccessibilityActionEvent,
  Animated,
  Easing,
  GestureResponderEvent,
  PanResponder,
  PanResponderGestureState,
  PixelRatio,
  Platform,
  View,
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
import { labelFloor, planLabel, prefersRadial, readsInward, visibleArc as arcOnScreen, type LabelPlan } from './wheelLabels';
import { useReduceMotion } from '../src/components/ui/useReduceMotion';
import type { Emotion } from '../src/data/emotions';
import type { Direction, Ring, Selections, Stage } from '../src/types';
import type { Palette } from '../src/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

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

// State -> ring sizes. Each state expands the active ring outward and
// collapses already-chosen rings into thin bands near the center.
export function getRingLayout(stage: Stage, direction: Direction): RingLayout {
  if (stage === 'core' && direction === 'inside-out') {
    return { core: [99, 221], nuance: [232, 344], symptom: [355, 464] };
  }
  if (stage === 'symptom' && direction === 'outside-in') {
    return { core: [99, 195], nuance: [205, 307], symptom: [320, 464] };
  }
  if (stage === 'nuance' && direction === 'inside-out') {
    // Cap nuanceOuter at 464 (= 290 * 1.6) and keep symptom band width >= 20.
    // Previous nuance outer was 397; cap budget is 464, so 397 is safe.
    return { core: [99, 160], nuance: [173, 397], symptom: [420, 464] };
  }
  if (stage === 'nuance' && direction === 'outside-in') {
    return { core: [99, 154], nuance: [166, 392], symptom: [405, 464] };
  }
  if (stage === 'symptom' && direction === 'inside-out') {
    return { core: [99, 147], nuance: [157, 208], symptom: [221, 464] };
  }
  if (stage === 'core' && direction === 'outside-in') {
    return { core: [99, 344], nuance: [355, 400], symptom: [413, 464] };
  }
  // done: three roughly even bands
  return { core: [99, 184], nuance: [195, 280], symptom: [293, 384] };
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
  dimmedBackground?: boolean;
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
  /** Called when a screen reader moves through segments, so the panel can describe them. */
  onHover: (ring: Ring, seg: SegmentData | null) => void;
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

const NATIVE_DRIVER = Platform.OS !== 'web';

// Wheel labels use the UI face. Core names are a weight heavier.
const LABEL_FONT = 'Karla_400Regular';
const LABEL_FONT_STRONG = 'Karla_500Medium';

/** Signed shortest difference between two angles, in (-180, 180]. */
function wrap180(d: number): number {
  const x = ((((d + 180) % 360) + 360) % 360) - 180;
  return x === -180 ? 180 : x;
}

/** Blend hex color `a` over `b` at opacity `t`. */
function mixHex(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  const out = [1, 3, 5].map((i) => Math.round(ch(a, i) * t + ch(b, i) * (1 - t)));
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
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

  // ----- Animated ring boundaries -----

  type AnimBoundaries = {
    coreInner: Animated.Value;
    coreOuter: Animated.Value;
    nuanceInner: Animated.Value;
    nuanceOuter: Animated.Value;
    symptomInner: Animated.Value;
    symptomOuter: Animated.Value;
  };
  type NumericBoundaries = {
    coreInner: number;
    coreOuter: number;
    nuanceInner: number;
    nuanceOuter: number;
    symptomInner: number;
    symptomOuter: number;
  };
  const BOUNDARY_KEYS: (keyof AnimBoundaries)[] = [
    'coreInner', 'coreOuter', 'nuanceInner', 'nuanceOuter', 'symptomInner', 'symptomOuter',
  ];

  const animsRef = useRef<AnimBoundaries | null>(null);
  const animLayoutRef = useRef<NumericBoundaries | null>(null);
  if (!animsRef.current || !animLayoutRef.current) {
    const init = getRingLayout('core', direction);
    animsRef.current = {
      coreInner: new Animated.Value(init.core[0]),
      coreOuter: new Animated.Value(init.core[1]),
      nuanceInner: new Animated.Value(init.nuance[0]),
      nuanceOuter: new Animated.Value(init.nuance[1]),
      symptomInner: new Animated.Value(init.symptom[0]),
      symptomOuter: new Animated.Value(init.symptom[1]),
    };
    animLayoutRef.current = {
      coreInner: init.core[0],
      coreOuter: init.core[1],
      nuanceInner: init.nuance[0],
      nuanceOuter: init.nuance[1],
      symptomInner: init.symptom[0],
      symptomOuter: init.symptom[1],
    };
  }
  const anims = animsRef.current;
  const animLayout = animLayoutRef.current;

  const [, setTick] = useState(0);

  useEffect(() => {
    const ids: Partial<Record<keyof AnimBoundaries, string>> = {};
    for (const k of BOUNDARY_KEYS) {
      ids[k] = anims[k].addListener(({ value }) => {
        animLayout[k] = value;
        setTick((t) => t + 1);
      });
    }
    return () => {
      for (const k of BOUNDARY_KEYS) {
        const id = ids[k];
        if (id) anims[k].removeListener(id);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Labels sit out a ring resize: the rings re-render every frame of it, and
  // a hundred text nodes per frame would drop frames. They fade back in on the
  // native driver once the rings settle.
  const labelsOpacity = useRef(new Animated.Value(1)).current;
  const [ringsMoving, setRingsMoving] = useState(false);

  useEffect(() => {
    const target = getRingLayout(stage, direction);
    const same =
      animLayout.coreInner === target.core[0] &&
      animLayout.coreOuter === target.core[1] &&
      animLayout.nuanceInner === target.nuance[0] &&
      animLayout.nuanceOuter === target.nuance[1] &&
      animLayout.symptomInner === target.symptom[0] &&
      animLayout.symptomOuter === target.symptom[1];
    if (same) {
      // Nothing to resize (first mount, or a change undone before it moved).
      setRingsMoving(false);
      labelsOpacity.setValue(1);
      return;
    }
    const timing = (val: Animated.Value, to: number) =>
      Animated.timing(val, {
        toValue: to,
        duration: reduceMotion ? 0 : 420,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      });
    const composite = Animated.parallel([
      timing(anims.coreInner, target.core[0]),
      timing(anims.coreOuter, target.core[1]),
      timing(anims.nuanceInner, target.nuance[0]),
      timing(anims.nuanceOuter, target.nuance[1]),
      timing(anims.symptomInner, target.symptom[0]),
      timing(anims.symptomOuter, target.symptom[1]),
    ]);
    if (!reduceMotion) {
      labelsOpacity.setValue(0);
      setRingsMoving(true);
    }
    composite.start(({ finished }) => {
      if (!finished) return;
      setRingsMoving(false);
      Animated.timing(labelsOpacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.exp),
        useNativeDriver: NATIVE_DRIVER,
      }).start();
    });
    return () => composite.stop();
  }, [stage, direction, anims, reduceMotion]);

  function getCurrentRadii(ring: Ring): [number, number] {
    if (ring === 'core') return [animLayout.coreInner, animLayout.coreOuter];
    if (ring === 'nuance') return [animLayout.nuanceInner, animLayout.nuanceOuter];
    return [animLayout.symptomInner, animLayout.symptomOuter];
  }

  // ----- Hub radius animation -----

  const hubRadius = useRef(new Animated.Value(HUB_BASE_R)).current;
  useEffect(() => {
    const factor = stage === 'nuance' ? 0.75 : stage === 'symptom' ? 0.55 : 1;
    if (reduceMotion) {
      hubRadius.setValue(HUB_BASE_R * factor);
      return;
    }
    const spring = Animated.spring(hubRadius, {
      toValue: HUB_BASE_R * factor,
      damping: 22,
      stiffness: 90,
      mass: 1,
      useNativeDriver: false,
    });
    spring.start();
    return () => spring.stop();
  }, [stage, hubRadius, reduceMotion]);

  // ----- Tap pulse -----
  // A pick presses the segment out slightly and lets it spring home.

  const tapScale = useRef(new Animated.Value(1)).current;
  const [pulsingSeg, setPulsingSeg] = useState<{ ring: Ring; id: number } | null>(null);

  function pulseSegment(ring: Ring, id: number) {
    if (reduceMotionRef.current) return;
    setPulsingSeg({ ring, id });
    tapScale.setValue(1);
    Animated.sequence([
      Animated.timing(tapScale, { toValue: 1.06, duration: 70, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.spring(tapScale, { toValue: 1, stiffness: 320, damping: 18, mass: 1, useNativeDriver: false }),
    ]).start(() => setPulsingSeg(null));
  }

  // ----- Ring contents -----
  // Before anything is picked the wheel turns freely and every ring shows all
  // of its segments. Once something is picked the wheel is tethered: the
  // picked core is turned to the top and the ring being chosen spreads its
  // few options across the arc that is actually on screen, so nothing needs
  // spinning to be reached.

  const DEG = Math.PI / 180;
  const halfWidthUnits = screenWidth / 2 / wheelScale;
  const anySelected = selections.core != null || selections.nuance != null || selections.symptom != null;
  const targetLayout = getRingLayout(stage, direction);

  /** The on-screen arc [lo, hi] at radius r when the wheel is at rest at 0. */
  const visibleArc = (r: number) => arcOnScreen(r, halfWidthUnits);

  function spreadVisible(items: SegmentData[], ring: Ring): SegmentData[] {
    const [rIn, rOut] = targetLayout[ring];
    const [lo, hi] = visibleArc((rIn + rOut) / 2);
    const each = (hi - lo) / items.length;
    return items.map((s, i) => ({ ...s, aStart: hi - (i + 1) * each, aEnd: hi - i * each }));
  }

  const fullRing = (s: SegmentData): SegmentData => ({ ...s, aStart: ARC_START, aEnd: ARC_END });

  // Which core ends up at the top while tethered.
  const anchorCore: number | null = (() => {
    if (selections.core != null) return selections.core;
    if (selections.nuance != null) return segments.nuance[selections.nuance].parent;
    if (selections.symptom != null) return segments.symptom[selections.symptom].coreParent ?? null;
    return null;
  })();
  const coreShift =
    anchorCore == null ? 0 : 90 - (segments.core[anchorCore].aStart + segments.core[anchorCore].aEnd) / 2;

  function ringContents(ringName: Ring): SegmentData[] {
    const all = segments[ringName];
    const { core: selCore, nuance: selNu, symptom: selSym } = selections;

    if (ringName === 'core') {
      if (selCore == null && selNu != null) return [fullRing(segments.core[segments.nuance[selNu].parent])];
      return all.map((s) => ({
        ...s,
        aStart: s.aStart + coreShift,
        aEnd: s.aEnd + coreShift,
        dimmedBackground: selCore != null && s.idx !== selCore,
      }));
    }
    if (ringName === 'nuance') {
      if (selNu != null) return [fullRing(segments.nuance[selNu])];
      if (selCore != null) return spreadVisible(segments.nuance.filter((n) => n.parent === selCore), 'nuance');
      if (selSym != null) return [fullRing(segments.nuance[segments.symptom[selSym].parent])];
      return all.map((s) => ({ ...s }));
    }
    if (selSym != null) return [fullRing(segments.symptom[selSym])];
    if (selNu != null) return spreadVisible(segments.symptom.filter((sy) => sy.parent === selNu), 'symptom');
    return all.map((s) => ({ ...s }));
  }

  const coreContents = ringContents('core');
  const nuanceContents = ringContents('nuance');
  const symptomContents = ringContents('symptom');

  // Refs for the gesture handlers, which are created once.
  const activeRingRef = useRef<Ring | null>(activeRing);
  const contentsRef = useRef<Record<Ring, SegmentData[]>>({ core: [], nuance: [], symptom: [] });
  const selectionsRef = useRef(selections);
  const tetheredRef = useRef(anySelected);
  activeRingRef.current = activeRing;
  contentsRef.current = { core: coreContents, nuance: nuanceContents, symptom: symptomContents };
  selectionsRef.current = selections;
  tetheredRef.current = anySelected;

  // ----- Rotation: a weighted dial with detents -----
  // Rotation lives in an Animated value on the native driver, so dragging,
  // coasting and settling never re-render React. Degrees, clockwise positive.

  const NATIVE = NATIVE_DRIVER;
  const rot = useRef(new Animated.Value(0)).current;
  const rotRef = useRef(0);
  const runningRef = useRef<Animated.CompositeAnimation | null>(null);
  /** Told where the wheel is each time it comes to rest, and never while it moves. */
  const onRestRef = useRef<((r: number) => void) | null>(null);
  const lastTickRef = useRef<{ id: string | null; t: number }>({ id: null, t: 0 });

  /** The active-ring segment nearest the top for a rotation. */
  function detentAt(r: number): { seg: SegmentData; target: number } | null {
    const ring = activeRingRef.current;
    const items = ring ? contentsRef.current[ring] : [];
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
      onRestRef.current?.(landing);
    });
  }

  function jumpTo(r: number) {
    stopRotation();
    rot.setValue(r);
    rotRef.current = r;
    onRestRef.current?.(r);
  }

  /** Spring to an angle, carrying the finger's velocity (deg/ms) into it. */
  function springTo(target: number, velocity = 0, stiff = false) {
    if (reduceMotionRef.current) return jumpTo(target);
    run(
      Animated.spring(rot, {
        toValue: target,
        velocity: velocity * 1000, // the spring integrates per second
        stiffness: stiff ? 300 : 210,
        damping: stiff ? 30 : 24,
        mass: 1,
        restDisplacementThreshold: 0.01,
        restSpeedThreshold: 0.05,
        useNativeDriver: NATIVE,
      }),
      target,
    );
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

  // When the core shift changes (a first pick, or starting over), re-base the
  // rotation so nothing jumps on screen, then let a tethered wheel swing home.
  const shiftRef = useRef(coreShift);
  useLayoutEffect(() => {
    const delta = coreShift - shiftRef.current;
    shiftRef.current = coreShift;
    const now = stopRotation() + delta;
    if (delta !== 0) {
      rot.setValue(now);
      rotRef.current = now;
    }
    if (anySelected && Math.abs(now) > 0.01) springTo(0, 0, true);
    else onRestRef.current?.(now);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coreShift, anySelected, stage]);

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
    if (hi - lo < half * 2) springTo(from + seen - 90, 0, true);
    else if (Math.abs(target - seen) > 0.5) springTo(from + seen - target, 0, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextKey]);

  useEffect(() => () => void stopRotation(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- Gesture -----

  const containerRef = useRef<React.ComponentRef<typeof View>>(null);
  const centerRef = useRef({ cx: 0, cy: 0 });

  function refreshCenter() {
    containerRef.current?.measureInWindow((x, y, w, h) => {
      // The wheel's center is the bottom-middle of the window.
      centerRef.current = { cx: x + w / 2, cy: y + h };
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
    const dx = (pageX - c.cx) / scale;
    const dy = (pageY - c.cy) / scale;
    const r = Math.hypot(dx, dy);
    // Undo the clockwise rotation to get back to the segment frame.
    const a = (((Math.atan2(-dy, dx) * 180) / Math.PI + rotRef.current) % 360 + 360) % 360;
    for (const ringName of ['core', 'nuance', 'symptom'] as Ring[]) {
      const [rIn, rOut] = getCurrentRadii(ringName);
      if (r < rIn || r > rOut) continue;
      for (const seg of contentsRef.current[ringName]) {
        for (const k of [-360, 0, 360]) {
          if (a + k >= seg.aStart && a + k <= seg.aEnd) return { ring: ringName, seg };
        }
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

  function onPicked(ring: Ring, seg: SegmentData) {
    const id = ring === 'core' ? seg.idx : seg.globalIdx ?? seg.idx;
    if (selectionsRef.current[ring] === id) {
      propsRef.current.onDeselect(ring);
      return;
    }
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    pulseSegment(ring, id);
    // Before a first pick, swing it to the top; the tether then holds it there.
    if (!tetheredRef.current && !propsRef.current.free) {
      const c = (seg.aStart + seg.aEnd) / 2;
      springTo(rotRef.current + wrap180(c - 90 - rotRef.current), 0, true);
    }
    propsRef.current.onPick(ring, seg);
  }

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        // Touching a moving wheel catches it, like a hand on a real dial.
        const now = stopRotation();
        refreshCenter();
        const { pageX, pageY } = e.nativeEvent;
        drag.current = {
          base: tetheredRef.current ? 0 : now,
          raw: tetheredRef.current ? 0 : 0,
          lastAngle: ptAngle(pageX, pageY),
          moved: 0,
          start: { x: pageX, y: pageY },
          samples: [{ t: Date.now(), v: now }],
        };
      },
      onPanResponderMove: (e: GestureResponderEvent, _g: PanResponderGestureState) => {
        const { pageX, pageY } = e.nativeEvent;
        const d = drag.current;
        const a = ptAngle(pageX, pageY);
        const delta = wrap180(a - d.lastAngle);
        d.lastAngle = a;
        d.moved = Math.max(d.moved, Math.hypot(pageX - d.start.x, pageY - d.start.y));
        if (d.moved <= 6) return;
        // A counterclockwise finger (positive math angle) turns the wheel counterclockwise.
        d.raw -= delta;
        const value = tetheredRef.current ? rubber(d.raw) : d.base + d.raw;
        rot.setValue(value);
        rotRef.current = value;
        const t = Date.now();
        d.samples.push({ t, v: value });
        while (d.samples.length > 2 && t - d.samples[0].t > 80) d.samples.shift();
      },
      onPanResponderRelease: (e: GestureResponderEvent) => {
        const d = drag.current;
        if (d.moved <= 6) {
          const hit = hitTest(e.nativeEvent.pageX, e.nativeEvent.pageY);
          if (hit) onPicked(hit.ring, hit.seg);
          else if (!tetheredRef.current) fling(rotRef.current, 0);
          return;
        }
        // Release velocity from the last ~80ms of movement, in deg/ms.
        const first = d.samples[0];
        const last = d.samples[d.samples.length - 1];
        const dt = Math.max(1, last.t - first.t);
        let v = Date.now() - last.t > 60 ? 0 : (last.v - first.v) / dt;
        v = Math.max(-2.5, Math.min(2.5, v));
        if (tetheredRef.current) springTo(0, v, true);
        else fling(rotRef.current, v);
      },
      onPanResponderTerminate: () => {
        if (tetheredRef.current) springTo(0, 0, true);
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
  const a11yItems = free ? free.choices.items : a11yRing ? ringContents(a11yRing) : [];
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
        springTo(rotRef.current + wrap180(c - 90 - rotRef.current), 0, true);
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

  const labels: React.ReactNode[] = [];
  const innerRadials: RadialItem[] = [];

  function renderLabel(plan: LabelPlan, ringName: Ring, segId: string, family: string, color: string): React.ReactNode {
    const { size } = plan;
    // Baseline sits a third of the size below the line's center, which
    // centers the ink on it.
    const drop = size * 0.33;
    if (plan.kind === 'arc') {
      return plan.lines.map((line, i) => {
        const id = `${wheelId}-${segId}-arc-${i}`;
        return (
          <React.Fragment key={id}>
            <Path id={id} d={labelArcPath(plan.r + line.offset - drop, plan.aStart, plan.aEnd)} fill="none" stroke="none" />
            <SvgText fontSize={size} fontFamily={family} fill={color} textAnchor="middle">
              <TextPath href={`#${id}`} startOffset="50%">
                {line.text}
              </TextPath>
            </SvgText>
          </React.Fragment>
        );
      });
    }
    // Along the radius. An outer label is printed on the dial, reading from the
    // hub outward, and keeps that direction however the wheel turns.
    if (ringName === 'symptom') return <RadialLabel plan={plan} family={family} color={color} inward={false} />;
    innerRadials.push({ key: segId, plan, family, color });
    return null;
  }

  function renderRing(ringName: Ring) {
    const [rIn, rOut] = getCurrentRadii(ringName);
    const isActiveRing = activeRing === ringName;
    const contents = ringName === 'core' ? coreContents : ringName === 'nuance' ? nuanceContents : symptomContents;
    // A free wheel labels every ring all the way round, so nothing turns into
    // view blank. Once tethered, the ring being chosen, the choices made and
    // small rings carry labels; the rest reads as color context.
    const ringLabeled = !anySelected || isActiveRing || contents.length <= 8;
    const ringOpacity = ringOpacityFor(ringName);

    const fills: React.ReactNode[] = [];
    const overlays: React.ReactNode[] = [];

    contents.forEach((s) => {
      const { aStart, aEnd } = s;
      const segIdNum = ringName === 'core' ? s.idx : s.globalIdx ?? s.idx;
      const isSelectedSeg = free ? free.picked(ringName, s) : selections[ringName] === segIdNum;
      const isDimmed = !isActiveRing && !isSelectedSeg && selections[ringName] != null;

      // Zoomed in, the picks behind keep their ring's color, so each step out is the deeper one.
      const fill = colorAt(s.identityAngle, ringName, isSelectedSeg && !!free, isDimmed, palette.scheme);
      const fillOpacity = free ? free.opacity(ringName, s) : s.dimmedBackground ? 0.3 : 1;
      const path = wedgePath(rIn, rOut, aStart, aEnd);
      const segId = `seg-${ringName}-${segIdNum}`;
      const isPulsing = pulsingSeg !== null && pulsingSeg.ring === ringName && pulsingSeg.id === segIdNum;
      const isA11yFocus = a11yRing === ringName && a11yItem?.id === s.id;

      if (isPulsing) {
        const o = polar(CX, CY, (rIn + rOut) / 2, (aStart + aEnd) / 2);
        fills.push(
          <AnimatedPath key={segId + '-fill'} d={path} fill={fill} opacity={fillOpacity} scale={tapScale} originX={o.x} originY={o.y} />,
        );
      } else {
        fills.push(<Path key={segId + '-fill'} d={path} fill={fill} opacity={fillOpacity} />);
      }

      // ---- Label ----
      let label: React.ReactNode = null;
      if (!ringsMoving && (ringLabeled || isSelectedSeg)) {
        // A full ring only exists on a tethered wheel, which rests at 0, so its
        // label sits on the part of the ring that is on screen.
        const full = aEnd - aStart >= 359;
        const [lo, hi] = full ? visibleArc((rIn + rOut) / 2) : [aStart, aEnd];
        const plan = planLabel({
          name: s.name,
          strong: ringName === 'core',
          rIn,
          rOut,
          aStart: lo,
          aEnd: hi,
          // Once tethered, the choices on offer and the choices made sit on
          // wide wedges, so they read at the core size.
          size: ((anySelected && (isActiveRing || isSelectedSeg) ? LABEL_PT.core : LABEL_PT[ringName]) * fontScale) / wheelScale,
          minSize: labelFloor(wheelScale) / wheelScale,
          preferRadial: prefersRadial(ringName, hi - lo),
        });
        if (plan) {
          // Pick the label color against what the eye actually sees: the fill
          // faded by ring and segment opacity over the paper.
          const seen = mixHex(fill, palette.bg, ringOpacity * fillOpacity);
          const labelFill = isDimmed ? palette.inkSoft : labelColorOn(seen);
          label = renderLabel(plan, ringName, segId, ringName === 'core' ? LABEL_FONT_STRONG : LABEL_FONT, labelFill);
        }
      }

      overlays.push(
        <G key={segId}>
          <Path
            d={path}
            fill="transparent"
            stroke={isSelectedSeg || isA11yFocus ? selColor : sepColor}
            strokeWidth={isSelectedSeg || isA11yFocus ? 1.5 : 0.6}
          />
        </G>,
      );
      if (label) labels.push(<G key={segId + '-label'}>{label}</G>);
    });

    return { fills: <G opacity={ringOpacity}>{fills}</G>, overlays };
  }

  const sym = renderRing('symptom');
  const nu = renderRing('nuance');
  const co = renderRing('core');

  // The rotating disc is a square around the wheel's center, which sits on
  // the bottom edge of the window; the window clips everything below.
  const R = VB_HEIGHT * wheelScale;
  const rotate = rot.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] });

  return (
    <View
      ref={containerRef}
      style={{ width: screenWidth, height: wheelHeight, alignSelf: 'center', overflow: 'hidden' }}
      onLayout={refreshCenter}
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
          {sym.fills}
          {nu.fills}
          {co.fills}
          {sym.overlays}
          {nu.overlays}
          {co.overlays}
        </Svg>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: R * 2, height: R * 2, opacity: labelsOpacity }}>
          <Svg width={R * 2} height={R * 2} viewBox={`${CX - VB_HEIGHT} ${CY - VB_HEIGHT} ${VB_HEIGHT * 2} ${VB_HEIGHT * 2}`}>
            {labels}
          </Svg>
          <InnerRadialLabels
            items={innerRadials}
            rot={rot}
            rotRef={rotRef}
            onRestRef={onRestRef}
            size={R * 2}
            viewBox={`${CX - VB_HEIGHT} ${CY - VB_HEIGHT} ${VB_HEIGHT * 2} ${VB_HEIGHT * 2}`}
          />
        </Animated.View>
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
        <AnimatedCircle cx={CX} cy={CY} r={hubRadius} fill={`url(#${wheelId}-center-glow)`} />
      </Svg>
    </View>
  );
}

type RadialItem = {
  plan: Extract<LabelPlan, { kind: 'radial' }>;
  family: string;
  color: string;
  key: string;
};

function RadialLabel({ plan, family, color, inward }: Omit<RadialItem, 'key'> & { inward: boolean }) {
  const at = polar(CX, CY, plan.r, plan.angle);
  return (
    <G transform={`rotate(${(inward ? 180 : 0) - plan.angle} ${at.x} ${at.y})`}>
      {plan.lines.map((line, i) => (
        <SvgText
          key={i}
          x={at.x}
          y={at.y + line.offset + plan.size * 0.33}
          fontSize={plan.size}
          fontFamily={family}
          fill={color}
          textAnchor="middle"
        >
          {line.text}
        </SvgText>
      ))}
    </G>
  );
}

/**
 * The few long words on the middle and inner rings that only fit along the radius. They hold
 * still on the dial while it turns. Once it rests, any left reading upside down change sides
 * together under a short fade. Only this small layer re-renders, and only then.
 */
function InnerRadialLabels(props: {
  items: RadialItem[];
  rot: Animated.Value;
  rotRef: React.MutableRefObject<number>;
  onRestRef: React.MutableRefObject<((r: number) => void) | null>;
  size: number;
  viewBox: string;
}) {
  const { items, rot, rotRef, onRestRef, size, viewBox } = props;
  const [rest, setRest] = useState(rotRef.current);
  const latest = useRef({ items, rest });
  latest.current = { items, rest };
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const fade = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: 160,
        easing: Easing.out(Easing.exp),
        useNativeDriver: NATIVE_DRIVER,
      });
    /** Where the wheel rested when a side change began to fade, until it lands. */
    let pending: number | null = null;
    onRestRef.current = (r) => {
      const { items: shown, rest: was } = latest.current;
      if (!shown.some(({ plan }) => readsInward(plan.angle, r) !== readsInward(plan.angle, was))) return;
      pending = r;
      fade(0).start(({ finished }) => {
        // Moved on, or landed somewhere else since: this change no longer applies.
        if (!finished || pending !== r) return;
        pending = null;
        setRest(r);
        fade(1).start();
      });
    };
    // A wheel that moves again keeps its words as they are until it next rests.
    const moving = rot.addListener(({ value }) => {
      if (pending == null || Math.abs(value - pending) < 0.5) return;
      pending = null;
      opacity.stopAnimation();
      fade(1).start();
    });
    return () => {
      pending = null;
      onRestRef.current = null;
      rot.removeListener(moving);
      opacity.stopAnimation();
    };
  }, [rot, onRestRef, opacity]);

  if (items.length === 0) return null;
  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, opacity }}>
      <Svg width={size} height={size} viewBox={viewBox}>
        {items.map(({ key, ...item }) => (
          <RadialLabel key={key} {...item} inward={readsInward(item.plan.angle, rest)} />
        ))}
      </Svg>
    </Animated.View>
  );
}
