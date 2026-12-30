import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { bubble, figures, radius, type, ui, type Palette } from '../../theme';
import type { Band } from './MonthTile';
import { Tap } from '../../ui/Tap';

type Props = {
  palette: Palette;
  bands: Band[];
  picked: string | null;
  onPick: (coreId: string) => void;
};

/**
 * Names the colors in the month grid. Some of the wheel's colors look alike to a color-blind
 * reader, so the key also works as a lens: tap a feeling and only its days stay in color.
 * Each bubble hugs its name and count, and the row wraps where the phone's width ends.
 */
function FeelingKey({ palette: p, bands, picked, onPick }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.key}>
      {bands.map((b) => {
        const on = b.coreId === picked;
        return (
          <Tap
            key={b.coreId}
            // Not named in what is on screen; it keeps its place so nothing moves under a thumb.
            disabled={b.count === 0}
            onPress={() => onPick(b.coreId)}
            accessibilityRole="button"
            accessibilityLabel={t('history.keyItem', { name: b.name, count: b.count })}
            accessibilityHint={t('history.keyHint')}
            accessibilityState={b.count === 0 ? { selected: on, disabled: true } : { selected: on }}
            hitSlop={bubble.slop.small}
            style={({ pressed }) => [
              styles.item,
              { borderColor: on ? p.ink : p.hair, backgroundColor: on ? p.surface : 'transparent' },
              pressed && styles.pressed,
            ]}
          >
            {/* Only the dot fades at zero. The words stay readable, in soft ink. */}
            <View style={[styles.swatch, { backgroundColor: b.color }, b.count === 0 && styles.none]} />
            <Text style={[type.footnote, ui.medium, { color: b.count === 0 ? p.inkSoft : p.ink }]}>{b.name}</Text>
            <Text style={[type.footnote, figures, { color: p.inkSoft }]}>{b.count}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

export default memo(FeelingKey);

const styles = StyleSheet.create({
  key: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: bubble.gap,
    ...bubble.small,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
  pressed: { opacity: 0.6 },
  none: { opacity: 0.3 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
