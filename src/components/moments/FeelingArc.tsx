import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { labelColorOn } from '../../../components/EmotionWheel';
import { textWidth } from '../../../components/wheelLabels';
import { EMOTIONS } from '../../data/emotions';
import { labelFor } from '../../data/lookup';
import { HIT, ui, type Palette } from '../../theme';
import { coreColor } from '../history/coreColor';
import { depthColor } from '../history/dayDepth';
import type { Lang } from '../history/dates';

const SPAN = 180 / EMOTIONS.length;
/** The hub, as a share of the radius. */
const HUB = 0.44;
/** Where a word sits between the hub and the rim: toward the rim, where a wedge is widest. */
const WORD = 0.75;
const LABEL = 16;
const LABEL_MIN = 11;

type Props = {
  palette: Palette;
  lang: Lang;
  width: number;
  /** Check-ins that name each core emotion. */
  counts: ReadonlyMap<string, number>;
  picked: string | null;
  onPick: (coreId: string) => void;
};

/** The wheel's six core emotions as a half dial. Tapping one shows its moments; tapping it again shows all. */
function FeelingArc({ palette: p, lang, width, counts, picked, onPick }: Props) {
  const { t } = useTranslation();
  const R = width / 2;
  const at = (r: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    return { x: R + r * Math.cos(a), y: R - r * Math.sin(a) };
  };
  const names = EMOTIONS.map((e) => labelFor(e.id, lang));
  // One size for all six: the largest at which the longest word fits across its wedge.
  const room = 2 * R * WORD * Math.sin((SPAN * Math.PI) / 360) - 6;
  const widest = Math.max(...names.map((n) => textWidth(n, 1, true)));
  const size = Math.max(LABEL_MIN, Math.min(LABEL, room / widest));

  return (
    <View style={{ width, height: R }}>
      <Svg width={width} height={R} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {EMOTIONS.map((e, i) => {
          const from = 180 - i * SPAN;
          const [a, b, c, d] = [at(R, from), at(R, from - SPAN), at(R * HUB, from - SPAN), at(R * HUB, from)];
          const color = coreColor(e.id, p.scheme) ?? p.inkFaint;
          // The one picked keeps its full color and the rest rest in the paper.
          const fill = depthColor(color, p, picked === e.id ? 4 : picked ? 1 : 3);
          const mid = from - SPAN / 2;
          const word = at(R * WORD, mid);
          return (
            <React.Fragment key={e.id}>
              <Path
                d={`M${a.x} ${a.y}A${R} ${R} 0 0 1 ${b.x} ${b.y}L${c.x} ${c.y}A${R * HUB} ${R * HUB} 0 0 0 ${d.x} ${d.y}Z`}
                fill={fill}
                stroke={p.bg}
                strokeWidth={2}
                onPress={() => onPick(e.id)}
              />
              <SvgText
                x={word.x}
                y={word.y + size * 0.33}
                transform={`rotate(${90 - mid} ${word.x} ${word.y})`}
                textAnchor="middle"
                fontFamily={ui.strong.fontFamily}
                fontSize={size}
                fill={labelColorOn(fill)}
                onPress={() => onPick(e.id)}
              >
                {names[i]}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
      {/* A button over each word, for screen readers and keyboards; the wedge around it takes touches too. */}
      {EMOTIONS.map((e, i) => {
        const word = at(R * WORD, 180 - (i + 0.5) * SPAN);
        return (
          <Pressable
            key={e.id}
            onPress={() => onPick(e.id)}
            accessibilityRole="button"
            accessibilityLabel={t('moments.pick', { name: names[i], count: counts.get(e.id) ?? 0 })}
            accessibilityHint={t(picked === e.id ? 'moments.unpickHint' : 'moments.pickHint')}
            accessibilityState={{ selected: picked === e.id }}
            style={[styles.target, { left: word.x - HIT / 2, top: Math.min(word.y - HIT / 2, R - HIT) }]}
          />
        );
      })}
    </View>
  );
}

export default memo(FeelingArc);

const styles = StyleSheet.create({
  target: { position: 'absolute', width: HIT, height: HIT },
});
