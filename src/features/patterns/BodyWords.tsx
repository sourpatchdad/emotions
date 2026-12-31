import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { AREAS, nameOf } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { HIT, space, type, ui, usePalette } from '../../theme';
import { BODY, Body } from '../../ui/art/Body';
import { Glide } from '../../ui/Glide';
import { Swap } from '../../ui/Swap';
import { Tap } from '../../ui/Tap';
import { feelingColor } from '../wheel/wheelColors';
import { textWidth } from '../wheel/wheelLabels';
import { type Beside, type Paint, type Place, type Spot } from './patterns';
import { Every, Words } from './Words';

/** The end of a line on the drawing, in its own units. */
const AT: Record<Place, { x: number; y: number }> = {
  brow: { x: 119, y: 29 },
  eyes: { x: 123, y: 44 },
  face: { x: 121, y: 55 },
  jaw: { x: 112, y: 66 },
  throat: { x: 111, y: 88 },
  arms: { x: 141, y: 104 },
  breath: { x: 132, y: 121 },
  chest: { x: 134, y: 149 },
  stomach: { x: 128, y: 190 },
  hands: { x: 172, y: 206 },
};
/** Where a finger lands for each, in points: left, top, width, height. They stand edge to edge, each around its own mark. */
export const ZONES: Record<Spot, [number, number, number, number][]> = {
  face: [[43, 7, 66, 48]],
  breath: [[43, 55, 66, 44]],
  arms: [[-7, 80, 50, 48], [109, 80, 50, 48]],
  chest: [[43, 99, 66, 44]],
  stomach: [[37, 143, 78, 44]],
  hands: [[-7, 143, 44, 44], [115, 143, 44, 44]],
};
/** What a zone is short of a whole target, on each side. It reaches over the edge of its neighbor for that. */
const reach = (size: number) => Math.max(0, HIT - size) / 2;
/** How much taller than the body the place may stay for fewer words. Taller than that, it would stand half empty. */
const SPARE = 40;
/** Between the body and the words, for the lines. */
const GAP = 26;

type Props = {
  /** Names what is shown, so another set of words fades in. */
  id: string;
  /** While this stays, the place stays as tall as it has been, so nothing around the words moves with them. For a section that ends
   *  under the body and cuts it off there. Without it the body ends with the words. */
  within?: string;
  paint: Paint;
  tint: string;
  labels: readonly Beside[];
  /** Said when there are no words. */
  empty: string;
  /** The places that can be tapped, and the one that is open. */
  spots: readonly Spot[];
  open: Spot | null;
  onSpot: (spot: Spot) => void;
  /** Names every one of them. Otherwise a long line of what was felt all over ends in how many more there are. */
  all?: boolean;
};

/** True when a word would be broken in the middle beside the body, in a narrow place or in large letters. */
export function tooNarrow(labels: readonly Beside[], lang: 'en' | 'es', width: number, fontScale: number): boolean {
  const said = labels.flatMap((l) => [...l.sensations, ...l.feelings].map((id) => nameOf(id, lang)));
  const widest = Math.max(0, ...said.flatMap((name) => name.split(' ')).map((word) => textWidth(`${word},`, type.excerpt.fontSize, true)));
  // The bold face is a little wider than the one that was measured.
  return widest * 1.06 * fontScale > width - BODY.width - GAP;
}

/** The body, with the words beside it tied by a line to their place on it. Without room for that they stand over it. */
export function BodyWords({ id, within, paint, tint, labels, empty, spots, open, onSpot, all }: Props) {
  const p = usePalette();
  const { t, lang } = useLang();
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState<number | null>(null);
  const over = width !== null && tooNarrow(labels, lang, width, fontScale);
  const [tallest, setTallest] = useState({ within, width: 0, height: 0 });
  const kept = within !== undefined && tallest.within === within && tallest.width === width ? tallest.height : 0;
  const colors = useMemo(() => {
    const out: Paint = {};
    for (const place of Object.keys(paint) as (keyof Paint)[]) out[place] = [...new Set(paint[place]!.flatMap((f) => feelingColor(f) ?? []))];
    return out;
  }, [paint]);
  return (
    <Glide id={id} hold={over ? 'bottom' : 'top'}>
      <View
        style={over ? styles.pile : [styles.row, kept > 0 && { minHeight: kept }]}
        onLayout={({ nativeEvent: { layout } }) => {
          setWidth(layout.width);
          const height = Math.min(layout.height, BODY.height + SPARE);
          setTallest((was) => (was.within === within && was.width === layout.width && was.height >= height ? was : { within, width: layout.width, height }));
        }}
      >
        {/* The body stands at the top, always as large, however many words are beside it. */}
        <View style={[over ? styles.under : styles.body, within === undefined && styles.cut]}>
          <Body paint={colors} tint={tint} />
        </View>
        <Swap fill={!over} id={id} style={over ? styles.above : styles.words}>
          <Labels labels={labels} empty={empty} all={all} lines={!over} />
        </Swap>
        {spots.flatMap((spot) =>
          ZONES[spot].map(([left, top, width, height], i) => (
            <Tap
              key={`${spot}${i}`}
              onPress={() => onSpot(spot)}
              hitSlop={{ top: reach(height), bottom: reach(height), left: reach(width), right: reach(width) }}
              // One of two shoulders or hands is enough for a screen reader.
              {...(i > 0
                ? ({ 'aria-hidden': true, tabIndex: -1, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const)
                : ({ accessibilityRole: 'button', accessibilityLabel: t('patterns.spotShows', { spot: t(`patterns.spot.${spot}`) }), accessibilityState: { selected: open === spot } } as const))}
              style={({ pressed }) => [styles.zone, { left, width, height }, over ? { bottom: BODY.height - top - height } : { top }, pressed && { backgroundColor: p.hair }]}
            />
          )),
        )}
      </View>
    </Glide>
  );
}

function Labels({ labels, empty, all, lines }: { labels: readonly Beside[]; empty: string; all?: boolean; lines: boolean }) {
  const p = usePalette();
  const [height, setHeight] = useState(0);
  const [tops, setTops] = useState<Record<string, number>>({});
  const tied = labels.filter((l) => l.at);
  const loose = labels.filter((l) => !l.at);
  const measured = lines && height > 0 && tied.every((l) => tops[l.key] !== undefined);
  return (
    <View style={[styles.labels, { justifyContent: tied.length > 0 ? 'space-evenly' : 'center', paddingBottom: loose.length > 0 ? 14 : 6 }]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {measured ? (
        <View aria-hidden pointerEvents="none" style={[styles.lines, { height }]}>
          <Svg width={BODY.width + GAP} height={height}>
            {tied.map((l) => {
              const at = AT[l.at!];
              const x = (at.x - BODY.left) * BODY.scale;
              const y = (at.y - BODY.top) * BODY.scale;
              const end = BODY.width + GAP - 7;
              return (
                <G key={l.key}>
                  <Path d={`M${x} ${y}L${Math.max(x + 6, end - 14)} ${tops[l.key] + 13}H${end}`} fill="none" stroke={p.ink} strokeWidth={1} strokeLinejoin="round" />
                  <Circle cx={x} cy={y} r={3} fill={p.ink} stroke={p.ground} strokeWidth={1.5} />
                </G>
              );
            })}
          </Svg>
        </View>
      ) : null}
      {tied.map((l) => {
        const row = (e: { nativeEvent: { layout: { y: number } } }) => {
          const { y } = e.nativeEvent.layout;
          setTops((was) => (was[l.key] === y ? was : { ...was, [l.key]: y }));
        };
        return (
          <View key={l.key} onLayout={row}>
            <Label sensations={l.sensations} feelings={l.feelings} times={l.times} />
          </View>
        );
      })}
      {loose.length > 0 ? (
        <View style={[styles.loose, tied.length > 0 && { borderTopWidth: 1, borderTopColor: p.hair, paddingTop: space.sm }]}>
          {loose.map((l, i) => (
            // The feelings of a day are of all of it, and not of what stands over them.
            <View key={l.key} style={l.key === 'felt' && i > 0 && [styles.apart, { borderTopColor: p.hair }]}>
              <Label sensations={l.sensations} feelings={l.feelings} times={l.times} over={l.key === 'over'} all={all} />
            </View>
          ))}
        </View>
      ) : null}
      {labels.length === 0 && empty ? <Text style={[type.excerpt, { color: p.inkSoft }]}>{empty}</Text> : null}
    </View>
  );
}

const OVER = AREAS.find((a) => a.id === 'body')!.name;

/** What was felt in the body stands first, in bold. Under it, small, the feelings it came with or how often. */
function Label({ sensations, feelings, times, over, all }: Omit<Beside, 'key' | 'at'> & { over?: boolean; all?: boolean }) {
  const p = usePalette();
  const { t, lang } = useLang();
  const names = sensations.map((id) => nameOf(id, lang));
  const felt = feelings.map((id) => nameOf(id, lang)).join(', ');
  const small = [type.footnote, { color: p.ink }];
  const often = times ? t('patterns.of', { n: times.n, count: times.of }) : null;
  const head = over && !all && names.length > 2 ? t('patterns.moreAfter', { names: names.slice(0, 2).join(', '), n: names.length - 2 }) : names.join(', ');
  return (
    <View accessible accessibilityLabel={[names.join(', ') || (felt ? '' : t('entry.note')), felt, often, over && OVER[lang]].filter(Boolean).join(', ')}>
      {names.length > 0 ? <Text style={[type.excerpt, ui.strong, styles.head, { color: p.ink }]}>{head}</Text> : felt ? <Every ids={feelings} /> : <Text style={[type.excerpt, ui.strong, { color: p.ink }]}>{t('entry.note')}</Text>}
      {names.length > 0 && felt ? <Words ids={feelings} /> : null}
      {often ? <Text style={small}>{often}</Text> : null}
      {over ? <Text style={small}>{OVER[lang]}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', minHeight: BODY.height },
  body: { alignSelf: 'stretch' },
  words: { flex: 1, minWidth: 0, marginLeft: GAP },
  // The body is first for a screen reader and last on the page, where it stands on the bottom edge.
  pile: { flexDirection: 'column-reverse' },
  under: { alignSelf: 'flex-start' },
  cut: { overflow: 'hidden' },
  above: { marginBottom: space.md },
  labels: { flexGrow: 1, gap: 1 },
  lines: { position: 'absolute', top: 0, left: -(BODY.width + GAP), width: BODY.width + GAP },
  loose: { gap: space.xs },
  apart: { borderTopWidth: 1, marginTop: space.xs, paddingTop: space.sm },
  head: { paddingVertical: 3 },
  zone: { position: 'absolute', borderRadius: 12, minHeight: 0, maxHeight: HIT },
});
