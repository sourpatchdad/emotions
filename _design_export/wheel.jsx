// Wheel.jsx — the half-circle dial.
// Exports: window.Wheel
// Expects window.EMOTIONS, window.React

const { useState, useRef, useEffect, useMemo, useCallback } = React;

// ---------- Geometry ----------

const VB_W = 375;
const VB_H = 780;
const CX = VB_W / 2;
const CY = VB_H;            // center sits at the bottom edge
const ARC_START = 0;        // right side of the half-arc (0 deg, math convention)
const ARC_END = 180;        // left side (180 deg)
const ARC_SPAN = ARC_END - ARC_START;

// Ring radii ranges — see getRingLayout below.

// State -> ring sizes. Each state expands the active ring outward and
// collapses already-chosen rings into thin bands near the center.
// The wheel extends beyond the phone's 375px width — content past the edge
// is clipped by the phone's overflow:hidden, giving the "off the fold"
// half-circle feel from the brief.
function getRingLayout(stage, direction) {
  if (stage === 'core' && direction === 'inside-out') {
    return { core: [62, 138], nuance: [145, 215], symptom: [222, 290] };
  }
  if (stage === 'symptom' && direction === 'outside-in') {
    return { core: [62, 122], nuance: [128, 192], symptom: [200, 290] };
  }
  if (stage === 'nuance' && direction === 'inside-out') {
    return { core: [62, 100], nuance: [108, 248], symptom: [256, 290] };
  }
  if (stage === 'nuance' && direction === 'outside-in') {
    return { core: [62, 96], nuance: [104, 245], symptom: [253, 290] };
  }
  if (stage === 'symptom' && direction === 'inside-out') {
    return { core: [62, 92], nuance: [98, 130], symptom: [138, 290] };
  }
  if (stage === 'core' && direction === 'outside-in') {
    return { core: [62, 215], nuance: [222, 250], symptom: [258, 290] };
  }
  // done — three roughly even bands
  return { core: [62, 115], nuance: [122, 175], symptom: [183, 240] };
}

// ---------- Color ----------
// Continuous spectrum mapped across the half-arc. Each segment computes
// its color from the *angular* center, not from its category — adjacent
// segments share an edge angle so colors meet smoothly (no hard breaks).

const HUE_KEYS = [
  // [angle_deg_along_arc_from_left, hue]
  { a: 180, h: 75  }, // far left   - yellow (Joy center is at 165)
  { a: 150, h: 75  },
  { a: 135, h: 25  }, // Anger center
  { a: 105, h: 350 }, // Surprise center (pink, low chroma)
  { a: 75,  h: 295 }, // Fear center (purple)
  { a: 45,  h: 235 }, // Sadness center (blue)
  { a: 15,  h: 155 }, // Disgust center (green)
  { a: 0,   h: 155 },
];

// Unwrap hues so interpolation crosses the wheel monotonically (yellow -> red -> pink -> purple -> blue -> green).
// Yellow=75 -> Anger=25 -> Surprise=-10 (=350) -> Fear=-65 (=295) -> Sadness=-125 (=235) -> Disgust=-205 (=155)
const HUE_KEYS_UNWRAPPED = [
  { a: 180, h: 75  },
  { a: 165, h: 75  },
  { a: 135, h: 25  },
  { a: 105, h: -10 },
  { a: 75,  h: -65 },
  { a: 45,  h: -125 },
  { a: 15,  h: -205 },
  { a: 0,   h: -205 },
];

function hueAt(angle) {
  // angle in degrees, 0 to 180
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

function colorAt(angle, ring, isActive, isSelected, isDimmed) {
  const h = hueAt(angle);
  // Lightness/chroma differ per ring for depth
  const base = ring === 'core'
    ? { l: 0.86, c: 0.085 }
    : ring === 'nuance'
      ? { l: 0.79, c: 0.115 }
      : { l: 0.71, c: 0.14 };
  let { l, c } = base;
  if (isSelected) { l -= 0.03; c += 0.04; }
  if (isDimmed)   { l = 0.95; c = 0.015; }   // washed-out neutral
  if (isActive && !isSelected) { l += 0.0; c += 0.005; }
  return `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`;
}

// ---------- SVG helpers ----------

function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}

function wedgePath(rIn, rOut, aStart, aEnd) {
  // aEnd > aStart, both in [0, 180]. polar uses math convention (0=right, 90=up).
  const p1 = polar(CX, CY, rIn,  aStart);
  const p2 = polar(CX, CY, rOut, aStart);
  const p3 = polar(CX, CY, rOut, aEnd);
  const p4 = polar(CX, CY, rIn,  aEnd);
  const large = aEnd - aStart > 180 ? 1 : 0;
  // Outer arc from aStart -> aEnd passes through the top -> in SVG y-down this
  // is the COUNTERCLOCKWISE arc, so sweep=0.
  return `M ${p1.x},${p1.y}` +
         ` L ${p2.x},${p2.y}` +
         ` A ${rOut},${rOut} 0 ${large} 0 ${p3.x},${p3.y}` +
         ` L ${p4.x},${p4.y}` +
         ` A ${rIn},${rIn}  0 ${large} 1 ${p1.x},${p1.y} Z`;
}

// Path along the centerline of a wedge (used as a textPath target).
// Goes from aEnd -> aStart along the upper arc so text reads outward-correctly
// (reading top-of-wheel-out for every wedge regardless of position).
function labelArcPath(r, aStart, aEnd) {
  const p1 = polar(CX, CY, r, aStart);
  const p2 = polar(CX, CY, r, aEnd);
  // Reversed direction (aEnd -> aStart) with sweep=1 so it still hugs the top
  // of the arc rather than dipping below the center.
  return `M ${p2.x},${p2.y} A ${r},${r} 0 0 1 ${p1.x},${p1.y}`;
}

// ---------- Segment angle calculations ----------
// All angles below are stored in math convention (0=right, 180=left).
// Layout fills the half-arc evenly per-ring, divided proportional to the
// number of children. Joy is on the LEFT (highest angle).
//
// Each segment carries an `identityAngle` — the center angle of its ORIGINAL
// position in the wheel. This is what we use to look up its hue, so a
// segment's color stays consistent even when it expands to fill the arc
// after a selection.

function buildSegments(emotions) {
  const core = [];
  const nuance = [];
  const symptom = [];
  const CORE_COUNT = emotions.length; // 6
  const coreSpan = ARC_SPAN / CORE_COUNT;

  emotions.forEach((em, i) => {
    // Joy(i=0) on left => angle [180-coreSpan, 180]
    const aEnd   = ARC_END - i * coreSpan;
    const aStart = aEnd - coreSpan;
    const idA = (aStart + aEnd) / 2;
    core.push({
      ring: 'core', idx: i, parent: -1,
      aStart, aEnd, identityAngle: idA,
      name: em.name, blurb: em.blurb, datum: em,
    });

    const nuanceCount = em.children.length;
    const nuanceSpan = coreSpan / nuanceCount;
    em.children.forEach((n, j) => {
      const naEnd   = aEnd - j * nuanceSpan;
      const naStart = naEnd - nuanceSpan;
      const nIdA = (naStart + naEnd) / 2;
      nuance.push({
        ring: 'nuance', idx: j, parent: i, globalIdx: nuance.length,
        aStart: naStart, aEnd: naEnd, identityAngle: nIdA,
        name: n.name, blurb: n.blurb, datum: n,
      });

      const symCount = n.symptoms.length;
      const symSpan = nuanceSpan / symCount;
      n.symptoms.forEach((s, k) => {
        const saEnd   = naEnd - k * symSpan;
        const saStart = saEnd - symSpan;
        const sIdA = (saStart + saEnd) / 2;
        symptom.push({
          ring: 'symptom', idx: k, parent: nuance.length - 1, coreParent: i,
          globalIdx: symptom.length,
          aStart: saStart, aEnd: saEnd, identityAngle: sIdA,
          name: s.name, blurb: s.blurb, datum: s,
        });
      });
    });
  });

  return { core, nuance, symptom };
}

// ---------- Component ----------

function Wheel(props) {
  const {
    emotions,
    direction,             // 'inside-out' | 'outside-in'
    selections,            // { core, nuance, symptom }   indices or null
    onPick,                // (ring, segData) => void
    onHover,               // (ring, segData | null) => void
    rotation, setRotation,
    stage,                 // 'core' | 'nuance' | 'symptom' | 'done'
  } = props;

  const segments = useMemo(() => buildSegments(emotions), [emotions]);
  const layout = getRingLayout(stage, direction);
  const activeRing = stage === 'done' ? null : stage;

  // ----- Drag-to-spin -----
  const dragRef = useRef({
    pointerId: null,
    lastAngle: 0,
    lastTime: 0,
    velocity: 0,
    moved: 0,
    startPt: null,
  });
  const rafRef = useRef(null);
  const svgRef = useRef(null);

  // Convert pointer event to angle (degrees, SVG-clockwise from right)
  function ptAngle(e) {
    const svg = svgRef.current;
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    // Map screen point to viewBox coords
    const xVb = ((e.clientX - rect.left) / rect.width) * VB_W;
    const yVb = ((e.clientY - rect.top) / rect.height) * VB_H;
    // Angle from center, math convention (0=right, ccw positive)
    return Math.atan2(-(yVb - CY), xVb - CX) * 180 / Math.PI;
  }

  // Momentum loop
  function startMomentum() {
    cancelAnimationFrame(rafRef.current);
    const tick = () => {
      const v = dragRef.current.velocity;
      if (Math.abs(v) < 0.05) {
        // snap (lightly) to nearest 1deg — feels natural without forcing into a segment
        return;
      }
      setRotation((r) => r + v);
      dragRef.current.velocity *= 0.94;
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    cancelAnimationFrame(rafRef.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    const a = ptAngle(e);
    dragRef.current = {
      pointerId: e.pointerId,
      lastAngle: a,
      lastTime: performance.now(),
      velocity: 0,
      moved: 0,
      startPt: { x: e.clientX, y: e.clientY },
    };
  }
  function onPointerMove(e) {
    const d = dragRef.current;
    if (d.pointerId !== e.pointerId) return;
    const a = ptAngle(e);
    let delta = a - d.lastAngle;
    // wrap delta into [-180, 180]
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    d.lastAngle = a;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastTime);
    d.lastTime = now;
    d.velocity = -delta * (16 / dt); // user-perceived clockwise (svg rotation deg)
    // track max distance from drag-start to distinguish taps from drags
    d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.startPt.x, e.clientY - d.startPt.y));
    setRotation((r) => r - delta); // delta is in math ccw; svg rotate is clockwise so subtract
  }
  function onPointerUp(e) {
    const d = dragRef.current;
    if (d.pointerId !== e.pointerId) return;
    d.pointerId = null;
    if (Math.abs(d.velocity) > 0.5) startMomentum();
  }

  // ----- Segment rendering -----

  // Spread N items evenly across `totalSpan` degrees anchored at `anchor`
  // (anchor = highest angle so first item is leftmost).
  function spreadAcross(items, totalSpan, anchor) {
    const each = totalSpan / items.length;
    return items.map((s, i) => ({
      ...s,
      aStart: anchor - (i + 1) * each,
      aEnd:   anchor - i * each,
    }));
  }

  // Compute which segments to draw for a ring, with adjusted angular extents.
  // Returns array of {ring data, aStart, aEnd}.
  function ringContents(ringName) {
    const all = segments[ringName];
    const { core: selCore, nuance: selNu, symptom: selSym } = selections;

    if (ringName === 'core') {
      // Core picked → just the chosen one, full arc.
      if (selCore != null) {
        return [{ ...segments.core[selCore], aStart: ARC_START, aEnd: ARC_END }];
      }
      // Outside-in: nuance picked but no core yet → show the parent core, full arc
      // (we lock to the tree parent and user taps to confirm).
      if (direction === 'outside-in' && selNu != null) {
        const parentCore = segments.nuance[selNu].parent;
        return [{ ...segments.core[parentCore], aStart: ARC_START, aEnd: ARC_END }];
      }
      // Default: all 6 cores at their original 30° wedges.
      return all.map((s) => ({ ...s }));
    }

    if (ringName === 'nuance') {
      // Nuance already picked → just that one, full arc.
      if (selNu != null) {
        return [{ ...segments.nuance[selNu], aStart: ARC_START, aEnd: ARC_END }];
      }
      // Core picked, nuance is the active ring: show core's children expanded full arc.
      if (selCore != null) {
        const sibs = segments.nuance.filter((n) => n.parent === selCore);
        return spreadAcross(sibs, ARC_SPAN, ARC_END);
      }
      // Outside-in: symptom picked, nuance is active → lock to parent nuance, full arc.
      if (direction === 'outside-in' && selSym != null) {
        const parentNu = segments.symptom[selSym].parent;
        return [{ ...segments.nuance[parentNu], aStart: ARC_START, aEnd: ARC_END }];
      }
      // Default: all nuances at original positions.
      return all.map((s) => ({ ...s }));
    }

    if (ringName === 'symptom') {
      // Symptom picked → just that one, full arc.
      if (selSym != null) {
        return [{ ...segments.symptom[selSym], aStart: ARC_START, aEnd: ARC_END }];
      }
      // Nuance picked, symptom is the active ring: show nuance's children expanded.
      if (selNu != null) {
        const sibs = segments.symptom.filter((sy) => sy.parent === selNu);
        return spreadAcross(sibs, ARC_SPAN, ARC_END);
      }
      // Outside-in initial: all symptoms visible across the arc.
      if (direction === 'outside-in') {
        return all.map((s) => ({ ...s }));
      }
      // Inside-out & nuance not yet picked: don't show symptom slices.
      return [];
    }
    return [];
  }

  function renderRing(ringName) {
    const [rIn, rOut] = layout[ringName];
    const isActiveRing = activeRing === ringName;
    const contents = ringContents(ringName);
    // Labels become illegible when the ring is densely packed (e.g. 50+
    // symptom wedges in outside-in initial state). Hide them — the top
    // panel reads the focused segment as the user touches it.
    const showLabels = contents.length <= 8;

    const fills = [];
    const overlays = [];

    contents.forEach((s) => {
      const { aStart, aEnd } = s;

      const isSelectedSeg =
        (ringName === 'core'    && selections.core    === s.idx) ||
        (ringName === 'nuance'  && selections.nuance  === s.globalIdx) ||
        (ringName === 'symptom' && selections.symptom === s.globalIdx);

      const isDimmed = !isActiveRing && !isSelectedSeg && (
        (ringName === 'core'    && selections.core    != null && selections.core    !== s.idx) ||
        (ringName === 'nuance'  && selections.nuance  != null && selections.nuance  !== s.globalIdx) ||
        (ringName === 'symptom' && selections.symptom != null && selections.symptom !== s.globalIdx)
      );

      const fill = colorAt(s.identityAngle, ringName, isActiveRing, isSelectedSeg, isDimmed);
      const path = wedgePath(rIn, rOut, aStart, aEnd);
      const labelR = (rIn + rOut) / 2;
      const labelPath = labelArcPath(labelR, aStart, aEnd);
      const segId = `seg-${ringName}-${ringName === 'core' ? s.idx : s.globalIdx}`;

      // Soft fill (blurred for the watercolor bleed). No stroke here -- the
      // stroke would also blur and produce a fuzzy white outline.
      fills.push(
        <path
          key={segId + '-fill'}
          d={path}
          fill={fill}
        />
      );

      // Sharp overlay: hit-target, hairline separator, and label.
      overlays.push(
        <g key={segId} className={"seg " + (isActiveRing ? "active" : "inactive") + (isSelectedSeg ? " selected" : "")}>
          <path
            d={path}
            fill="transparent"
            stroke={isSelectedSeg ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.3)"}
            strokeWidth={isSelectedSeg ? 1.2 : 0.4}
            style={{ cursor: isActiveRing ? 'pointer' : 'default' }}
            onPointerEnter={() => { if (isActiveRing) onHover(ringName, s); }}
            onPointerLeave={() => onHover(ringName, null)}
            onClick={() => {
              if (!isActiveRing) return;
              if (dragRef.current.moved > 8) return;
              onPick(ringName, s);
            }}
          />
          <path id={`${segId}-arc`} d={labelPath} fill="none" stroke="none" />
          {(isActiveRing || isSelectedSeg) && showLabels && (
            <text
              className="seg-label"
              fontSize={ringName === 'symptom' ? 9.5 : ringName === 'nuance' ? 11 : 13.5}
              fontWeight={ringName === 'core' ? 600 : 500}
              fill={isDimmed ? 'rgba(0,0,0,0.25)' : 'rgba(28,26,24,0.86)'}
              style={{ pointerEvents: 'none', letterSpacing: '0.01em' }}
            >
              <textPath href={`#${segId}-arc`} startOffset="50%" textAnchor="middle">
                {s.name}
              </textPath>
            </text>
          )}
        </g>
      );
    });

    return { fills, overlays };
  }

  const sym = renderRing('symptom');
  const nu  = renderRing('nuance');
  const co  = renderRing('core');

  return (
    <svg
      ref={svgRef}
      viewBox={`0 ${VB_H - 310} ${VB_W} 310`}
      width="100%"
      height="310"
      preserveAspectRatio="xMidYMax meet"
      overflow="visible"
      style={{ touchAction: 'none', display: 'block', userSelect: 'none', overflow: 'visible' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <defs>
        <filter id="wheel-soften" x="-30%" y="-10%" width="160%" height="120%">
          <feGaussianBlur stdDeviation="1.5" />
        </filter>
        <radialGradient id="center-glow" cx={CX} cy={CY} r="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(255,255,255,0.95)" />
          <stop offset="65%" stopColor="rgba(255,255,255,0.7)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.0)" />
        </radialGradient>
      </defs>

      <g transform={`rotate(${rotation} ${CX} ${CY})`}>
        {/* Soft watercolor layer: blurred fills only */}
        <g filter="url(#wheel-soften)" pointerEvents="none">
          {sym.fills}
          {nu.fills}
          {co.fills}
        </g>
        {/* Sharp interaction & label layer */}
        <g className="ring symptom">{sym.overlays}</g>
        <g className="ring nuance">{nu.overlays}</g>
        <g className="ring core">{co.overlays}</g>
      </g>

      {/* center "hub" */}
      <circle cx={CX} cy={CY} r="80" fill="url(#center-glow)" pointerEvents="none" />
      <circle cx={CX} cy={CY} r="4" fill="rgba(40,38,36,0.4)" pointerEvents="none" />
    </svg>
  );
}

window.Wheel = Wheel;
window.WheelGeometry = { CX, CY, VB_W, VB_H, getRingLayout, buildSegments };
