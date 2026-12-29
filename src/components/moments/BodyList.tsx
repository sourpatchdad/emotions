import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { BodyAreaId } from '../../data/bodyAreas';
import { figures, HIT, radius, space, type, ui, type Palette } from '../../theme';
import { Tap } from '../ui/Tap';

type Props = {
  palette: Palette;
  areas: readonly { id: BodyAreaId; count: number }[];
  picked: BodyAreaId | null;
  onPick: (area: BodyAreaId) => void;
};

/** The parts of the body that came up, from the head down, two to a row. */
function BodyList({ palette: p, areas, picked, onPick }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.grid}>
      {areas.map((a) => {
        const on = a.id === picked;
        const name = t(`body.${a.id}`);
        return (
          <Tap
            key={a.id}
            onPress={() => onPick(a.id)}
            accessibilityRole="button"
            accessibilityLabel={t('moments.pick', { name, count: a.count })}
            accessibilityHint={t(on ? 'moments.unpickHint' : 'moments.pickHint')}
            accessibilityState={{ selected: on }}
            style={({ pressed }) => [
              styles.area,
              { borderColor: on ? p.ink : p.hair, backgroundColor: on ? p.surface : 'transparent', opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Text style={[type.callout, ui.medium, styles.name, { color: p.ink }]}>{name}</Text>
            <Text style={[type.footnote, figures, { color: p.inkSoft }]}>{a.count}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

export default memo(BodyList);

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg },
  area: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: HIT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
  name: { flex: 1 },
});
