import React, { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { FADE } from './ease';
import { Fade } from './Fade';
import { useReduceMotion } from './useReduceMotion';

const OUT = 140;
const PAUSE = 90;

type Held = { id: string; node: React.ReactNode };
type SwapProps = {
  /** Names what it holds. Another name is another thing. */
  id: string;
  /** For a ground: the next one is there at once, and the last one fades away over it. */
  ground?: boolean;
  /** What it holds is as tall as it is. */
  fill?: boolean;
  /** What it holds stands at the end of its line. */
  end?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/** What was here fades out before what takes its place fades in, so two things are never read at once. */
export function Swap({ id, ground, fill, end, style, children }: SwapProps) {
  const still = useReduceMotion();
  const [now, setNow] = useState<Held>({ id, node: children });
  const [old, setOld] = useState<Held | null>(null);
  if (now.id !== id) {
    setOld(still ? null : now);
    setNow({ id, node: children });
  } else if (now.node !== children) {
    setNow({ id, node: children });
  }
  return (
    <View style={style}>
      <Layer key={now.id} late={old !== null && !ground} fill={fill}>
        {now.node}
      </Layer>
      {old && old.id !== now.id ? (
        <Layer key={old.id} gone slow={ground} fill={fill} end={end} onGone={() => setOld(null)}>
          {old.node}
        </Layer>
      ) : null}
    </View>
  );
}

type LayerProps = { gone?: boolean; late?: boolean; slow?: boolean; fill?: boolean; end?: boolean; onGone?: () => void; children: React.ReactNode };

const Layer = ({ gone = false, late = false, slow, fill, end, onGone, children }: LayerProps) => (
  <Fade
    shown={!gone}
    arrives={late}
    ms={gone && !slow ? OUT : FADE}
    wait={gone ? 0 : PAUSE}
    onDone={gone ? onGone : undefined}
    {...(gone ? ({ 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const) : null)}
    style={[gone ? [styles.over, fill && styles.whole, end && styles.end] : fill && styles.fill, { pointerEvents: gone ? 'none' : 'box-none' }]}
  >
    {children}
  </Fade>
);

const styles = StyleSheet.create({
  over: { position: 'absolute', top: 0, left: 0, right: 0 },
  whole: { bottom: 0 },
  // Room for one that was wider than what comes.
  end: { left: -200, alignItems: 'flex-end' },
  fill: { flexGrow: 1 },
});
