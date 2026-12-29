import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { CheckIn, EntryRecord } from '../../db/types';
import { labelFor } from '../../data/lookup';
import { figures, space, type, ui, type Palette } from '../../theme';
import { coreColor } from '../history/coreColor';
import { StarIcon } from '../ui/Icons';
import { feltAt, type BodyPick } from './bodyMoments';
import type { Lang } from '../history/dates';

export type MomentFormats = {
  weekday: Intl.DateTimeFormat;
  time: Intl.DateTimeFormat;
  /** The whole date, for screen readers. */
  spoken: Intl.DateTimeFormat;
};

type Props = {
  checkIn: CheckIn;
  /** The core emotion being read. Its feelings lead; others in the same check-in are only mentioned. */
  coreId: string | null;
  /** Or the part of the body being read. The feelings named with it lead. */
  body?: BodyPick | null;
  palette: Palette;
  lang: Lang;
  formats: MomentFormats;
  /** The first row under a month heading has no rule above it. */
  first: boolean;
  onOpen: (checkIn: CheckIn) => void;
};

/** One moment: its day, what was felt, and what was written. Opens the check-in. */
function MomentRow({ checkIn: c, coreId, body, palette: p, lang, formats, first, onOpen }: Props) {
  const { t } = useTranslation();
  const date = new Date(c.createdAt);
  const time = c.allDay ? t('context.allDay') : formats.time.format(date);
  const leads = (e: EntryRecord) => (body ? feltAt(e, body) : !coreId || e.coreId === coreId);
  const about = c.entries.filter(leads);
  const others = c.entries.filter((e) => !leads(e));
  // Read by body, the row says which signal it was.
  const felt = body ? [...new Set(about.map((e) => labelFor(e.symptomId, lang)))].join(', ') : null;
  const also =
    others.length > 0 ? t('moments.also', { names: others.map((e) => labelFor(e.nuanceId, lang)).join(', ') }) : null;
  const context = [c.who, c.where].filter(Boolean).join(', ');
  const label = [
    formats.spoken.format(date),
    time,
    ...about.map((e) => labelFor(e.nuanceId, lang)),
    felt,
    c.what,
    context,
    also,
    c.starred ? t('detail.starred') : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      onPress={() => onOpen(c)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t('history.openHint')}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.hair },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.date}>
        <Text style={[type.title, figures, { color: p.ink }]}>{date.getDate()}</Text>
        <Text style={[type.caption, { color: p.inkSoft }]}>{formats.weekday.format(date)}</Text>
      </View>
      <View style={styles.text}>
        <View style={styles.top}>
          <View style={styles.feelings}>
            {about.map((e, i) => (
              <View key={`${e.symptomId}-${i}`} style={styles.feeling}>
                <View style={[styles.dot, { backgroundColor: coreColor(e.coreId, p.scheme) ?? p.inkFaint }]} />
                <Text style={[type.callout, ui.strong, styles.name, { color: p.ink }]}>{labelFor(e.nuanceId, lang)}</Text>
              </View>
            ))}
          </View>
          <Text style={[type.footnote, figures, { color: p.inkSoft }]}>{time}</Text>
          {c.starred ? <StarIcon size={14} color={p.ink} filled /> : null}
        </View>
        {felt ? <Text style={[type.footnote, { color: p.inkSoft }]}>{felt}</Text> : null}
        {c.what ? <Text style={[type.callout, { color: p.ink }]}>{c.what}</Text> : null}
        {context ? <Text style={[type.footnote, { color: p.inkSoft }]}>{context}</Text> : null}
        {also ? <Text style={[type.footnote, { color: p.inkSoft }]}>{also}</Text> : null}
      </View>
    </Pressable>
  );
}

export default memo(MomentRow);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, paddingVertical: space.md },
  pressed: { opacity: 0.6 },
  date: { minWidth: 36, alignItems: 'center' },
  text: { flex: 1, gap: 2, paddingTop: space.xs },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm },
  feelings: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md },
  feeling: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  name: { flexShrink: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
