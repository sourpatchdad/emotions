import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MAX_NOTE } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { toDate, type When } from '../../domain/when';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst, useLang } from '../../i18n/useLang';
import { bubble, space, type, ui, usePalette } from '../../theme';
import { ChoicePill } from '../ChoicePill';
import { bothNotes, type Choice, type Conflict, type Field } from './useEdits';

type Props = { conflicts: readonly Conflict[]; onChoose: (field: Field, choice: Choice) => void };

const LABEL: Record<Field, string> = {
  when: 'filter.when',
  feelings: 'filter.feelings',
  sensations: 'filter.body',
  what: 'conflict.note',
  who: 'context.whoShort',
  where: 'context.whereShort',
};

/** What was changed here and somewhere else, both values in full, until the person chooses one. */
export function Conflicts({ conflicts, onChoose }: Props) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  if (conflicts.length === 0) return null;

  const words = (value: string | When | string[]) => {
    if (typeof value === 'string') return value.trim();
    if (Array.isArray(value)) return value.map((id) => nameOf(id, lang)).join(', ');
    const at = toDate(value);
    const day = dayFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(at);
    const time = value.allDay ? t('context.allDay') : new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(at);
    return `${upperFirst(day, locale)}, ${time}`;
  };

  return (
    <View style={styles.all}>
      <View accessibilityLiveRegion="polite" style={styles.head}>
        <Text accessibilityRole="header" aria-level={2} style={[type.headline, { color: p.ink }]}>
          {t('conflict.title')}
        </Text>
        <Text style={[type.callout, { color: p.inkSoft }]}>{t('conflict.body')}</Text>
      </View>
      {conflicts.map(({ field, saved, mine }) => {
        const label = t(LABEL[field]);
        const joins = field === 'what' && !!saved.trim() && !!mine.trim() && bothNotes(saved, mine).length <= MAX_NOTE;
        const choice = (key: 'keepSaved' | 'keepMine' | 'keepBoth', what: Choice) => (
          <ChoicePill label={t(`conflict.${key}`)} accessibilityLabel={`${label}: ${t(`conflict.${key}`)}`} selected={false} onPress={() => onChoose(field, what)} />
        );
        return (
          <View key={field} style={[styles.field, { borderTopColor: p.hair }]}>
            <Text style={[type.callout, ui.medium, { color: p.ink }]}>{label}</Text>
            {(['saved', 'mine'] as const).map((side) => (
              <View key={side}>
                <Text style={[type.footnote, { color: p.inkSoft }]}>{t(`conflict.${side}`)}</Text>
                <Text style={[type.body, { color: p.ink }]}>{words(side === 'saved' ? saved : mine) || t('conflict.empty')}</Text>
              </View>
            ))}
            <View style={styles.choices}>
              {choice('keepSaved', 'saved')}
              {choice('keepMine', 'mine')}
              {joins ? choice('keepBoth', 'both') : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: space.lg },
  head: { gap: space.xs },
  field: { gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap, paddingTop: space.xs },
});
