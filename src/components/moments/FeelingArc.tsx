import React, { memo } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { labelColorOn } from '../../../components/EmotionWheel';
import { EMOTIONS } from '../../data/emotions';
import { labelFor } from '../../data/lookup';
import { HIT, ui, type Palette } from '../../theme';
import { coreColor } from '../history/coreColor';
import { depthColor } from '../history/dayDepth';
import type { Lang } from '../history/dates';
import { HUB, WORD, dialLabels } from './dialLabels';
import { Tap } from '../ui/Tap';

const SPAN = 180 / EMOTIONS.length;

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
  const { size, along } = dialLabels(names, R, SPAN, PixelRatio.getFontScale());
  const wordAt = R * (along ? (1 + HUB) / 2 : WORD);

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
          const word = at(wordAt, mid);
          // Along the radius, both halves read upright: toward the hub on the left, away on the right.
          const turn = along ? (mid > 90 ? 180 - mid : -mid) : 90 - mid;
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
                transform={`rotate(${turn} ${word.x} ${word.y})`}
                textAnchor="middle"
                fontFamily={ui.medium.fontFamily}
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
        const word = at(wordAt, 180 - (i + 0.5) * SPAN);
        return (
          <Tap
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
