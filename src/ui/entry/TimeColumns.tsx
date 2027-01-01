import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, space, usePalette } from '../../theme';
import { ROW, ScrollColumn } from '../ScrollColumn';

/** How a locale writes a time, and its two halves of the day if it has them. */
export function clockOf(locale: string) {
  const fmt = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
  const half = (hour: number) =>
    fmt.formatToParts(new Date(2026, 0, 5, hour)).find((part) => part.type === 'dayPeriod')?.value;
  const [am, pm] = [half(9), half(21)];
  return { fmt, halves: am && pm ? [am, pm] : null };
}

const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const HOURS_12 = Array.from({ length: 12 }, (_, i) => String(i || 12));
const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

type Props = {
  clock: ReturnType<typeof clockOf>;
  /** Minutes after midnight. */
  minutes: number;
  /** Gets what to change and not the result: a column that is still turning speaks up late, and adds to what is chosen by then. */
  onChange: (change: (hour: number, minute: number) => number) => void;
  disabled?: boolean;
};

/** A time to scroll to: hours, minutes and, where the clock has them, the halves of the day. */
export function TimeColumns({ clock, minutes, onChange, disabled }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const hour = Math.floor(minutes / 60);
  return (
    <View style={[columns.box, { backgroundColor: p.surface }]}>
      <View pointerEvents="none" style={[columns.band, { backgroundColor: p.bg }]} />
      <ScrollColumn
        label={t('context.hour')}
        items={clock.halves ? HOURS_12 : HOURS_24}
        index={clock.halves ? hour % 12 : hour}
        onChange={(i) => onChange((h, m) => (clock.halves ? (h >= 12 ? 12 : 0) + i : i) * 60 + m)}
        disabled={disabled}
      />
      <ScrollColumn label={t('context.minute')} items={MINUTES} index={minutes % 60} onChange={(i) => onChange((h) => h * 60 + i)} disabled={disabled} />
      {clock.halves ? (
        <ScrollColumn
          label={t('context.half')}
          items={clock.halves}
          index={hour >= 12 ? 1 : 0}
          onChange={(i) => onChange((h, m) => ((h % 12) + i * 12) * 60 + m)}
          disabled={disabled}
        />
      ) : null}
    </View>
  );
}

/** The ground under columns that scroll, and the band over the row that is chosen. */
export const columns = StyleSheet.create({
  box: { flexDirection: 'row', borderRadius: radius.card, paddingHorizontal: space.xl, paddingVertical: space.xs },
  band: { position: 'absolute', left: space.md, right: space.md, top: space.xs + ROW, height: ROW, borderRadius: radius.cell },
});
