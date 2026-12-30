import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { figures, space, type, ui, usePalette } from '../../theme';
import { StarIcon } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';
import { feelingColor } from '../wheel/wheelColors';

type Props = {
  checkIn: CheckIn;
  timeFmt: Intl.DateTimeFormat;
  /** The first entry of a day has no rule above it. */
  first: boolean;
  onOpen: (id: string) => void;
};

/** One check-in in the journal. Opens it. */
function EntryRow({ checkIn: c, timeFmt, first, onOpen }: Props) {
  const p = usePalette();
  const { t, lang } = useLang();
  const time = c.allDay ? t('context.allDay') : timeFmt.format(new Date(c.createdAt));
  const feelings = feelingsOf(c);
  const sensations = sensationsOf(c).map((id) => nameOf(id, lang)).join(', ');
  const around = [c.who, c.where].filter(Boolean).join(', ');
  // Read in the order it is seen, so asking for a row by its first words finds it.
  const label = [
    ...(feelings.length > 0 ? [...feelings.map((id) => nameOf(id, lang)), time, sensations] : [sensations || t('entry.note'), time]),
    c.what,
    around,
    c.starred ? t('entry.starred') : null,
  ];

  return (
    <Tap
      onPress={() => onOpen(c.id)}
      accessibilityRole="button"
      accessibilityLabel={label.filter(Boolean).join(', ')}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.hair },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.top}>
        {feelings.length > 0 ? (
          <View style={styles.feelings}>
            {feelings.map((id) => (
              <View key={id} style={styles.feeling}>
                <View style={[styles.dot, { backgroundColor: feelingColor(id) ?? p.inkFaint }]} />
                <Text style={[type.body, ui.medium, styles.shrink, { color: p.ink }]}>{nameOf(id, lang)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[type.body, ui.medium, styles.feelings, { color: p.ink }]}>{sensations || t('entry.note')}</Text>
        )}
        {c.starred ? <StarIcon size={14} color={p.ink} filled /> : null}
        <Text style={[type.footnote, figures, { color: p.inkSoft }]}>{time}</Text>
      </View>
      {feelings.length > 0 && sensations ? <Text style={[type.callout, { color: p.inkSoft }]}>{sensations}</Text> : null}
      {c.what ? (
        <Text numberOfLines={4} style={[type.callout, { color: p.ink }]}>
          {c.what}
        </Text>
      ) : null}
      {around ? <Text style={[type.footnote, { color: p.inkSoft }]}>{around}</Text> : null}
    </Tap>
  );
}

export default memo(EntryRow);

const styles = StyleSheet.create({
  row: { paddingVertical: space.md, gap: space.xs },
  pressed: { opacity: 0.6 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  feelings: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md },
  feeling: { flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: '100%' },
  shrink: { flexShrink: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
