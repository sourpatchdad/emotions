// TODO: replace PanResponder/Animated with Reanimated + GestureHandler once dev build is in place.
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  PanResponder,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';

// Design tokens from design-tokens.html (Design_Tokens_Standalone.html)
const INK = '#1c1a18';
const FONT_BODY = 'Inter';

// Ring radius ratios from the "ring gap" diagram (06): 6 / 30 / 37 / 63 / 70 / 100
const R0_INNER = 0.06;
const R0_OUTER = 0.30;
const R1_INNER = 0.37;
const R1_OUTER = 0.63;
const R2_INNER = 0.70;
const R2_OUTER = 1.00;

const PI = Math.PI;

const AnimatedG = Animated.createAnimatedComponent(G);

// ---------- Data: 6 cores × 4 nuanced × 3 physical (placeholder Spanish labels) ----------

type Core = {
  id: string;
  label: string;
  hue: number;
  nuanced: {
    id: string;
    label: string;
    physical: { id: string; label: string }[];
  }[];
};

const NUANCED: Record<string, string[]> = {
  joy: ['Felicidad', 'Entusiasmo', 'Gratitud', 'Orgullo'],
  anger: ['Frustración', 'Resentimiento', 'Irritación', 'Indignación'],
  surprise: ['Asombro', 'Confusión', 'Curiosidad', 'Sobresalto'],
  fear: ['Ansiedad', 'Pánico', 'Preocupación', 'Inseguridad'],
  sadness: ['Melancolía', 'Soledad', 'Decepción', 'Nostalgia'],
  disgust: ['Repulsión', 'Rechazo', 'Desprecio', 'Hastío'],
};

const PHYSICAL: Record<string, string[]> = {
  joy: ['Ligereza','Pecho cálido','Sonrisa','Energía','Cosquilleo','Risa','Apertura','Soltura','Brillo','Calor','Manos sueltas','Aliento amplio'],
  anger: ['Tensión','Calor cara','Puños','Mandíbula','Pulso fuerte','Vista fija','Hombros duros','Aliento corto','Vibración','Calor manos','Voz alta','Pecho apretado'],
  surprise: ['Salto','Ojos abiertos','Inhalación','Pausa','Atención','Boca abierta','Quietud','Pulso súbito','Cosquilleo','Sobresalto','Foco','Inmovilidad'],
  fear: ['Temblor','Sudor frío','Pecho cerrado','Aliento corto','Pulso rápido','Hormigueo','Tensión cuello','Mareo','Estómago apretado','Frialdad','Quietud','Alerta'],
  sadness: ['Pesadez','Lágrimas','Opresión','Hombros caídos','Garganta apretada','Cansancio','Frío','Suspiros','Vista baja','Pecho hundido','Quietud','Aislamiento'],
  disgust: ['Náusea','Retracción','Escalofrío','Nariz arrugada','Boca seca','Sabor amargo','Cabeza apartada','Tensión hombros','Pecho cerrado','Frialdad','Espalda tensa','Rechazo'],
};

// Cores in left-to-right order around the semicircle (matches design tokens diagram)
const CORES_META = [
  { id: 'joy',      label: 'Alegría',  hue: 38 },
  { id: 'anger',    label: 'Ira',      hue: 5 },
  { id: 'surprise', label: 'Sorpresa', hue: 330 },
  { id: 'fear',     label: 'Miedo',    hue: 260 },
  { id: 'sadness',  label: 'Tristeza', hue: 200 },
  { id: 'disgust',  label: 'Asco',     hue: 140 },
];

function buildCores(): Core[] {
  return CORES_META.map((c) => ({
    id: c.id,
    label: c.label,
    hue: c.hue,
    nuanced: NUANCED[c.id].map((nLabel, ni) => ({
      id: `${c.id}-${ni}`,
      label: nLabel,
      physical: [0, 1, 2].map((pi) => ({
        id: `${c.id}-${ni}-${pi}`,
        label: PHYSICAL[c.id][ni * 3 + pi],
      })),
    })),
  }));
}

// ---------- Color: continuous HSL gradient across the half-arc ----------

function hslToHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

// Interpolate hue at normalized position t∈[0,1] across 6 cores (0=leftmost/joy, 1=rightmost/disgust).
// Stops sit at each core's center so neighboring cores blend smoothly with no hard breaks.
function hueAt(t: number): number {
  const stops = CORES_META.map((c, i) => ({
    pos: (i + 0.5) / CORES_META.length,
    hue: c.hue,
  }));
  if (t <= stops[0].pos) return stops[0].hue;
  if (t >= stops[stops.length - 1].pos) return stops[stops.length - 1].hue;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1];
    if (t >= a.pos && t <= b.pos) {
      const u = (t - a.pos) / (b.pos - a.pos);
      let dh = b.hue - a.hue;
      if (dh > 180) dh -= 360;
      if (dh < -180) dh += 360;
      return (a.hue + dh * u + 360) % 360;
    }
  }
  return stops[stops.length - 1].hue;
}

// Saturation/lightness pairs mirror the design tokens' deep / mid / soft shades.
function colorAt(t: number, ring: 0 | 1 | 2): string {
  const h = hueAt(t);
  const sat = ring === 0 ? 60 : ring === 1 ? 88 : 96;
  const light = ring === 0 ? 49 : ring === 1 ? 68 : 82;
  return hslToHex(h, sat, light);
}

// ---------- Geometry ----------

function arcSegment(rIn: number, rOut: number, aStart: number, aEnd: number): string {
  // Angles measured CCW from +x axis (math convention). SVG y is flipped.
  const point = (r: number, a: number) =>
    `${(r * Math.cos(a)).toFixed(3)} ${(-r * Math.sin(a)).toFixed(3)}`;
  const largeArc = aEnd - aStart > PI ? 1 : 0;
  return [
    `M ${point(rIn, aStart)}`,
    `L ${point(rOut, aStart)}`,
    `A ${rOut} ${rOut} 0 ${largeArc} 0 ${point(rOut, aEnd)}`,
    `L ${point(rIn, aEnd)}`,
    `A ${rIn} ${rIn} 0 ${largeArc} 1 ${point(rIn, aStart)}`,
    'Z',
  ].join(' ');
}

const COUNTS = [6, 24, 72] as const;

interface BuiltSegment {
  ring: 0 | 1 | 2;
  index: number;
  id: string;
  label: string;
  aStart: number;
  aEnd: number;
  rIn: number;
  rOut: number;
  color: string;
}

function buildSegments(cores: Core[], R: number): BuiltSegment[] {
  const out: BuiltSegment[] = [];
  const rings: [number, number][] = [
    [R * R0_INNER, R * R0_OUTER],
    [R * R1_INNER, R * R1_OUTER],
    [R * R2_INNER, R * R2_OUTER],
  ];
  const corePer = PI / cores.length; // each core spans 30° of the semicircle

  for (let i = 0; i < cores.length; i++) {
    const core = cores[i];
    // joy(i=0) is leftmost so it occupies θ ∈ [π - π/6, π]; disgust(i=5) is rightmost.
    const coreEnd = PI - i * corePer;
    const coreStart = coreEnd - corePer;
    const tCore = (i + 0.5) / cores.length;

    out.push({
      ring: 0,
      index: i,
      id: core.id,
      label: core.label,
      aStart: coreStart,
      aEnd: coreEnd,
      rIn: rings[0][0],
      rOut: rings[0][1],
      color: colorAt(tCore, 0),
    });

    for (let n = 0; n < core.nuanced.length; n++) {
      const nuanced = core.nuanced[n];
      const nEnd = coreEnd - n * (corePer / 4);
      const nStart = nEnd - corePer / 4;
      const tN = (i + (n + 0.5) / 4) / cores.length;

      out.push({
        ring: 1,
        index: i * 4 + n,
        id: nuanced.id,
        label: nuanced.label,
        aStart: nStart,
        aEnd: nEnd,
        rIn: rings[1][0],
        rOut: rings[1][1],
        color: colorAt(tN, 1),
      });

      for (let p = 0; p < nuanced.physical.length; p++) {
        const ph = nuanced.physical[p];
        const pEnd = nEnd - p * (corePer / 12);
        const pStart = pEnd - corePer / 12;
        const tP = (i + (n + (p + 0.5) / 3) / 4) / cores.length;

        out.push({
          ring: 2,
          index: i * 12 + n * 3 + p,
          id: ph.id,
          label: ph.label,
          aStart: pStart,
          aEnd: pEnd,
          rIn: rings[2][0],
          rOut: rings[2][1],
          color: colorAt(tP, 2),
        });
      }
    }
  }
  return out;
}

// ---------- Component ----------

export interface EmotionWheelProps {
  direction: 'inside-out' | 'outside-in';
  onSelect: (segment: { ring: 0 | 1 | 2; id: string; label: string }) => void;
  onActiveRingChange: (ring: 0 | 1 | 2) => void;
}

export default function EmotionWheel({
  direction,
  onSelect,
  onActiveRingChange,
}: EmotionWheelProps) {
  const { width } = useWindowDimensions();
  const height = width * 0.55;
  const [activeRing, setActiveRing] = useState<0 | 1 | 2>(
    direction === 'inside-out' ? 0 : 2,
  );

  const cores = useMemo(buildCores, []);
  const R = width / 2;
  const segments = useMemo(() => buildSegments(cores, R), [cores, R]);

  // Animated rotation (degrees) applied to the wheel group.
  const rotation = useRef(new Animated.Value(0)).current;
  // Mirror of the animated value, kept in sync via a listener so PanResponder
  // callbacks can read the current rotation synchronously (Animated.Value has
  // no public `.value` getter the way reanimated does).
  const rotationValueRef = useRef(0);

  useEffect(() => {
    const id = rotation.addListener(({ value }) => {
      rotationValueRef.current = value;
    });
    return () => rotation.removeListener(id);
  }, [rotation]);

  const handleSelect = useCallback(
    (seg: BuiltSegment) => {
      if (seg.ring !== activeRing) return;
      onSelect({ ring: seg.ring, id: seg.id, label: seg.label });
      const next: 0 | 1 | 2 =
        direction === 'inside-out'
          ? (Math.min(2, activeRing + 1) as 0 | 1 | 2)
          : (Math.max(0, activeRing - 1) as 0 | 1 | 2);
      if (next !== activeRing) {
        setActiveRing(next);
        onActiveRingChange(next);
      }
    },
    [activeRing, direction, onSelect, onActiveRingChange],
  );

  // Snap step in degrees = arc-width of one active-ring segment.
  const snapStep = useMemo(() => 180 / COUNTS[activeRing], [activeRing]);

  // PanResponder is created once; read mutable inputs (width, snapStep) via refs
  // so the handler always sees the latest values without recreating it.
  const widthRef = useRef(width);
  const snapStepRef = useRef(snapStep);
  useEffect(() => { widthRef.current = width; }, [width]);
  useEffect(() => { snapStepRef.current = snapStep; }, [snapStep]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
      onPanResponderGrant: () => {
        rotation.stopAnimation((value) => {
          rotation.setOffset(value);
          rotation.setValue(0);
        });
      },
      onPanResponderMove: (_, g) => {
        const w = widthRef.current;
        const degPerPx = w > 0 ? 180 / w : 0;
        rotation.setValue(g.dx * degPerPx);
      },
      onPanResponderRelease: (_, g) => {
        rotation.flattenOffset();
        const w = widthRef.current;
        const degPerPx = w > 0 ? 180 / w : 0;
        Animated.decay(rotation, {
          velocity: g.vx * degPerPx,
          deceleration: 0.997,
          useNativeDriver: false,
        }).start(() => {
          const step = snapStepRef.current;
          const snapped = Math.round(rotationValueRef.current / step) * step;
          Animated.spring(rotation, {
            toValue: snapped,
            damping: 18,
            stiffness: 120,
            mass: 0.6,
            useNativeDriver: false,
          }).start();
        });
      },
      onPanResponderTerminate: () => {
        rotation.flattenOffset();
      },
    }),
  ).current;

  // viewBox places origin (0,0) at the bottom-center of the visible semicircle.
  const viewBox = `${-R} ${-height} ${width} ${height}`;

  // Render inactive rings first so the active ring sits on top for interaction.
  const ordered = [...segments].sort(
    (a, b) =>
      (a.ring === activeRing ? 1 : 0) - (b.ring === activeRing ? 1 : 0),
  );

  return (
    <View
      style={{ width, height }}
      {...panResponder.panHandlers}
    >
      <Svg width={width} height={height} viewBox={viewBox}>
        <AnimatedG rotation={rotation as unknown as number} originX={0} originY={0}>
          {ordered.map((seg) => {
            const active = seg.ring === activeRing;
            const aMid = (seg.aStart + seg.aEnd) / 2;
            const rMid = (seg.rIn + seg.rOut) / 2;
            const cx = rMid * Math.cos(aMid);
            const cy = -rMid * Math.sin(aMid);
            // Tangent (CW around the semicircle) in screen-space degrees,
            // so the label's baseline follows the arc curvature.
            const tangentDeg = 90 - (aMid * 180) / PI;
            const fontSize = seg.ring === 0 ? 11 : seg.ring === 1 ? 8 : 6;
            const fontWeight = seg.ring === 0 ? 'bold' : 'normal';
            // Approximate glyph advance for Inter at the chosen size, used only to
            // decide when to truncate so the label stays within its arc midline.
            const arcLength = ((seg.aEnd - seg.aStart) * (seg.rIn + seg.rOut)) / 2;
            const maxChars = Math.max(1, Math.floor(arcLength / (fontSize * 0.55)));
            const displayLabel =
              seg.label.length > maxChars
                ? maxChars <= 1
                  ? '…'
                  : seg.label.slice(0, maxChars - 1) + '…'
                : seg.label;
            const baseOpacity = active ? 1 : 0.45;

            return (
              <G key={`${seg.ring}-${seg.index}`}>
                <Path
                  d={arcSegment(seg.rIn, seg.rOut, seg.aStart, seg.aEnd)}
                  fill={seg.color}
                  opacity={baseOpacity}
                  onPress={active ? () => handleSelect(seg) : undefined}
                />
                <SvgText
                  x={cx}
                  y={cy}
                  fontSize={fontSize}
                  fontFamily={FONT_BODY}
                  fontWeight={fontWeight}
                  fill={INK}
                  opacity={active ? 1 : 0.6}
                  textAnchor="middle"
                  alignmentBaseline="middle"
                  transform={`rotate(${tangentDeg} ${cx} ${cy})`}
                >
                  {displayLabel}
                </SvgText>
              </G>
            );
          })}
          <Path
            d={`M ${(R * 0.335).toFixed(3)} 0 A ${(R * 0.335).toFixed(3)} ${(R * 0.335).toFixed(3)} 0 1 0 ${(-R * 0.335).toFixed(3)} 0`}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={2}
          />
          <Path
            d={`M ${(R * 0.665).toFixed(3)} 0 A ${(R * 0.665).toFixed(3)} ${(R * 0.665).toFixed(3)} 0 1 0 ${(-R * 0.665).toFixed(3)} 0`}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={2}
          />
        </AnimatedG>
      </Svg>
    </View>
  );
}
