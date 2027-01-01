import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { bubble, figures, radius, space, type, ui, usePalette } from '../theme';
import { ROW, ScrollColumn } from './ScrollColumn';
import { Tap } from './Tap';
import { keyToDate, shiftDays } from '../domain/dates';
import { Unfold } from './Unfold';
import { dayFormat } from '../i18n/dayFormat';

export type Range = { from: string; to: string };

type Props = {
  value: Range;
  /** The first and last day offered. */
  first: string;
  last: string;
  locale: string;
  onChange: (next: Range) => void;
};

/** Days offered on either side of the chosen one. */
const REACH = 60;

/** Two bubbles, From and To. Tapping one opens its days to scroll. */
export function DateRange({ value, first, last, locale, onChange }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const [open, setOpen] = useState<'from' | 'to' | null>(null);
  const [middle, setMiddle] = useState(value.from);
  const name = useMemo(() => {
    const fmt = dayFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' });
    return (key: string) => {
      const text = fmt.format(keyToDate(key));
      return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
    };
  }, [locale]);

  const chosen = open ? value[open] : value.from;
  // The list moves along when the chosen day comes near either end of it.
  const near = open && (chosen < shiftDays(middle, 8 - REACH) || chosen > shiftDays(middle, REACH - 8));
  if (near && chosen !== middle) setMiddle(chosen);
  const days = useMemo(() => {
    const out: string[] = [];
    const until = shiftDays(middle, REACH);
    let key = shiftDays(middle, -REACH);
    if (key < first) key = first;
    for (; key <= until && key <= last; key = shiftDays(key, 1)) out.push(key);
    return out;
  }, [middle, first, last]);
  const names = useMemo(() => days.map(name), [days, name]);

  const pick = (day: string) => {
    // The other end follows, so the range never runs backward.
    if (open === 'from') onChange({ from: day, to: value.to < day ? day : value.to });
    if (open === 'to') onChange({ from: value.from > day ? day : value.from, to: day });
  };

  return (
    <View style={styles.field}>
      <View style={styles.line}>
        {(['from', 'to'] as const).map((end) => (
          <Tap
            key={end}
            accessibilityRole="button"
            accessibilityState={{ expanded: open === end }}
            onPress={() => {
              setMiddle(value[end]);
              setOpen(open === end ? null : end);
            }}
            hitSlop={bubble.slop.small}
            style={({ pressed }) => [
              styles.bubble,
              { backgroundColor: p.surface, borderColor: open === end ? p.ink : p.hair, opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Text style={[type.footnote, { color: p.inkSoft }]}>{t(`common.${end}`)}</Text>
            <Text style={[type.footnote, ui.medium, figures, { color: p.ink }]}>{name(value[end])}</Text>
          </Tap>
        ))}
      </View>
      <Unfold open={!!open} gap={space.sm}>
        <View key={open} style={[styles.columns, { backgroundColor: p.surface }]}>
          <View pointerEvents="none" style={[styles.band, { backgroundColor: p.bg }]} />
          <ScrollColumn
            label={t(`common.${open}`)}
            items={names}
            index={Math.max(0, days.indexOf(chosen))}
            onChange={(i) => pick(days[i])}
          />
        </View>
      </Unfold>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.sm },
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap },
  bubble: {
    ...bubble.small,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
  columns: { flexDirection: 'row', borderRadius: radius.card, paddingHorizontal: space.xl, paddingVertical: space.xs },
  band: { position: 'absolute', left: space.md, right: space.md, top: space.xs + ROW, height: ROW, borderRadius: radius.cell },
});
