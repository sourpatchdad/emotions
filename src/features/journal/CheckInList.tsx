import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CheckIn } from '../../storage/types';
import { radius, type Palette } from '../../theme';
import CheckInRow from './CheckInRow';
import type { Lang } from './dates';

type Props = {
  checkIns: CheckIn[];
  palette: Palette;
  lang: Lang;
  timeFmt: Intl.DateTimeFormat;
  onOpen: (checkIn: CheckIn) => void;
  onRequestDelete: (checkIn: CheckIn) => void;
};

/** One card of check-in rows separated by hairlines. Memoized so an unchanged day skips rendering. */
function CheckInList({ checkIns, palette: p, lang, timeFmt, onOpen, onRequestDelete }: Props) {
  return (
    <View style={[styles.card, { backgroundColor: p.surface }]}>
      {checkIns.map((c, i) => (
        <View key={c.id} style={i > 0 ? [styles.rule, { borderTopColor: p.hair }] : undefined}>
          <CheckInRow
            checkIn={c}
            palette={p}
            lang={lang}
            timeFmt={timeFmt}
            onOpen={onOpen}
            onRequestDelete={onRequestDelete}
          />
        </View>
      ))}
    </View>
  );
}

export default memo(CheckInList);

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, overflow: 'hidden' },
  rule: { borderTopWidth: StyleSheet.hairlineWidth },
});
