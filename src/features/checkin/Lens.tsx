import React, { useImperativeHandle, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { balanced, space, type, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import type { Segment } from '../wheel/wheelGeometry';

export type LensHandle = { show: (segment: Segment | null) => void };

type Props = {
  ref: React.Ref<LensHandle>;
  onPick: (segment: Segment) => void;
  /** What stands here while no word is being read. */
  children: React.ReactNode;
};

/**
 * Spells out the word at the top of the wheel, level and in full, while the person turns it. It keeps
 * the word to itself, so a turning wheel redraws these lines and nothing else.
 */
export function Lens({ ref, onPick, children }: Props) {
  const { t } = useTranslation();
  const [segment, setSegment] = useState<Segment | null>(null);
  useImperativeHandle(ref, () => ({ show: setSegment }), []);
  if (!segment) return children;
  return (
    <View style={styles.lens}>
      <Meaning name={segment.name} meaning={segment.meaning} />
      <PillButton
        variant="outline"
        label={t('checkIn.choose')}
        accessibilityHint={segment.name}
        onPress={() => {
          setSegment(null);
          onPick(segment);
        }}
      />
    </View>
  );
}

/** A word and what it means. */
export function Meaning({ name, meaning, live }: { name: string; meaning: string; live?: boolean }) {
  const p = usePalette();
  return (
    <View accessibilityLiveRegion={live ? 'polite' : 'none'} style={styles.meaning}>
      <Text style={[type.headline, balanced, { color: p.ink }]}>{name}</Text>
      <Text style={[type.callout, balanced, { color: p.inkSoft }]} textBreakStrategy="balanced">
        {meaning}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  lens: { alignItems: 'center', gap: space.sm },
  meaning: { alignItems: 'center', maxWidth: 420 },
});
