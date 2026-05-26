import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  GestureResponderEvent,
  PanResponder,
  PanResponderGestureState,
  View,
  useWindowDimensions,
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
import { EMOTIONS, type Emotion } from '../src/data/emotions';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const HUB_BASE_R = 128;

// Fixed viewBox dimensions: max outer radius = 240 * 1.6 = 384, anchored at bottom.
const VB_X = 0;
const VB_Y_TOP = 396;
const VB_WIDTH = 375;
const VB_HEIGHT = 384;

// ---------- Geometry ----------

const VB_W = 375;
const VB_H = 780;
const CX = VB_W / 2;
const CY = VB_H;            // center sits at the bottom edge
const ARC_START = 0;        // right side of the half-arc (0 deg, math convention)
const ARC_END = 360;        // full circle
const ARC_SPAN = ARC_END - ARC_START;

type Ring = 'core' | 'nuance' | 'symptom';
type Stage = 'core' | 'nuance' | 'symptom' | 'done';
type Direction = 'inside-out' | 'outside-in';

type RingLayout = Record<Ring, [number, number]>;

// State -> ring sizes. Each state expands the active ring outward and
// collapses already-chosen rings into thin bands near the center.
function getRingLayout(stage: Stage, direction: Direction): RingLayout {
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
  // done — three roughly even bands
  return { core: [99, 184], nuance: [195, 280], symptom: [293, 384] };
}

// ---------- Color ----------
// Continuous spectrum mapped across the full circle. Each segment computes
// its color from the *angular* center, not from its category — adjacent
// segments share an edge angle so colors meet smoothly (no hard breaks).

// Unwrap hues so interpolation crosses the wheel monotonically.
// Yellow=75 -> Anger=25 -> Surprise=-10(=350) -> Fear=-65(=295) -> Sadness=-125(=235) -> Disgust=-205(=155),
// then mirror back around the hidden half of the circle so the gradient wraps smoothly.
const HUE_KEYS_UNWRAPPED: { a: number; h: number }[] = [
  { a: 360, h: 75 },
  { a: 345, h: 75 },
  { a: 315, h: 25 },
  { a: 285, h: -10 },
  { a: 270, h: -65 },
  { a: 225, h: -125 },
  { a: 180, h: -205 },
  { a: 165, h: -205 },
  { a: 135, h: -125 },
  { a: 105, h: -65 },
  { a: 75, h: -10 },
  { a: 45, h: 25 },
  { a: 15, h: 75 },
  { a: 0, h: 75 },
];

function hueAt(angle: number): number {
  for (let i = 0; i < HUE_KEYS_UNWRAPPED.length - 1; i++) {
    const a = HUE_KEYS_UNWRAPPED[i];
    const b = HUE_KEYS_UNWRAPPED[i + 1];
    if (angle <= a.a && angle >= b.a) {
      const t = (a.a - angle) / Math.max(1e-6, a.a - b.a);
      return a.h + (b.h - a.h) * t;
    }
  }
  return 75;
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

export function colorAt(
  angle: number,
  ring: Ring,
  isActive: boolean,
  isSelected: boolean,
  isDimmed: boolean,
): string {
  const h = hueAt(angle);
  const base =
    ring === 'core'
      ? { l: 0.72, c: 0.13 }
      : ring === 'nuance'
        ? { l: 0.65, c: 0.16 }
        : { l: 0.58, c: 0.18 };
  let { l, c } = base;
  if (isSelected) {
    l -= 0.03;
    c += 0.04;
  }
  if (isDimmed) {
    l = 0.95;
    c = 0.015;
  }
  if (isActive && !isSelected) {
    l += 0.0;
    c += 0.005;
  }
  return oklchToHex(l, c, h);
}

// ---------- SVG helpers ----------

function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}

function wedgePath(rIn: number, rOut: number, aStart: number, aEnd: number): string {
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

export interface EmotionWheelProps {
  direction: Direction;
  selections: { core: number | null; nuance: number | null; symptom: number | null };
  stage: Stage;
  onPick: (ring: string, seg: SegmentData) => void;
  onDeselect: (ring: string) => void;
  onHover: (ring: string, seg: SegmentData | null) => void;
  rotation: number;
  setRotation: (updater: (r: number) => number) => void;
}

export default function EmotionWheel(props: EmotionWheelProps) {
  const { direction, selections, stage, onPick, onDeselect, rotation, setRotation } = props;
  const { width: screenWidth } = useWindowDimensions();
  const wheelHeight = screenWidth * 0.55;

  const segments = useMemo(() => buildSegments(EMOTIONS), []);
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

  useEffect(() => {
    const target = getRingLayout(stage, direction);
    const timing = (val: Animated.Value, to: number) =>
      Animated.timing(val, {
        toValue: to,
        duration: 400,
        easing: Easing.out(Easing.cubic),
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
    composite.start();
    return () => composite.stop();
  }, [stage, direction, anims]);

  function getCurrentRadii(ring: Ring): [number, number] {
    if (ring === 'core') return [animLayout.coreInner, animLayout.coreOuter];
    if (ring === 'nuance') return [animLayout.nuanceInner, animLayout.nuanceOuter];
    return [animLayout.symptomInner, animLayout.symptomOuter];
  }

  // ----- Hub radius animation -----

  const hubRadius = useRef(new Animated.Value(HUB_BASE_R)).current;
  useEffect(() => {
    const factor = stage === 'nuance' ? 0.75 : stage === 'symptom' ? 0.55 : 1;
    const spring = Animated.spring(hubRadius, {
      toValue: HUB_BASE_R * factor,
      damping: 22,
      stiffness: 90,
      mass: 1,
      useNativeDriver: false,
    });
    spring.start();
    return () => spring.stop();
  }, [stage, hubRadius]);

  // ----- Tap pulse -----

  const tapScale = useRef(new Animated.Value(1)).current;
  const [pulsingSeg, setPulsingSeg] = useState<{ ring: Ring; id: number } | null>(null);

  function pulseSegment(ring: Ring, id: number) {
    setPulsingSeg({ ring, id });
    tapScale.setValue(1);
    Animated.sequence([
      Animated.timing(tapScale, { toValue: 1.08, duration: 80, useNativeDriver: false }),
      Animated.spring(tapScale, {
        toValue: 1,
        damping: 12,
        stiffness: 200,
        mass: 1,
        useNativeDriver: false,
      }),
    ]).start(() => {
      setPulsingSeg(null);
    });
  }

  // ----- Ring contents (which segs to render, with adjusted angular extents) -----

  function spreadAcross(items: SegmentData[], totalSpan: number, anchor: number): SegmentData[] {
    const each = totalSpan / items.length;
    return items.map((s, i) => ({
      ...s,
      aStart: anchor - (i + 1) * each,
      aEnd: anchor - i * each,
    }));
  }

  function ringContents(ringName: Ring): SegmentData[] {
    const all = segments[ringName];
    const { core: selCore, nuance: selNu, symptom: selSym } = selections;

    if (ringName === 'core') {
      if (selCore != null) {
        return all.map((s) => ({ ...s, dimmedBackground: s.idx !== selCore }));
      }
      if (direction === 'outside-in' && selNu != null) {
        const parentCore = segments.nuance[selNu].parent;
        return [{ ...segments.core[parentCore], aStart: ARC_START, aEnd: ARC_END }];
      }
      return all.map((s) => ({ ...s }));
    }

    if (ringName === 'nuance') {
      if (selNu != null) {
        return [{ ...segments.nuance[selNu], aStart: ARC_START, aEnd: ARC_END }];
      }
      if (selCore != null) {
        const sibs = segments.nuance.filter((n) => n.parent === selCore);
        return spreadAcross(sibs, ARC_SPAN, ARC_END);
      }
      if (direction === 'outside-in' && selSym != null) {
        const parentNu = segments.symptom[selSym].parent;
        return [{ ...segments.nuance[parentNu], aStart: ARC_START, aEnd: ARC_END }];
      }
      return all.map((s) => ({ ...s }));
    }

    // symptom
    if (selSym != null) {
      return [{ ...segments.symptom[selSym], aStart: ARC_START, aEnd: ARC_END }];
    }
    if (selNu != null) {
      const sibs = segments.symptom.filter((sy) => sy.parent === selNu);
      return spreadAcross(sibs, ARC_SPAN, ARC_END);
    }
    return all.map((s) => ({ ...s }));
  }

  const coreContents = ringContents('core');
  const nuanceContents = ringContents('nuance');
  const symptomContents = ringContents('symptom');

  // Refs for tap hit-testing (PanResponder closure must see current values).
  const activeRingRef = useRef<Ring | null>(activeRing);
  const contentsRef = useRef<Record<Ring, SegmentData[]>>({
    core: coreContents,
    nuance: nuanceContents,
    symptom: symptomContents,
  });
  const rotationRef = useRef<number>(rotation);
  const selectionsRef = useRef(selections);
  activeRingRef.current = activeRing;
  contentsRef.current = { core: coreContents, nuance: nuanceContents, symptom: symptomContents };
  rotationRef.current = rotation;
  selectionsRef.current = selections;

  // ----- Drag-to-spin -----

  const dragRef = useRef({
    lastAngle: 0,
    lastTime: 0,
    velocity: 0,
    moved: 0,
    startPt: { x: 0, y: 0 },
  });

  const containerRef = useRef<View>(null);
  const centerRef = useRef({ cx: 0, cy: 0 });

  function refreshCenter() {
    containerRef.current?.measureInWindow((x, y, w, h) => {
      // viewBox bottom-middle (CX, CY) maps to the SVG element's bottom-middle
      // on screen via preserveAspectRatio="xMidYMax meet".
      centerRef.current = { cx: x + w / 2, cy: y + h };
    });
  }

  function ptAngle(pageX: number, pageY: number): number {
    const c = centerRef.current;
    return (Math.atan2(-(pageY - c.cy), pageX - c.cx) * 180) / Math.PI;
  }

  // ----- Momentum via Animated.decay (parent state stays canonical) -----

  const decayAnim = useRef(new Animated.Value(0)).current;
  const decayLastRef = useRef(0);
  const decayListenerRef = useRef<string | null>(null);
  const centerAnim = useRef(new Animated.Value(0)).current;
  const centerListenerRef = useRef<string | null>(null);

  function stopCenterAnimation() {
    centerAnim.stopAnimation();
    if (centerListenerRef.current) {
      centerAnim.removeListener(centerListenerRef.current);
      centerListenerRef.current = null;
    }
  }

  function stopMomentum() {
    decayAnim.stopAnimation();
    if (decayListenerRef.current) {
      decayAnim.removeListener(decayListenerRef.current);
      decayListenerRef.current = null;
    }
    stopCenterAnimation();
  }

  function startMomentum(degPerFrame: number) {
    stopMomentum();
    decayAnim.setValue(0);
    decayLastRef.current = 0;
    decayListenerRef.current = decayAnim.addListener(({ value }) => {
      const delta = value - decayLastRef.current;
      decayLastRef.current = value;
      setRotation((r) => r + delta);
    });
    Animated.decay(decayAnim, {
      velocity: degPerFrame / 16, // web stored deg/frame; Animated.decay takes deg/ms
      deceleration: 0.94,
      useNativeDriver: false,
    }).start(() => {
      if (decayListenerRef.current) {
        decayAnim.removeListener(decayListenerRef.current);
        decayListenerRef.current = null;
      }
    });
  }

  function centerSegment(seg: SegmentData) {
    stopCenterAnimation();
    const segCenter = (seg.aStart + seg.aEnd) / 2;
    const targetRotation = segCenter - 90;
    centerAnim.setValue(rotationRef.current);
    centerListenerRef.current = centerAnim.addListener(({ value }) => {
      rotationRef.current = value;
      setRotation(() => value);
    });
    Animated.timing(centerAnim, {
      toValue: targetRotation,
      duration: 350,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(() => {
      rotationRef.current = targetRotation;
      if (centerListenerRef.current) {
        centerAnim.removeListener(centerListenerRef.current);
        centerListenerRef.current = null;
      }
    });
  }

  useEffect(() => {
    return () => stopMomentum();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- Hit-testing for tap-to-pick -----

  function hitTest(pageX: number, pageY: number): { ring: Ring; seg: SegmentData } | null {
    const c = centerRef.current;
    if (c.cx === 0 && c.cy === 0) return null;
    const dxScreen = pageX - c.cx;
    const dyScreen = pageY - c.cy;
    // SVG element is screenWidth × wheelHeight, viewBox is VB_WIDTH × VB_HEIGHT
    // with preserveAspectRatio="xMidYMax meet". The fit factor is min of the
    // two axis ratios; "meet" centers horizontally (xMid) and pins to bottom
    // (yMax), so the bottom-middle of the element maps to (CX, CY) in viewBox.
    const scale = Math.min(screenWidth / VB_WIDTH, wheelHeight / VB_HEIGHT);
    const dxVb = dxScreen / scale;
    const dyVb = dyScreen / scale;
    const r = Math.sqrt(dxVb * dxVb + dyVb * dyVb);
    const angleMath = (Math.atan2(-dyVb, dxVb) * 180) / Math.PI;
    // Visual rotation is SVG-clockwise; invert it to recover the segment-frame angle.
    let segAngle = angleMath + rotationRef.current;
    segAngle = ((segAngle % 360) + 360) % 360;
    if (segAngle < ARC_START || segAngle > ARC_END) return null;

    const rings: Ring[] = ['core', 'nuance', 'symptom'];
    for (const ringName of rings) {
      const [rIn, rOut] = getCurrentRadii(ringName);
      if (r < rIn || r > rOut) continue;
      const contents = contentsRef.current[ringName];
      for (const seg of contents) {
        if (segAngle >= seg.aStart && segAngle <= seg.aEnd) {
          return { ring: ringName, seg };
        }
      }
    }
    return null;
  }

  // ----- PanResponder -----

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        stopMomentum();
        refreshCenter();
        const pageX = e.nativeEvent.pageX;
        const pageY = e.nativeEvent.pageY;
        dragRef.current = {
          lastAngle: ptAngle(pageX, pageY),
          lastTime: Date.now(),
          velocity: 0,
          moved: 0,
          startPt: { x: pageX, y: pageY },
        };
      },
      onPanResponderMove: (e: GestureResponderEvent, _g: PanResponderGestureState) => {
        const pageX = e.nativeEvent.pageX;
        const pageY = e.nativeEvent.pageY;
        const d = dragRef.current;
        const a = ptAngle(pageX, pageY);
        let delta = a - d.lastAngle;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        d.lastAngle = a;
        const now = Date.now();
        const dt = Math.max(1, now - d.lastTime);
        d.lastTime = now;
        d.velocity = -delta * (16 / dt);
        d.moved = Math.max(d.moved, Math.hypot(pageX - d.startPt.x, pageY - d.startPt.y));
        setRotation((r) => r - delta);
      },
      onPanResponderRelease: (e: GestureResponderEvent) => {
        const d = dragRef.current;
        if (d.moved <= 8) {
          const hit = hitTest(e.nativeEvent.pageX, e.nativeEvent.pageY);
          if (hit) {
            const selectedId =
              hit.ring === 'core'
                ? hit.seg.idx
                : hit.seg.globalIdx ?? hit.seg.idx;
            if (selectionsRef.current[hit.ring] === selectedId) {
              onDeselect(hit.ring);
            } else {
              onPick(hit.ring, hit.seg);
              pulseSegment(hit.ring, selectedId);
              centerSegment(hit.seg);
            }
          }
          return;
        }
        if (Math.abs(d.velocity) > 0.5) startMomentum(d.velocity);
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  // ----- Rendering -----

  function renderRing(ringName: Ring) {
    const [rIn, rOut] = getCurrentRadii(ringName);
    const isActiveRing = activeRing === ringName;
    const contents =
      ringName === 'core' ? coreContents : ringName === 'nuance' ? nuanceContents : symptomContents;
    // Labels become illegible when the ring is densely packed.
    const showLabels = contents.length <= 8;

    const fills: React.ReactNode[] = [];
    const overlays: React.ReactNode[] = [];

    contents.forEach((s) => {
      const { aStart, aEnd } = s;

      const isSelectedSeg =
        (ringName === 'core' && selections.core === s.idx) ||
        (ringName === 'nuance' && selections.nuance === s.globalIdx) ||
        (ringName === 'symptom' && selections.symptom === s.globalIdx);

      const isDimmed =
        !isActiveRing &&
        !isSelectedSeg &&
        ((ringName === 'core' && selections.core != null && selections.core !== s.idx) ||
          (ringName === 'nuance' && selections.nuance != null && selections.nuance !== s.globalIdx) ||
          (ringName === 'symptom' && selections.symptom != null && selections.symptom !== s.globalIdx));

      const fill = colorAt(s.identityAngle, ringName, isActiveRing, isSelectedSeg, isDimmed);
      const path = wedgePath(rIn, rOut, aStart, aEnd);
      const labelR = (rIn + rOut) / 2;
      const labelPath = labelArcPath(labelR, aStart, aEnd);
      const segIdNum = ringName === 'core' ? s.idx : s.globalIdx ?? s.idx;
      const segId = `seg-${ringName}-${segIdNum}`;
      const isPulsingThisSeg =
        pulsingSeg !== null && pulsingSeg.ring === ringName && pulsingSeg.id === segIdNum;

      if (isPulsingThisSeg) {
        const midA = (aStart + aEnd) / 2;
        const segCenter = polar(CX, CY, (rIn + rOut) / 2, midA);
        fills.push(
          <AnimatedPath
            key={segId + '-fill'}
            d={path}
            fill={fill}
            opacity={s.dimmedBackground ? 0.3 : 1}
            scale={tapScale}
            originX={segCenter.x}
            originY={segCenter.y}
          />,
        );
      } else {
        fills.push(
          <Path key={segId + '-fill'} d={path} fill={fill} opacity={s.dimmedBackground ? 0.3 : 1} />,
        );
      }

      overlays.push(
        <G key={segId}>
          <Path
            d={path}
            fill="transparent"
            stroke={isSelectedSeg ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.3)'}
            strokeWidth={isSelectedSeg ? 1.2 : 0.4}
          />
          <Path id={`${segId}-arc`} d={labelPath} fill="none" stroke="none" />
          {showLabels && (
            <SvgText
              fontSize={ringName === 'symptom' ? 9.5 : ringName === 'nuance' ? 12 : 15}
              fontWeight={ringName === 'core' ? '600' : '500'}
              fill={isDimmed ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.92)'}
              letterSpacing={0.13}
              textAnchor="middle"
            >
              <TextPath href={`#${segId}-arc`} startOffset="50%">
                {s.name}
              </TextPath>
            </SvgText>
          )}
        </G>,
      );
    });

    // Ring opacity hierarchy.
    // Initial (no selections yet): all rings full.
    // After 1 selection: active=1.0, previously-selected=0.5, untouched=0.6.
    // After 2 selections: active=1.0, last-selected=0.5, oldest-selected=0.35.
    // Done: all rings 0.7.
    let ringOpacity: number;
    if (stage === 'done') {
      ringOpacity = 0.7;
    } else {
      const anySelected =
        selections.core != null || selections.nuance != null || selections.symptom != null;
      if (!anySelected) {
        ringOpacity = 1.0;
      } else if (ringName === stage) {
        ringOpacity = 1.0;
      } else {
        const order: Ring[] =
          direction === 'inside-out' ? ['core', 'nuance', 'symptom'] : ['symptom', 'nuance', 'core'];
        const activeIdx = order.indexOf(stage as Ring);
        const ringIdx = order.indexOf(ringName);
        if (ringIdx < activeIdx) {
          ringOpacity = activeIdx - ringIdx === 1 ? 0.5 : 0.35;
        } else {
          ringOpacity = 0.6;
        }
      }
    }

    return {
      fills: <G opacity={ringOpacity}>{fills}</G>,
      overlays,
    };
  }

  const sym = renderRing('symptom');
  const nu = renderRing('nuance');
  const co = renderRing('core');

  return (
    <View
      ref={containerRef}
      style={{ width: screenWidth, height: wheelHeight }}
      onLayout={refreshCenter}
      {...panResponder.panHandlers}
    >
      <Svg
        width={screenWidth}
        height={wheelHeight}
        viewBox={`${VB_X} ${VB_Y_TOP} ${VB_WIDTH} ${VB_HEIGHT}`}
        preserveAspectRatio="xMidYMax meet"
        // @ts-expect-error react-native-svg renders overflow but its SvgProps omit it.
        overflow="visible"
      >
        <Defs>
          <RadialGradient
            id="center-glow"
            cx={CX}
            cy={CY}
            r={144}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="rgba(255,255,255,0.95)" />
            <Stop offset="65%" stopColor="rgba(255,255,255,0.7)" />
            <Stop offset="100%" stopColor="rgba(255,255,255,0.0)" />
          </RadialGradient>
        </Defs>

        <G rotation={rotation} originX={CX} originY={CY}>
          {sym.fills}
          {nu.fills}
          {co.fills}
          {sym.overlays}
          {nu.overlays}
          {co.overlays}
        </G>

        <AnimatedCircle cx={CX} cy={CY} r={hubRadius} fill="url(#center-glow)" />
        <Circle cx={CX} cy={CY} r={4} fill="rgba(40,38,36,0.4)" />
      </Svg>
    </View>
  );
}
