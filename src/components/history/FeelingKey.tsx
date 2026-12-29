import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { figures, radius, space, type, ui, type Palette } from '../../theme';
import type { Band } from './MonthTile';

const GAP = 6;

type Props = {
  palette: Palette;
  /** Width of the text column the key fills. */
  width: number;
  fontScale: number;
  bands: Band[];
  picked: string | null;
  onPick: (coreId: string) => void;
};

/**
 * Names the colors in the month grid. Some of the wheel's colors look alike to a color-blind
 * reader, so the key also works as a lens: tap a feeling and only its days stay in color.
 * It sits in equal columns, names on the left and counts on the right, so it reads as a table.
 */
function FeelingKey({ palette: p, width, fontScale, bands, picked, onPick }: Props) {
  const { t } = useTranslation();
  const columns = width >= 350 && fontScale <= 1.1 ? 3 : 2;
  const itemWidth = Math.floor((width - GAP * (columns - 1)) / columns);
  return (
    <View style={styles.key}>
      {bands.map((b) => {
        const on = b.coreId === picked;
        return (
          <Pressable
            key={b.coreId}
            // Not named in what is on screen; it keeps its place so nothing moves under a thumb.
            disabled={b.count === 0}
            onPress={() => onPick(b.coreId)}
            accessibilityRole="button"
            accessibilityLabel={t('history.keyItem', { name: b.name, count: b.count })}
            accessibilityHint={t('history.keyHint')}
            accessibilityState={b.count === 0 ? { selected: on, disabled: true } : { selected: on }}
            hitSlop={{ top: 7, bottom: 7, left: 3, right: 3 }}
            style={({ pressed }) => [
              styles.item,
              { width: itemWidth },
              { borderColor: on ? p.ink : p.hair, backgroundColor: on ? p.surface : 'transparent' },
              pressed && styles.pressed,
            ]}
          >
            {/* Only the dot fades at zero. The words stay readable, in soft ink. */}
            <View style={[styles.swatch, { backgroundColor: b.color }, b.count === 0 && styles.none]} />
            <Text style={[type.footnote, ui.medium, styles.name, { color: b.count === 0 ? p.inkSoft : p.ink }]}>{b.name}</Text>
            <Text style={[type.footnote, figures, { color: p.inkSoft }]}>{b.count}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default memo(FeelingKey);

const styles = StyleSheet.create({
  key: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
  pressed: { opacity: 0.6 },
  none: { opacity: 0.3 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  name: { flex: 1 },
});
