import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { figures, space, type, usePalette } from '../../theme';
import { StarIcon } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';
import { EntryPainting } from './EntryPainting';

type Props = {
  checkIn: CheckIn;
  timeFmt: Intl.DateTimeFormat;
  onOpen: (id: string) => void;
};

const PICTURE = 68;

/** One check-in in the journal beside its own painting, which carries the color. Opens it. */
function EntryRow({ checkIn: c, timeFmt, onOpen }: Props) {
  const p = usePalette();
  const { t, lang } = useLang();
  const time = c.allDay ? t('context.allDay') : timeFmt.format(new Date(c.createdAt));
  const feelings = feelingsOf(c).map((id) => nameOf(id, lang));
  const sensations = sensationsOf(c).map((id) => nameOf(id, lang)).join(', ');
  const around = [c.who, c.where].filter(Boolean).join(', ');
  // Read in the order it is seen, so asking for a row by its first words finds it.
  const label = [
    ...(feelings.length > 0 ? [...feelings, time, sensations] : [sensations || t('entry.note'), time]),
    c.what,
    around,
    c.starred ? t('entry.starred') : null,
  ];

  return (
    <Tap
      onPress={() => onOpen(c.id)}
      accessibilityRole="button"
      accessibilityLabel={label.filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <EntryPainting checkIn={c} width={PICTURE} shape="round" />
      <View style={styles.words}>
        <View style={styles.top}>
          <Text style={[type.headline, styles.names, { color: p.ink }]}>{feelings.join(', ') || sensations || t('entry.note')}</Text>
          {c.starred ? <StarIcon size={14} color={p.ink} filled /> : null}
          <Text style={[type.footnote, figures, { color: p.inkSoft }]}>{time}</Text>
        </View>
        {feelings.length > 0 && sensations ? <Text style={[type.callout, { color: p.inkSoft }]}>{sensations}</Text> : null}
        {c.what ? (
          <Text numberOfLines={4} style={[type.excerpt, { color: p.ink }]}>
            {c.what}
          </Text>
        ) : null}
        {around ? <Text style={[type.footnote, { color: p.inkSoft }]}>{around}</Text> : null}
      </View>
    </Tap>
  );
}

export default memo(EntryRow);

const styles = StyleSheet.create({
  // No rule between two of them: the pictures and the space do that.
  row: { flexDirection: 'row', paddingVertical: space.md, gap: space.lg },
  words: { flex: 1, gap: space.xs },
  pressed: { opacity: 0.6 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  names: { flex: 1 },
});
