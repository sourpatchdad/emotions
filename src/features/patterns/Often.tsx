import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { CheckIn } from '../../domain/checkIn';
import { mentions } from '../../domain/people';
import { useLang } from '../../i18n/useLang';
import type { Language } from '../../domain/vocabulary';
import { space, type, ui, usePalette } from '../../theme';
import { Picture, type PictureName } from '../../ui/art/Picture';
import { peoplePicture, placePicture } from './around';
import { dayPartOf, type DayPart } from './patterns';

const TIME: Record<DayPart, PictureName> = { morning: 'morning', afternoon: 'day', evening: 'evening', allDay: 'day' };
/** Once is not a pattern, so it gets no picture. */
const LEAST = 2;

export type Most = { part: { id: DayPart; count: number } | null; where: { name: string; count: number } | null; who: { name: string; count: number } | null };

/** The time of day, the place and the person that came up most, each in at least two of these check-ins. */
export function mostOf(checkIns: readonly CheckIn[], lang: Language): Most {
  const parts = new Map<DayPart, number>();
  for (const c of checkIns) parts.set(dayPartOf(c), (parts.get(dayPartOf(c)) ?? 0) + 1);
  const [part] = [...parts].filter(([, n]) => n >= LEAST).sort((a, b) => b[1] - a[1]);
  return {
    part: part ? { id: part[0], count: part[1] } : null,
    where: mentions(checkIns, 'where', lang, { least: LEAST, most: 1 })[0] ?? null,
    who: mentions(checkIns, 'who', lang, { least: LEAST, most: 1 })[0] ?? null,
  };
}

/** When, where and who with, for one feeling. It says what was saved together and never why. */
export function Often({ most, of }: { most: Most; of: number }) {
  const { t } = useLang();
  return (
    <View style={styles.row}>
      {most.part ? <One title={t('filter.when')} picture={TIME[most.part.id]} name={t(`patterns.${most.part.id}`)} count={most.part.count} of={of} /> : null}
      {most.where ? <One title={t('context.whereShort')} picture={placePicture(most.where.name)} name={most.where.name} count={most.where.count} of={of} /> : null}
      {most.who ? <One title={t('entry.whoWith')} picture={peoplePicture(most.who.name)} name={most.who.name} count={most.who.count} of={of} /> : null}
    </View>
  );
}

function One({ title, picture, name, count, of }: { title: string; picture: PictureName; name: string; count: number; of: number }) {
  const p = usePalette();
  const { t } = useLang();
  const often = t('patterns.of', { n: count, count: of });
  return (
    <View accessible accessibilityLabel={`${title}: ${name}, ${often}`} style={styles.one}>
      <Text style={[type.footnote, styles.center, { color: p.inkSoft }]}>{title}</Text>
      <Picture name={picture} width={58} />
      <Text style={[type.excerpt, ui.strong, styles.center, styles.name, { color: p.ink }]}>{name}</Text>
      <Text style={[type.footnote, styles.center, { color: p.inkSoft }]}>{often}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm, paddingBottom: 10 },
  one: { flex: 1, minWidth: 0, alignItems: 'center' },
  center: { textAlign: 'center', marginBottom: 4 },
  name: { marginTop: 4, marginBottom: 0 },
});
