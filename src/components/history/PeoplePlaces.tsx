import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { space, type, type Palette } from '../../theme';
import { ChoicePill } from '../ui/ChoicePill';
import type { Mention } from './mentions';

type Props = {
  palette: Palette;
  people: Mention[];
  places: Mention[];
  picked: Mention | null;
  onPick: (mention: Mention) => void;
};

/**
 * The people and places noted most this month. Tapping one narrows the whole month to the
 * check-ins that note it, pleasant and hard ones alike.
 */
function PeoplePlaces({ palette: p, people, places, picked, onPick }: Props) {
  const { t } = useTranslation();
  const none = people.length + places.length === 0;
  const row = (label: string, list: Mention[]) =>
    list.length > 0 ? (
      <View style={styles.row} accessibilityLabel={label}>
        {list.map((m) => (
          <ChoicePill
            key={m.key}
            small
            label={m.name}
            count={m.count}
            accessibilityLabel={t('history.mention', { name: m.name, count: m.count })}
            accessibilityHint={t('history.mentionHint')}
            selected={picked?.kind === m.kind && picked.key === m.key}
            onPress={() => onPick(m)}
          />
        ))}
      </View>
    ) : null;
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[type.headline, { color: p.ink }]}>
        {t('history.peoplePlaces')}
      </Text>
      <Text style={[type.footnote, styles.hint, { color: p.inkSoft }]}>
        {t(none ? 'history.peoplePlacesEmpty' : 'history.peoplePlacesHint')}
      </Text>
      {row(t('context.who'), people)}
      {row(t('context.where'), places)}
    </View>
  );
}

export default memo(PeoplePlaces);

const styles = StyleSheet.create({
  group: { marginTop: space.xl, gap: space.sm },
  hint: { marginTop: -space.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
