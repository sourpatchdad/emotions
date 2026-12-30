import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Direction, Ring, Selections } from '../../domain/types';
import { bubble, radius, space, type, usePalette } from '../../theme';
import { ChevronRight } from '../../ui/Icons';
import { ORDER, colorOf, segFor, type Built } from '../wheel/wheelSelection';
import { Tap } from '../../ui/Tap';

type Props = {
  built: Built;
  direction: Direction;
  selections: Selections;
  compact: boolean;
  /** Takes back this ring and every ring after it. */
  onClear: (ring: Ring) => void;
  /** Sits at the end of the path. */
  children?: React.ReactNode;
};

/** The rings chosen so far, in order. Tapping one goes back to it. */
export function PathChips({ built, direction, selections, compact, onClear, children }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const rings = ORDER[direction].filter((r) => selections[r] != null);
  if (rings.length === 0) return null;
  return (
    <View style={[styles.path, compact && styles.compact]}>
      {rings.map((ring, i) => {
        const seg = segFor(built, ring, selections)!;
        return (
          // The chevron travels with the chip it leads into, so a wrap never strands it.
          <View key={ring} style={styles.step}>
            {i > 0 ? <ChevronRight color={p.inkFaint} /> : null}
            <Tap
              accessibilityRole="button"
              accessibilityLabel={t('a11y.breadcrumb', { name: seg.name })}
              onPress={() => onClear(ring)}
              hitSlop={{ top: 8, bottom: 8 }}
              style={({ pressed }) => [styles.chip, { borderColor: p.hair, opacity: pressed ? 0.6 : 1 }]}
            >
              <View style={[styles.dot, { backgroundColor: colorOf(seg) }]} />
              <Text style={[type.footnote, { color: p.ink, flexShrink: 1 }]} numberOfLines={2}>
                {seg.name}
              </Text>
            </Tap>
          </View>
        );
      })}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  path: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space.xs, rowGap: bubble.rowGap, marginTop: space.lg },
  compact: { marginTop: space.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.xs, maxWidth: '100%' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: bubble.gap,
    ...bubble.small,
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
