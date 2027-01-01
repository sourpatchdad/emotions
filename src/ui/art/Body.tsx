import React, { memo, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';
import { usePalette, type Palette } from '../../theme';
import { Swap } from '../Swap';
import { mix } from '../dayColor';
import { BODY, BODY_TALL, type Place } from './bodyPlaces';

// The body in Patterns: skin, the places something was felt, and the ink lines over both.

/** `put` moves it to its place and makes it as large as that. */
type Mark = { x1: number; x2: number; y: number; width: number; put?: string; blob: string; line: string };

const BOTTOM = BODY.top + BODY_TALL / BODY.scale;
const BOX = `${BODY.left} ${BODY.top} ${BODY.width / BODY.scale} ${BODY_TALL / BODY.scale}`;

const HEAD = 'M100 8C119 8 130 23 129.5 42C129 60 116 77 101 77C86 77 71.5 60 71 42C70.5 23 81 8 100 8Z';
const TRUNK = 'M87 66C88 82 84 90 72 95C56 101 38 103 29 119C20 137 12 180 11 224V600H189V224C188 180 180 137 171 119C162 103 144 101 128 95C116 90 112 82 113 66Z';
/** What was felt all over lies thin on the skin, and a mark is still seen on it. Thinner still in many colors, or in gray. */
const allOver = (colors: number) => (colors === 1 ? 0.5 : colors === 2 ? 0.4 : 0.26);
const TILT = 'rotate(-6 100 74)';
const SHADE = ['M126 0C140 30 116 56 108 80C112 98 134 100 142 122C152 154 142 190 150 230V600H210V0Z', 'M80 78C92 88 108 88 120 76L118 90C108 97 94 97 85 89Z'];
const LIGHT = 'M66 0C76 24 74 46 84 66L70 76H50V0ZM0 90C30 96 46 104 44 124C40 156 34 190 34 230V600H0Z';
const SKIN: Record<Palette['scheme'], { base: string; shade: string; light: string }> = {
  light: { base: '#d9c8ae', shade: '#c7b294', light: '#e8dac3' },
  dark: { base: '#5d5446', shade: '#4c4438', light: '#6e6454' },
};

const FACE_LINES: [d: string, width: number][] = [
  ['M88 11C76 16 70 28 71 43C72 60 86 77 101 77C116 77 129 60 129.5 43C130 24 118 8 99 8C95 8 91 9 89 10.5', 2.1],
  ['M82 43C85 46.5 91 46.5 94 43.5', 1.6],
  ['M108 43.5C111 46.5 117 46.5 120 43', 1.6],
  ['M102 43C103 50 106 54 104 56.5C102.5 58 100 57.5 98.5 56.5', 1.4],
  ['M94 65C98 66.5 104 66.5 108 65', 1.6],
];
const TRUNK_LINES: [d: string, width: number][] = [
  ['M86 74C87 85 83 91 71 95.5C54 101 37 104 29 120C20 139 12.5 180 11.5 224V600', 2.3],
  ['M114 73C113 84 118 91 130 95.5C146 101 163 104 171 120C180 139 187.5 180 188.5 224V600', 1.8],
  ['M49 148C51 166 47 196 46 224V600', 1.6],
  ['M151 148C149 166 153 196 154 224V600', 2],
  ['M95 106C84 102 72 103 59 109', 1.4],
  ['M106 106C117 102 129 103 141 109', 1.4],
  ['M97 104C98.5 108 102.5 108 104 104', 1.3],
];

/** Puts the middle of a mark there. */
const put = (x: number, y: number, m: Mark, wide: number, tall: number) => {
  return `translate(${x} ${y}) scale(${wide} ${tall}) translate(${-(m.x1 + m.x2) / 2} ${-m.y})`;
};
const SMALL: Mark = { x1: 76, x2: 124, y: 104, width: 4.2,
  blob: 'M125.0 100.4Q126.2 104.0 123.4 107.1Q120.6 110.2 114.4 113.1Q108.1 116.1 100.0 114.1Q91.9 112.0 85.7 109.8Q79.5 107.6 78.5 103.8Q77.4 100.1 84.2 97.7Q90.9 95.3 99.0 94.7Q107.1 94.2 115.4 95.5Q123.7 96.7 125.0 100.4Z',
  line: 'M77.2 96.5C95.2 94.5 112 97 122.8 99.2C104.8 97.5 88 100 79.12 102.2C95.2 100.5 112 103 118.96 105.2C104.8 103.5 88 106 82.96 108.2' };
const small = (x: number, y: number, wide: number, tall: number): Mark => ({ ...SMALL, put: put(x, y, SMALL, wide, tall) });
/** The left one and the right one. */
const SIDES: Mark[] = [
  { x1: 21, x2: 61, y: 124, width: 8.4,
    blob: 'M63.1 116.3Q63.8 124.0 61.7 130.6Q59.7 137.2 53.9 141.9Q48.0 146.6 41.1 143.9Q34.1 141.1 29.9 135.9Q25.7 130.7 23.2 123.1Q20.8 115.5 27.9 112.1Q35.1 108.6 41.4 105.9Q47.7 103.2 55.0 105.9Q62.4 108.5 63.1 116.3Z',
    line: 'M22 111C37 107 51 112 60 116.4C45 113 31 118 23.6 122.4C37 119 51 124 56.8 128.4C45 125 31 130 26.8 134.4' },
  { x1: 139, x2: 179, y: 122, width: 8.4,
    blob: 'M180.1 118.4Q184.8 124.0 181.7 131.0Q178.6 137.9 172.0 140.6Q165.4 143.3 158.4 142.7Q151.5 142.2 146.1 137.0Q140.6 131.8 142.2 124.6Q143.7 117.4 147.8 112.0Q151.9 106.6 159.1 103.3Q166.2 99.9 170.8 106.4Q175.4 112.8 180.1 118.4Z',
    line: 'M140 111C155 107 169 112 178 116.4C163 113 149 118 141.6 122.4C155 119 169 124 174.8 128.4C163 125 149 130 144.8 134.4' },
];

/** A soft patch and a loose brush line over it, for each place. */
const MARKS: Record<Place, Mark[]> = {
  brow: [small(101, 30, 0.8, 0.7)],
  eyes: [small(101, 45, 0.98, 0.85)],
  face: [small(101, 55, 0.9, 1.1)],
  jaw: [small(102, 67, 0.6, 0.6)],
  throat: [small(100, 88, 0.54, 0.7)],
  breath: [small(100, 119, 1.24, 0.85)],
  arms: SIDES.map((m, i) => ({ ...m, put: put(i ? 154 : 46, 114, m, 0.95, 0.85) })),
  hands: SIDES.map((m, i) => ({ ...m, put: put(i ? 171 : 29, 206, m, 0.78, 0.75) })),
  chest: [
    { x1: 62, x2: 138, y: 141, put: 'translate(4 25) scale(0.96 0.88)', width: 8.8,
      blob: 'M141.4 131.7Q144.1 140.0 137.5 146.5Q130.9 152.9 120.5 157.7Q110.2 162.5 95.6 161.7Q81.1 160.9 76.7 153.6Q72.2 146.2 66.6 138.9Q60.9 131.5 71.6 125.9Q82.3 120.2 95.5 121.1Q108.7 122.0 123.7 122.7Q138.7 123.5 141.4 131.7Z',
      line: 'M63.9 126.45C92.4 122.25 119 127.5 136.1 132.12C107.6 128.55 81 133.8 66.94 138.42C92.4 134.85 119 140.1 130.02 144.72C107.6 141.15 81 146.4 73.02 151.02' },
  ],
  stomach: [
    { x1: 70, x2: 130, y: 195, width: 8.8,
      blob: 'M132.3 187.2Q138.4 194.0 130.6 199.8Q122.8 205.6 115.9 211.7Q109.0 217.8 97.9 215.8Q86.7 213.7 81.4 207.3Q76.1 200.9 74.2 193.5Q72.4 186.2 79.4 180.0Q86.4 173.9 97.3 173.7Q108.1 173.6 117.2 177.0Q126.2 180.4 132.3 187.2Z',
      line: 'M71.5 180.45C94 176.25 115 181.5 128.5 186.12C106 182.55 85 187.8 73.9 192.42C94 188.85 115 194.1 123.7 198.72C106 195.15 85 200.4 78.7 205.02' },
  ],
};

/** How much of a feeling's color is in its mark and in the two rings behind the body. */
const COVER: Record<Palette['scheme'], { mark: number; far: number; near: number }> = {
  light: { mark: 0.9, far: 0.26, near: 0.42 },
  dark: { mark: 0.8, far: 0.2, near: 0.32 },
};

/** The colors felt at each place, and in all of the body. A place felt with no feeling has none, and is drawn in the gray of the ink. */
export type BodyPaint = Partial<Record<Place | 'body', readonly string[]>>;

type Props = {
  paint: BodyPaint;
  /** The color of the rings behind it. */
  tint: string;
};

/** What is felt, as the marks that are drawn. */
function marksOf(paint: BodyPaint, p: Palette) {
  const colorsOf = (felt: readonly string[]) => (felt.length > 0 ? felt.map((color) => mix(p.ground, color, COVER[p.scheme].mark)) : [mix(p.ground, p.inkSoft, 0.75)]);
  const each = (Object.keys(MARKS) as Place[]).filter((place) => paint[place]);
  return {
    all: paint.body && { colors: colorsOf(paint.body), opacity: allOver(paint.body.length) },
    each: each.flatMap((place) => MARKS[place].map((m, i) => ({ ...m, key: `${place}${i}`, colors: colorsOf(paint[place]!) }))),
  };
}

/** The words beside it say the same, so a screen reader skips it. */
export const Body = memo(function Body({ paint, tint }: Props) {
  const p = usePalette();
  const cover = COVER[p.scheme];
  return (
    <View aria-hidden pointerEvents="none" style={styles.body}>
      <Swap ground id={tint + p.scheme} style={styles.layer}>
        <Drawing>
          <Circle cx={100} cy={92} r={88} fill={mix(p.ground, tint, cover.far)} />
          <Circle cx={100} cy={92} r={66} fill={mix(p.ground, tint, cover.near)} />
        </Drawing>
      </Swap>
      <View style={styles.layer}>
        <Drawing fades>
          <Skin palette={p} />
        </Drawing>
      </View>
      <Swap id={JSON.stringify(paint) + p.scheme} style={styles.layer}>
        <Drawing fades>
          <Marks {...marksOf(paint, p)} />
        </Drawing>
      </Swap>
      <View style={styles.layer}>
        <Drawing fades>
          <Lines palette={p} />
        </Drawing>
      </View>
    </View>
  );
});

/** All of it at once on paper, `BODY.width` by `BODY_TALL`, for a picture that has more in it. Nothing changes there, so nothing fades in. */
export function BodyOn({ paint, palette: p }: { paint: BodyPaint; palette: Palette }) {
  const id = `foot-${useId().replace(/\W/g, '')}`;
  return (
    <G transform={`scale(${BODY.scale}) translate(${-BODY.left} ${-BODY.top})`}>
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={BOTTOM - 54} x2={0} y2={BOTTOM - 12}>
          <Stop offset={0} stopColor={p.bg} stopOpacity={0} />
          <Stop offset={1} stopColor={p.bg} stopOpacity={1} />
        </LinearGradient>
        <ClipPath id={`${id}-ends`}>
          <Rect width={200} height={BOTTOM - 10} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id}-ends)`}>
        <Skin palette={p} />
        <Marks {...marksOf(paint, p)} />
        <Lines palette={p} />
      </G>
      {/* The paper comes up over it, where the page fades it out. */}
      <Rect x={0} y={BOTTOM - 54} width={200} height={56} fill={`url(#${id})`} />
    </G>
  );
}

function Skin({ palette }: { palette: Palette }) {
  // In a browser an id counts for the whole page.
  const id = `body-${useId().replace(/\W/g, '')}`;
  const skin = SKIN[palette.scheme];
  return (
    <>
      <Defs>
        <Outline id={id} />
      </Defs>
      <Path d={HEAD} transform={TILT} fill={skin.base} />
      <Path d={TRUNK} fill={skin.base} />
      <G clipPath={`url(#${id})`}>
        <Path d={SHADE[0]} fill={skin.shade} />
        <Path d={LIGHT} fill={skin.light} />
        <Path d={SHADE[1]} fill={skin.shade} />
      </G>
    </>
  );
}

function Lines({ palette }: { palette: Palette }) {
  const lines = (list: typeof FACE_LINES) => list.map(([d, width]) => <Path key={d} d={d} strokeWidth={width} />);
  return (
    <G fill="none" stroke={palette.ink} strokeLinecap="round" strokeLinejoin="round">
      <G transform={TILT}>{lines(FACE_LINES)}</G>
      {lines(TRUNK_LINES)}
    </G>
  );
}

/** `fades` is for all that is part of the body. The rings behind it end above that. */
function Drawing({ fades, children }: { fades?: boolean; children: React.ReactNode }) {
  const id = `ends-${useId().replace(/\W/g, '')}`;
  return (
    <Svg width={BODY.width} height={BODY_TALL} viewBox={BOX}>
      {fades ? (
        <>
          <Defs>
            <LinearGradient id={`${id}-down`} gradientUnits="userSpaceOnUse" x1={0} y1={BOTTOM - 46} x2={0} y2={BOTTOM - 2}>
              <Stop offset={0} stopColor="#fff" />
              <Stop offset={1} stopColor="#000" />
            </LinearGradient>
            <Mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={200} height={BOTTOM}>
              <Rect width={200} height={BOTTOM} fill={`url(#${id}-down)`} />
            </Mask>
          </Defs>
          <G mask={`url(#${id})`}>{children}</G>
        </>
      ) : (
        children
      )}
    </Svg>
  );
}

/** Nothing is colored past the edge of the body. */
const Outline = ({ id }: { id: string }) => (
  <ClipPath id={id}>
    <Path d={HEAD} transform={TILT} />
    <Path d={TRUNK} />
  </ClipPath>
);

/** The next marks are drawn while the last ones fade, so each set names its own colors. */
function Marks({ all, each }: { all?: { colors: string[]; opacity: number }; each: (Mark & { key: string; colors: string[] })[] }) {
  const id = `felt-${useId().replace(/\W/g, '')}`;
  const inside = `${id}-inside`;
  return (
    <>
      <Defs>
        {[...(all ? [{ key: 'all', x1: 11, x2: 189, colors: all.colors }] : []), ...each].map(({ key, x1, x2, colors }) => (
          <LinearGradient key={key} id={`${id}-${key}`} gradientUnits="userSpaceOnUse" x1={x1} y1={0} x2={x2} y2={0}>
            {colors.map((color, i) => (
              <Stop key={i} offset={(i + 0.5) / colors.length} stopColor={color} />
            ))}
          </LinearGradient>
        ))}
        <Outline id={inside} />
      </Defs>
      <G clipPath={`url(#${inside})`}>
        {all ? (
          <G fill={`url(#${id}-all)`} opacity={all.opacity}>
            <Path d={HEAD} transform={TILT} />
            <Path d={TRUNK} />
          </G>
        ) : null}
        {each.map(({ key, blob, line, width, put }) => (
          <G key={key} transform={put}>
            <Path d={blob} fill={`url(#${id}-${key})`} opacity={0.5} />
            <Path d={line} fill="none" stroke={`url(#${id}-${key})`} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        ))}
      </G>
    </>
  );
}

const styles = StyleSheet.create({
  body: { width: BODY.width, height: BODY.height },
  layer: { position: 'absolute', top: 0, left: 0, width: BODY.width, height: BODY_TALL },
});
