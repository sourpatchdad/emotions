import React, { memo, useMemo } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Palette } from '../../theme';
import { ringColors } from './dayDepth';
import type { Band } from './MonthTile';

/** Side of the square the ring is drawn in, with room for the outline of the chosen day. */
export const RING_BOX = 46;
const R = 17;
const STROKE = 4;

const at = (turn: number) => {
  const a = (turn - 0.25) * 2 * Math.PI;
  return `${(R * Math.cos(a)).toFixed(3)} ${(R * Math.sin(a)).toFixed(3)}`;
};

type Props = {
  palette: Palette;
  /** The feelings named that day, in wheel order. */
  bands: readonly Pick<Band, 'color' | 'count'>[];
  selected: boolean;
  /** A day to come has no ring to fill. */
  future: boolean;
  /** Smaller where seven days have less room. */
  size?: number;
};

/**
 * A day's feelings as a quiet ring around its number: each as long as its share of the day,
 * lightened toward the paper and melting into the next, like the squares of the month.
 */
export const DayRing = memo(function DayRing({ palette: p, bands, selected, future, size = RING_BOX }: Props) {
  const colors = useMemo(() => ringColors(bands.map((b) => ({ color: b.color, share: b.count })), p), [bands, p]);
  const step = 1 / colors.length;
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`${-RING_BOX / 2} ${-RING_BOX / 2} ${RING_BOX} ${RING_BOX}`}
      style={{ position: 'absolute' }}
    >
      {colors.length === 0 ? (
        future ? null : <Circle r={R} fill="none" stroke={p.hair} strokeWidth={1.5} />
      ) : colors.length === 1 ? (
        <Circle r={R} fill="none" stroke={colors[0]} strokeWidth={STROKE} />
      ) : (
        // Each piece runs a little under the next, so no paper shows through the joins.
        colors.map((c, i) => (
          <Path key={i} d={`M ${at(i * step)} A ${R} ${R} 0 0 1 ${at((i + 1.3) * step)}`} fill="none" stroke={c} strokeWidth={STROKE} />
        ))
      )}
      {selected ? <Circle r={RING_BOX / 2 - 1} fill="none" stroke={p.ink} strokeWidth={1.5} /> : null}
    </Svg>
  );
});
