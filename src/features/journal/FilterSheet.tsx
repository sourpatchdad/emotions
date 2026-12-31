import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { dayKey, dayKeyOfIso } from '../../domain/dates';
import { isFiltered, type Filter } from '../../domain/filter';
import { mentions } from '../../domain/people';
import { FAMILIES, familyOf, findFamily, nameOf, sensationKey } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { bubble, space, type, usePalette } from '../../theme';
import { ChoicePill } from '../../ui/ChoicePill';
import { DateRange } from '../../ui/DateRange';
import { BodyIcon, PersonIcon, PlaceIcon } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { Sheet } from '../../ui/Sheet';
import { feelingColor } from '../wheel/wheelColors';
import { Unfold } from '../../ui/Unfold';
import { SPANS, spanStart } from './filterWords';

type Props = {
  visible: boolean;
  checkIns: readonly CheckIn[];
  filter: Filter;
  /** How many check-ins the filter lets through. */
  found: number;
  onChange: (filter: Filter) => void;
  onClose: () => void;
};

const PARTS = ['morning', 'afternoon', 'evening', 'allDay'] as const;
const EVERYONE = { least: 1, most: 40 };

/** Narrows the journal by what is actually in it. Changes show at once behind the page. */
export function FilterSheet({ visible, found, onClose, ...rest }: Props) {
  const { t } = useLang();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('filter.title')}
      footer={
        <>
          <PillButton label={t('filter.show', { count: found })} onPress={onClose} />
          <Unfold open={isFiltered(rest.filter)} gap={space.sm}>
            <PillButton variant="text" label={t('filter.clear')} onPress={() => rest.onChange({})} />
          </Unfold>
        </>
      }
    >
      <Choices {...rest} />
    </Sheet>
  );
}

function Choices({ checkIns, filter, onChange }: Pick<Props, 'checkIns' | 'filter' | 'onChange'>) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const today = dayKey(new Date());

  const { feelings, sensations } = useMemo(() => {
    const byFamily = new Map<string, Set<string>>();
    const body = new Set<string>();
    for (const c of checkIns) {
      for (const id of feelingsOf(c)) {
        const family = familyOf(id)?.id;
        if (family) byFamily.set(family, (byFamily.get(family) ?? new Set()).add(id));
      }
      for (const id of sensationsOf(c)) body.add(sensationKey(id));
    }
    const words = FAMILIES.flatMap((f) => {
      const inside = byFamily.get(f.id);
      return inside ? [f.id, ...[...inside].filter((id) => id !== f.id)] : [];
    });
    return { feelings: words, sensations: [...body].sort((a, b) => nameOf(a, lang).localeCompare(nameOf(b, lang), locale)) };
  }, [checkIns, lang, locale]);
  const people = useMemo(() => mentions(checkIns, 'who', locale, EVERYONE), [checkIns, locale]);
  const places = useMemo(() => mentions(checkIns, 'where', locale, EVERYONE), [checkIns, locale]);

  const toggle = <K extends keyof Filter>(key: K, value: Filter[K]) => onChange({ ...filter, [key]: filter[key] === value ? undefined : value });
  /** Patterns can ask for two feelings at once. Each goes on its own; another one takes the place of both. */
  const toggleFeeling = (id: string) => {
    const { feeling, alsoFeeling, broadOnly, ...rest } = filter;
    if (id === alsoFeeling) onChange({ ...rest, feeling, broadOnly });
    else if (id !== feeling) onChange({ ...rest, feeling: id });
    // A broad word asked for beside another one means the word itself, and still does alone.
    else onChange({ ...rest, feeling: alsoFeeling, broadOnly: (alsoFeeling && !!findFamily(alsoFeeling)) || undefined });
  };
  const first = checkIns.length > 0 ? dayKeyOfIso(checkIns[checkIns.length - 1].createdAt) : today;
  const ranges = SPANS.map((days) => ({ days, from: spanStart(today, days) }));

  const group = (title: string, children: React.ReactNode, icon?: React.ReactNode) => (
    <View style={styles.group}>
      <View style={styles.heading}>
        {icon}
        <Text accessibilityRole="header" aria-level={2} style={[type.headline, styles.title, { color: p.ink }]}>
          {title}
        </Text>
      </View>
      <View style={styles.pills}>{children}</View>
    </View>
  );

  return (
    <View style={styles.page}>
      {group(
        t('filter.when'),
        <>
          {ranges.map((r) => {
            const on = filter.from === r.from && filter.to === today;
            return (
              <ChoicePill
                key={r.days}
                label={t('filter.lastDays', { days: r.days })}
                selected={on}
                onPress={() => onChange({ ...filter, from: on ? undefined : r.from, to: on ? undefined : today })}
              />
            );
          })}
        </>,
      )}
      <DateRange
        value={{ from: filter.from ?? first, to: filter.to ?? today }}
        first={first}
        last={today}
        locale={locale}
        onChange={(range) => onChange({ ...filter, ...range })}
      />
      {group(
        t('filter.timeOfDay'),
        PARTS.map((part) => <ChoicePill key={part} label={t(`filter.${part}`)} selected={filter.part === part} onPress={() => toggle('part', part)} />),
      )}
      {checkIns.some((c) => c.starred)
        ? group(t('filter.marked'), <ChoicePill label={t('filter.starred')} selected={!!filter.starred} onPress={() => toggle('starred', filter.starred ? undefined : true)} />)
        : null}
      {feelings.length > 0
        ? group(
            t('filter.feelings'),
            feelings.map((id) => (
              <ChoicePill key={id} label={nameOf(id, lang)} dot={feelingColor(id) ?? undefined} selected={filter.feeling === id || filter.alsoFeeling === id} onPress={() => toggleFeeling(id)} />
            )),
          )
        : null}
      {sensations.length > 0
        ? group(
            t('filter.body'),
            sensations.map((id) => <ChoicePill key={id} label={nameOf(id, lang)} selected={filter.sensation === id} onPress={() => toggle('sensation', id)} />),
            <BodyIcon color={p.ink} />,
          )
        : null}
      {people.length > 0
        ? group(
            t('filter.people'),
            people.map((m) => <ChoicePill key={m.key} label={m.name} selected={filter.who === m.key} onPress={() => toggle('who', m.key)} />),
            <PersonIcon color={p.ink} />,
          )
        : null}
      {places.length > 0
        ? group(
            t('filter.places'),
            places.map((m) => <ChoicePill key={m.key} label={m.name} selected={filter.where === m.key} onPress={() => toggle('where', m.key)} />),
            <PlaceIcon color={p.ink} />,
          )
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl },
  group: { gap: space.md },
  heading: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { flexShrink: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap },
});
