import React, { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import {
  AccessibilityActionEvent,
  AccessibilityInfo,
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
import { useReduceMotion } from '../../ui/useReduceMotion';
import type { Palette } from '../../theme';
import { colorAt, labelColorOn } from './wheelColors';
import { WHEEL_R, familyArc, fanFor, placesOf, ringsAt, type Ring, type Segment, type WheelLayout, type WheelWords } from './wheelGeometry';
import { labelFloor, planLabel, readsAlongRadius, type LabelPlan } from './wheelLabels';
import { RINGS, SETTLE, inView, mixHex, mixLabel, mixRadii, mixScene, mixWedge, near, type Scene, type Wedge } from './wheelScene';

const HUB_R = 128;
// The dial is drawn around its own center.
const CX = 0;
const CY = 0;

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

export type WheelProps = {
  words: WheelWords;
  palette: Palette;
  layout: WheelLayout;
  /** The family opened up, or null for the whole wheel. */
  open: string | null;
  picked: ReadonlySet<string>;
  /** False when there was no room for it. */
  onPick: (ring: Ring, id: string) => boolean | void;
  /** Steps out of an opened family. */
  onBack: () => void;
  /** A word to explain without picking it: one a finger holds. Null when the next touch lets it go. */
  onHold: (segment: Segment | null) => void;
  /** The word at the top as the person turns the wheel or moves over it with a keyboard. */
  onTurn: (segment: Segment | null) => void;
  /** False once the screen has let go of a held word, so its outline goes with it. */
  describing?: boolean;
  a11y: { label: string; hint: string; /** Names the step to another ring, among a screen reader's actions. */ ring: string; value: (segment: Segment, picked: boolean) => string; /** What a double tap did. `was` when it had been picked before. */ did: (segment: Segment, was: boolean) => string };
};

/** What a ring's words are set in, in points, before the person's text size. */
const LABEL_PT: Record<Ring, number> = { family: 16, feeling: 14, body: 13 };
/** Words on an opened family. */
const OPEN_PT = 16;

/** VoiceOver has these by itself, and would list them by these names. */
const STANDARD = Platform.OS === 'ios' ? [] : [{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }, { name: 'escape' }];

/** The pointer in the gap between the feelings and the body, over the feeling that is at the top. */
const notchAt = ([, r]: [number, number], [rim]: [number, number]) => {
  const tall = Math.min(16, rim - r - 4);
  return `M ${-tall * 0.7} ${-r - 1 - tall} L ${tall * 0.7} ${-r - 1 - tall} L 0 ${-r - 1} Z`;
};

// A browser answers a long press by selecting text or opening a menu. On the wheel it asks what a
// word means.
const webHold =
  Platform.OS === 'web' ? ({ userSelect: 'none', WebkitTouchCallout: 'none' } as unknown as ViewStyle) : null;
const webNoMenu =
  Platform.OS === 'web' ? { onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault() } : null;

/** How long a still finger waits before the wheel says what the word under it means. */
const HOLD_MS = 380;
/** How far ahead a push on an opened family carries it. */
const GLIDE_MS = 160;

const NATIVE_DRIVER = Platform.OS !== 'web';

// Wheel labels use the UI face. Core names are a weight heavier.
const LABEL_FONT = 'Karla_400Regular';
const LABEL_FONT_STRONG = 'Karla_500Medium';

/** Signed shortest difference between two angles, in (-180, 180]. */
function wrap180(d: number): number {
  const x = ((((d + 180) % 360) + 360) % 360) - 180;
  return x === -180 ? 180 : x;
}

export default function EmotionWheel(props: WheelProps) {
  const { words, palette, open, picked } = props;
  const { width, height, scale } = props.layout;
  // On the web every SVG shares the page's ids, and two wheels can be mounted at once.
  const wheelId = useId();
  const reduceMotion = useReduceMotion();
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  // PanResponder is created once; read the latest props and size through refs.
  const propsRef = useRef(props);
  propsRef.current = props;

  // Rotation lives in an Animated value on the native driver. See "Rotation" below.
  const rot = useRef(new Animated.Value(0)).current;
  const rotRef = useRef(0);

  // ----- What is on the dial -----
  // The whole wheel turns freely. Opening a family turns it to the top and spreads its feelings
  // across the arc that is on screen, so none of them needs turning to be reached. The wheel is then
  // tethered: it stretches under a drag and springs back. On a narrow window it opens at the first
  // word and turns as far as the last.

  const openIndex = open === null ? null : words.family.findIndex((f) => f.id === open);
  const tethered = openIndex !== null;
  const rings = ringsAt(scale);
  const sizes = rings[tethered ? 'open' : 'whole'];

  // The rotation that puts the family at the top, by the short way from wherever the wheel is. The
  // wheel is never re-zeroed: the fan is laid out around this angle instead, so nothing can jump.
  const fan = fanFor(openIndex === null ? 0 : words.feeling.filter((s) => s.family === openIndex).length, { width, scale });
  const tether = useRef<{ family: number | null; home: number; slack: number; rest: number }>({ family: null, home: 0, slack: 0, rest: 0 });
  /** As far as a tethered wheel turns by itself. */
  const within = (r: number) => Math.max(tether.current.home - tether.current.slack, Math.min(tether.current.home + tether.current.slack, r));
  if (tether.current.family !== openIndex) {
    const middle = openIndex === null ? 0 : (familyArc(openIndex)[0] + familyArc(openIndex)[1]) / 2;
    const home = openIndex === null ? 0 : rotRef.current + wrap180(middle - 90 - rotRef.current);
    tether.current = { family: openIndex, home, slack: fan.slack, rest: home + fan.slack };
  } else if (tether.current.slack !== fan.slack) {
    // The window changed. It stays at the same word as far as the new range allows.
    tether.current.slack = fan.slack;
    tether.current.rest = within(tether.current.rest);
  }
  const home = tether.current.home;

  // Words follow the system text size and never go below a floor in screen points, whatever the
  // wheel's scale.
  const fontScale = Math.min(PixelRatio.getFontScale(), 1.3);

  const anyFeeling = words.feeling.some((s) => picked.has(s.id)) || words.family.some((s) => picked.has(s.id));
  const anyBody = words.body.some((s) => picked.has(s.id));

  /** How strongly a wedge covers the paper. What is picked stays, and the rest steps back a little. */
  function strengthOf(s: Segment): number {
    if (tethered) return s.ring === 'feeling' ? 1 : s.ring === 'body' ? 0.6 : s.index === openIndex ? 0.85 : 0.25;
    if (picked.has(s.id)) return 1;
    if (s.ring === 'body') return anyBody ? 0.78 : anyFeeling ? 0.84 : 1;
    if (!anyFeeling) return 1;
    const near = s.ring === 'family' && words.feeling.some((f) => f.family === s.index && picked.has(f.id));
    // On dark paper a color at half strength is a middle brown, which no word reads on.
    return near ? 0.9 : palette.scheme === 'dark' ? 0.78 : 0.6;
  }

  function wedgesOf(ring: Ring): Wedge[] {
    const places = placesOf(words, ring, { open: openIndex, picked, fan: [fan.arc[0] + home, fan.arc[1] + home] });
    const [rIn, rOut] = sizes[ring];
    return words[ring].map((s, i) => {
      const { a0, a1, shown, hue } = places[i];
      const on = picked.has(s.id);
      const fill = colorAt(hue, s.ring, on);
      const alpha = shown ? strengthOf(s) : 0;
      // The body waits as a plain band while a family is open.
      const label =
        shown && !(tethered && ring === 'body')
          ? planLabel({
              name: s.name,
              strong: ring === 'family',
              rIn,
              rOut,
              aStart: a0,
              aEnd: a1,
              size: ((tethered && ring === 'feeling' ? OPEN_PT : LABEL_PT[ring]) * fontScale) / scale,
              minSize: labelFloor(scale) / scale,
              radialOnly: readsAlongRadius(ring),
            })
          : null;
      return {
        a0,
        a1,
        fill,
        alpha,
        shown: shown ? 1 : 0,
        edge: on ? 1 : 0,
        label,
        // Ink or white against what the eye actually sees: the fill thinned over the paper.
        labelColor: labelColorOn(mixHex(palette.bg, fill, alpha)),
        labelOn: label ? 1 : 0,
      };
    });
  }

  const scene = useMemo<Scene>(
    () => ({
      radii: sizes,
      hub: HUB_R * (tethered ? 0.75 : 1),
      rings: { family: wedgesOf('family'), feeling: wedgesOf('feeling'), body: wedgesOf('body') },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [words, openIndex, picked, palette, scale, width, fontScale, home],
  );

  // ----- From one look to the next -----
  // One clock moves everything a tap sets off: ring sizes, wedge edges, colors and words. It starts
  // from whatever is on screen, so a second tap mid-way simply bends the movement.

  const size = `${scale} ${width} ${fontScale} ${palette.scheme}`;
  const flow = useRef({ source: scene, from: scene, to: scene, t: 1, turn: 0, size, words });
  if (flow.current.source !== scene) {
    const f = flow.current;
    // A new phone size, language or appearance is not a movement.
    const jump = reduceMotion || f.size !== size || f.words !== words;
    const from = jump ? scene : mixScene(f.from, f.to, f.t);
    const to = jump ? scene : near(scene, from);
    flow.current = { source: scene, from: jump ? to : from, to, t: jump ? 1 : 0, turn: rotRef.current, size, words };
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
    if (tethered) goHome();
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

  /** The words of a ring that are on the dial, where they are headed. */
  const contentsOf = (ring: Ring) =>
    propsRef.current.words[ring].flatMap((s, i) => {
      const w = flow.current.to.rings[ring][i];
      return w.shown ? [{ seg: s, middle: (w.a0 + w.a1) / 2 }] : [];
    });

  // Read by the gesture handlers, which are created once.
  const tetheredRef = useRef(tethered);
  tetheredRef.current = tethered;

  // ----- Touch -----
  // The wedge under the finger darkens the moment it is touched, before the tap is decided.
  const [pressed, setPressed] = useState<string | null>(null);

  // ----- Rotation: a weighted dial with detents -----
  // Rotation lives in an Animated value on the native driver, so dragging,
  // coasting and settling never re-render React. Degrees, clockwise positive.

  const NATIVE = NATIVE_DRIVER;
  const runningRef = useRef<Animated.CompositeAnimation | null>(null);
  /** The last throw. What moves the wheel otherwise is on its way to a word. */
  const coasting = useRef<Animated.CompositeAnimation | null>(null);
  const lastTickRef = useRef<{ id: string | null; t: number }>({ id: null, t: 0 });

  /** The feeling nearest the top for a rotation. */
  function detentAt(r: number): { seg: Segment; target: number } | null {
    let best: { seg: Segment; target: number } | null = null;
    let bestD = Infinity;
    for (const { seg, middle } of contentsOf('feeling')) {
      const d = wrap180(middle - 90 - r);
      if (Math.abs(d) < bestD) {
        bestD = Math.abs(d);
        best = { seg, target: r + d };
      }
    }
    return best;
  }

  /** The person set the wheel turning, so the word at the top is worth saying. */
  const turning = useRef(false);

  // A click each time another feeling passes the top while the wheel turns freely, like the detents
  // of a physical dial, and its name in full above the wheel.
  function tickAt(r: number) {
    if (tetheredRef.current || !turning.current) return;
    const seg = detentAt(r)?.seg;
    if (!seg || seg.id === lastTickRef.current.id) return;
    const now = Date.now();
    if (Platform.OS !== 'web' && now - lastTickRef.current.t > 35) Haptics.selectionAsync().catch(() => {});
    lastTickRef.current = { id: seg.id, t: now };
    propsRef.current.onTurn(seg);
  }

  useEffect(() => {
    const sub = rot.addListener(({ value }) => {
      rotRef.current = value;
      tickAt(value);
    });
    return () => rot.removeListener(sub);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Where it stopped comes back from the phone a moment later. What is known here until then can be some frames old. */
  function stopRotation(then: (at: number) => void = (at) => (rotRef.current = at)): void {
    runningRef.current?.stop();
    runningRef.current = null;
    rot.stopAnimation(then);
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
    // It is somewhere else at once, so where it stopped no longer counts.
    stopRotation(() => undefined);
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
    const { rest } = tether.current;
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
    coasting.current = coast;
    coast.start(({ finished }) => {
      if (!finished) return;
      runningRef.current = null;
      springTo(target, Math.sign(v) * 0.006);
    });
  }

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

  function hitTest(pageX: number, pageY: number): Segment | null {
    const c = centerRef.current;
    if (c.cx === 0 && c.cy === 0) return null;
    const { layout: size, words: all } = propsRef.current;
    const { from, to, t } = flow.current;
    const radii = mixRadii(from, to, t);
    const dx = (pageX - c.cx) / size.scale;
    const dy = (pageY - c.cy) / size.scale;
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
        if (a1 > a0 && (((a - a0) % 360) + 360) % 360 <= a1 - a0) return all[ringName][i];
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
    caught: false,
    raw: 0,
    lastAngle: 0,
    moved: 0,
    start: { x: 0, y: 0 },
    samples: [] as { t: number; v: number }[],
  });

  /** Whether a finger is down. */
  const held = useRef(false);

  /** The word last picked on the wheel itself. */
  const own = useRef<string | null>(null);
  const before = useRef<ReadonlySet<string> | null>(null);
  // A word chosen in the list is brought to the top, so the wheel shows what was picked.
  useEffect(() => {
    const was = before.current;
    before.current = picked;
    const added = [...picked].find((id) => !was?.has(id));
    if (!added || added === own.current || tetheredRef.current) return;
    const found = RINGS.flatMap(contentsOf).find((x) => x.seg.id === added);
    if (!found) return;
    turning.current = false;
    const target = rotRef.current + wrap180(found.middle - 90 - rotRef.current);
    // A draft from last time is simply there.
    if (was) springTo(target);
    else jumpTo(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);

  function pick(seg: Segment) {
    own.current = seg.id;
    const took = propsRef.current.onPick(seg.ring, seg.id) !== false;
    // A word there was no room for does not feel like one that was picked.
    if (took && Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    return took;
  }

  /** A double tap of VoiceOver. The wheel has one place, so what changed is said. Before the first swipe it goes to the first word. */
  function tapped() {
    if (!atCursor) return step(1);
    const was = picked.has(atCursor.id);
    // What was full is said by the line over the wheel.
    if (pick(atCursor)) AccessibilityInfo.announceForAccessibility(props.a11y.did(atCursor, was));
  }

  // ----- Press and hold: what a word means -----
  // Holding still on a segment describes it instead of picking it. It stays described after the
  // finger lifts, long enough to read, until the wheel is touched again.

  const [described, setDescribed] = useState<string | null>(null);
  const holdRef = useRef<{ timer: ReturnType<typeof setTimeout> | null; on: boolean; now: boolean }>({
    timer: null,
    on: false,
    now: false,
  });
  const endHoldTimer = () => {
    if (holdRef.current.timer) clearTimeout(holdRef.current.timer);
    holdRef.current.timer = null;
  };
  useEffect(() => endHoldTimer, []);

  function letGo() {
    const h = holdRef.current;
    if (!h.on) return;
    propsRef.current.onHold(null);
    h.on = false;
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
      h.on = true;
      setPressed(null);
      setDescribed(hit.id);
      if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
      propsRef.current.onHold(hit);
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
        const { pageX, pageY } = e.nativeEvent;
        setCursor(null);
        touchDown(pageX, pageY, moving);
        const from = rotRef.current;
        // A hand on a wheel that was thrown stops it, and means no word.
        const caught = moving && runningRef.current === coasting.current;
        const touch = {
          base: from,
          caught,
          raw: 0,
          lastAngle: ptAngle(pageX, pageY),
          moved: 0,
          start: { x: pageX, y: pageY },
          samples: [{ t: Date.now(), v: from }],
        };
        drag.current = touch;
        held.current = true;
        // The finger holds the wheel where it really stopped. From an older place it would jump as the finger moves.
        stopRotation((at) => {
          touch.base += at - from;
          touch.samples.forEach((s) => (s.v += at - from));
          if (drag.current === touch && touch.raw === 0) rotRef.current = at;
        });
        refreshCenter(() => {
          if (drag.current !== touch || !held.current || touch.moved > 6) return;
          touch.lastAngle = ptAngle(pageX, pageY);
          const under = hitTest(pageX, pageY);
          if (!caught) setPressed(under?.id ?? null);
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
        turning.current = true;
        // A counterclockwise finger (positive math angle) turns the wheel counterclockwise.
        d.raw -= delta;
        const free = d.base + d.raw;
        // Past its last word it stretches. It may have been caught out there already.
        const { home: at, slack } = tether.current;
        const end = d.raw > 0 ? Math.max(at + slack, d.base) : Math.min(at - slack, d.base);
        const past = d.raw > 0 ? Math.max(0, free - end) : Math.min(0, free - end);
        const value = tetheredRef.current && past !== 0 ? end + rubber(past) : free;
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
        if (holdRef.current.now) return;
        if (d.moved <= 6) {
          const { pageX, pageY } = e.nativeEvent;
          refreshCenter(() => {
            const hit = hitTest(pageX, pageY);
            // The touch stopped the wheel. Let it finish its turn, whatever the tap goes on to do.
            if (tetheredRef.current) goHome();
            else if (!hit || d.caught) fling(rotRef.current, 0);
            if (hit && !d.caught) pick(hit);
          });
          return;
        }
        // Release velocity from the last ~80ms of movement, in deg/ms.
        const first = d.samples[0];
        const last = d.samples[d.samples.length - 1];
        const dt = Math.max(1, last.t - first.t);
        let v = Date.now() - last.t > 60 ? 0 : (last.v - first.v) / dt;
        v = Math.max(-2.5, Math.min(2.5, v));
        if (tetheredRef.current) {
          tether.current.rest = within(rotRef.current + v * GLIDE_MS);
          springTo(tether.current.rest, v);
        }
        else fling(rotRef.current, v);
      },
      onPanResponderTerminate: () => {
        held.current = false;
        setPressed(null);
        endHoldTimer();
        if (holdRef.current.now) return;
        if (tetheredRef.current) goHome();
        else fling(rotRef.current, 0);
      },
    }),
  ).current;

  // ----- Screen readers and keyboards: the wheel is one adjustable control -----
  // Swiping up or down, or the left and right arrows, moves through a ring; the wheel turns to show
  // each word and its meaning is read out. Double tap, Enter or Space picks it. With a keyboard the
  // up and down arrows change ring and Escape steps out of a family.

  // Each view of the wheel starts afresh. A place kept from the last view is ignored at once, because
  // the next key can come before an effect could clear it.
  const [place, setCursor] = useState<{ ring: Ring; index: number; open: string | null } | null>(null);
  const cursor = place?.open === open ? place : null;
  const atCursor = cursor ? words[cursor.ring][cursor.index] : null;

  function moveTo(ring: Ring, seg: Segment, middle: number) {
    setCursor({ ring, index: seg.index, open });
    if (tetheredRef.current) {
      tether.current.rest = within(rotRef.current + wrap180(middle - 90 - rotRef.current));
      goHome();
    } else {
      turning.current = false;
      springTo(rotRef.current + wrap180(middle - 90 - rotRef.current));
    }
    props.onTurn(seg);
  }

  function step(by: 1 | -1) {
    const ring: Ring = cursor?.ring ?? (tethered ? 'feeling' : 'family');
    const items = contentsOf(ring);
    if (items.length === 0) return;
    const at = cursor ? items.findIndex((x) => x.seg.index === cursor.index) : by === 1 ? -1 : 0;
    const next = items[(at + by + items.length) % items.length];
    moveTo(ring, next.seg, next.middle);
  }

  /** To the word in the next ring that is nearest to this one. */
  function changeRing(by: 1 | -1) {
    if (tethered) return;
    const ring = RINGS[RINGS.indexOf(cursor?.ring ?? 'family') + (cursor ? by : 0)];
    if (ring) moveNear(ring);
  }

  /** To the word in a ring that is nearest to the top. */
  function moveNear(ring: Ring) {
    const [first, ...rest] = contentsOf(ring);
    const off = (x: { middle: number }) => Math.abs(wrap180(x.middle - 90 - rotRef.current));
    const nearest = rest.reduce((best, x) => (off(x) < off(best) ? x : best), first);
    moveTo(ring, nearest.seg, nearest.middle);
  }

  /** From the families to the feelings, to the body and around again. */
  function nextRing() {
    moveNear(RINGS[(RINGS.indexOf(cursor?.ring ?? 'family') + 1) % RINGS.length]);
  }

  function onAccessibilityAction(e: AccessibilityActionEvent) {
    const name = e.nativeEvent.actionName;
    if (name === 'increment') step(1);
    else if (name === 'decrement') step(-1);
    else if (name === 'ring' && !tethered) nextRing();
    else if (name === 'activate' && atCursor) pick(atCursor);
    else if (name === 'escape' && tethered) props.onBack();
  }

  const KEYS: Record<string, () => void> = {
    ArrowRight: () => step(1),
    ArrowLeft: () => step(-1),
    ArrowUp: () => changeRing(1),
    ArrowDown: () => changeRing(-1),
    Enter: () => atCursor && pick(atCursor),
    ' ': () => atCursor && pick(atCursor),
    Escape: () => props.onBack(),
  };
  const value = atCursor ? props.a11y.value(atCursor, picked.has(atCursor.id)) : undefined;
  // react-native-web has no `accessibilityValue` text and no keys for an adjustable control.
  const forWeb =
    Platform.OS === 'web'
      ? {
          tabIndex: 0,
          'aria-valuemin': 1,
          'aria-valuemax': cursor ? words[cursor.ring].length : words.family.length,
          'aria-valuenow': (cursor?.index ?? 0) + 1,
          'aria-valuetext': value ?? props.a11y.hint,
          onKeyDown: (e: { key: string; preventDefault: () => void }) => {
            const act = KEYS[e.key];
            if (!act || (e.key === 'Escape' && !tethered)) return;
            e.preventDefault();
            act();
          },
        }
      : null;

  // ----- Rendering -----

  const sepColor = palette.scheme === 'dark' ? 'rgba(23,20,15,0.6)' : 'rgba(255,255,255,0.45)';
  const selColor = palette.scheme === 'dark' ? palette.bg : '#ffffff';
  const { from, to, t, turn } = flow.current;
  const radii = mixRadii(from, to, t);
  const settled = tethered ? tether.current.rest : turn;
  const fills: React.ReactNode[] = [];
  const edges: React.ReactNode[] = [];
  const labels: React.ReactNode[] = [];
  // Outer ring first, so the rings nearer the hub lie over it.
  for (const ringName of [...RINGS].reverse()) {
    const ring = { from: from.radii[ringName], to: to.radii[ringName] };
    words[ringName].forEach((s, i) => {
      const a = from.rings[ringName][i];
      const b = to.rings[ringName][i];
      // What stays below the edge of the phone goes straight to its new place and is left alone.
      const at = t < 1 && (inView(a, turn) || inView(b, settled)) ? t : 1;
      const w = mixWedge(a, b, at, ring);
      if (w.shown < 0.004) return;
      const key = s.id;
      const d = wedgePath(...(at === 1 ? ring.to : radii[ringName]), w.a0, w.a1);
      const outlined = described === key && props.describing !== false;
      const here = atCursor?.id === key;
      const heavy = w.edge > 0.5 || outlined || here;
      fills.push(<WedgeShape key={key} d={d} fill={w.fill} opacity={w.alpha} />);
      edges.push(
        <WedgeShape
          key={key}
          d={d}
          fill={pressed === key ? palette.ink : 'transparent'}
          fillOpacity={pressed === key ? 0.12 : 1}
          stroke={outlined || here || (heavy && ringName === 'body') ? labelColorOn(mixHex(palette.bg, w.fill, w.alpha)) : heavy ? selColor : sepColor}
          // The lines between wedges are dark in dark mode, so the outline has to be heavier there.
          strokeWidth={outlined || here ? (palette.scheme === 'dark' ? 4 : 2) : heavy ? 1.5 : 0.6}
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
            family={ringName === 'family' ? LABEL_FONT_STRONG : LABEL_FONT}
            color={color}
            opacity={opacity}
          />,
        );
      });
    });
  }

  // The rotating disc is a square around the wheel's center, which sits on
  // the bottom edge of the window; the window clips everything below.
  const R = WHEEL_R * scale;
  const rotate = rot.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] });

  return (
    <View
      ref={containerRef}
      style={[{ width, height, alignSelf: 'center', overflow: 'hidden' }, webHold]}
      onLayout={() => refreshCenter()}
      {...webNoMenu}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={props.a11y.label}
      accessibilityHint={props.a11y.hint}
      accessibilityValue={value ? { text: value } : undefined}
      accessibilityActions={tethered ? STANDARD : [...STANDARD, { name: 'ring', label: props.a11y.ring }]}
      // VoiceOver does not send a double tap as an action. Unanswered, it taps the middle of the wheel, on another word.
      onAccessibilityTap={tapped}
      onAccessibilityEscape={tethered ? props.onBack : undefined}
      onAccessibilityAction={onAccessibilityAction}
      {...(forWeb as object)}
      {...panResponder.panHandlers}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: R * 2,
          height: R * 2,
          left: width / 2 - R,
          top: height - R,
          transform: [{ rotate }],
        }}
      >
        <Svg width={R * 2} height={R * 2} viewBox={`${-WHEEL_R} ${-WHEEL_R} ${WHEEL_R * 2} ${WHEEL_R * 2}`}>
          {fills}
          {edges}
          {labels}
        </Svg>
      </Animated.View>

      {/* The hub stays still while the dial turns around it. */}
      <Svg
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, top: 0 }}
        width={width}
        height={height}
        viewBox={`${-width / 2 / scale} ${-WHEEL_R} ${width / scale} ${WHEEL_R}`}
      >
        <Defs>
          <RadialGradient id={`${wheelId}-center-glow`} cx={CX} cy={CY} r={144} gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor={palette.hubGlow} stopOpacity={0.96} />
            <Stop offset="65%" stopColor={palette.hubGlow} stopOpacity={0.72} />
            <Stop offset="100%" stopColor={palette.hubGlow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={CX} cy={CY} r={from.hub + (to.hub - from.hub) * t} fill={`url(#${wheelId}-center-glow)`} />
        {tethered ? null : <Path d={notchAt(rings.whole.feeling, rings.whole.body)} fill={palette.ink} />}
      </Svg>
    </View>
  );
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
