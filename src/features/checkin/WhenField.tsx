import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { bubble, figures, radius, space, type, ui, usePalette } from '../../theme';
import type { Language } from '../../i18n';
import { localeTag } from '../../i18n/locale';
import { ChoicePill } from '../../ui/ChoicePill';
import { TimeMark, momentOf } from '../../ui/TimeMark';
import { dayKey, keyToDate, shiftDays } from '../journal/dates';
import { ROW, ScrollColumn } from '../../ui/ScrollColumn';
import { clampWhen, startWhen, toDate, type When } from './when';
import { Tap } from '../../ui/Tap';

type Props = {
  /** Null means now. */
  value: When | null;
  onChange: (next: When) => void;
  disabled?: boolean;
  /** Sets the bubbles in the middle, under a centered feeling. */
  centered?: boolean;
};

/** Days offered either side of the chosen one. The list moves along when an end comes near. */
const REACH = 45;
const NEAR = 8;

const upperFirst = (text: string, locale: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

function clockOf(locale: string) {
  const fmt = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
  const half = (hour: number) =>
    fmt.formatToParts(new Date(2026, 0, 5, hour)).find((part) => part.type === 'dayPeriod')?.value;
  const [am, pm] = [half(9), half(21)];
  return { fmt, halves: am && pm ? [am, pm] : null };
}

const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const HOURS_12 = Array.from({ length: 12 }, (_, i) => String(i || 12));
const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

/** When it happened, as two small bubbles: the day and the time. Tapping one opens it to scroll. */
export function WhenField({ value, onChange, disabled, centered }: Props) {
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const locale = localeTag((i18n.language?.startsWith('es') ? 'es' : 'en') as Language);
  const [open, setOpen] = useState<'day' | 'time' | null>(null);
  const clock = useMemo(() => clockOf(locale), [locale]);

  const now = new Date();
  const when = value ?? startWhen(null, now);
  const today = dayKey(now);
  const set = (next: When) => onChange(clampWhen(next, now));

  const dayText = (key: string) => {
    const d = keyToDate(key);
    const thisYear = d.getFullYear() === now.getFullYear();
    return upperFirst(
      new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        ...(thisYear ? {} : { year: 'numeric' as const }),
      }).format(d),
      locale,
    );
  };

  const [middle, setMiddle] = useState(when.day);
  const from = shiftDays(middle, -REACH);
  const until = shiftDays(middle, REACH) < today ? shiftDays(middle, REACH) : today;
  if (when.day < shiftDays(from, NEAR) || (until < today && when.day > shiftDays(until, -NEAR))) {
    if (middle !== when.day) setMiddle(when.day);
  }
  const days = useMemo(() => {
    const out: string[] = [];
    for (let key = from; key <= until; key = shiftDays(key, 1)) out.push(key);
    return out;
  }, [from, until]);
  const dayNames = useMemo(() => days.map(dayText), [days, locale]); // eslint-disable-line react-hooks/exhaustive-deps

  const hour = Math.floor(when.minutes / 60);
  const minute = when.minutes % 60;
  const setTime = (h: number, m: number) => set({ day: when.day, minutes: h * 60 + m });
  const timeText = when.allDay ? t('context.allDay') : clock.fmt.format(toDate(when));

  const opener = (which: 'day' | 'time', label: string, text: string, mark?: React.ReactNode) => (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${text}`}
      accessibilityState={{ expanded: open === which, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => setOpen(open === which ? null : which)}
      hitSlop={bubble.slop.small}
      style={({ pressed }) => [
        styles.bubble,
        {
          backgroundColor: p.surface,
          borderColor: open === which ? p.ink : p.hair,
          opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
        },
      ]}
    >
      {mark}
      <Text style={[type.callout, ui.medium, figures, { color: p.ink }]}>{text}</Text>
    </Tap>
  );

  return (
    <View style={styles.field}>
      <View style={[styles.line, centered && styles.centered]}>
        {opener('day', t('context.day'), dayText(when.day))}
        {opener('time', t('context.time'), timeText, <TimeMark moment={momentOf(when.minutes, when.allDay)} />)}
      </View>
      {open === 'day' ? (
        <View style={[styles.columns, { backgroundColor: p.surface }]}>
          <View pointerEvents="none" style={[styles.band, { backgroundColor: p.bg }]} />
          <ScrollColumn
            label={t('context.day')}
            items={dayNames}
            index={Math.max(0, days.indexOf(when.day))}
            onChange={(i) => set({ ...when, day: days[i] })}
            disabled={disabled}
          />
        </View>
      ) : null}
      {open === 'time' ? (
        <>
          {when.allDay ? null : (
            <View style={[styles.columns, { backgroundColor: p.surface }]}>
              <View pointerEvents="none" style={[styles.band, { backgroundColor: p.bg }]} />
              <ScrollColumn
                label={t('context.hour')}
                items={clock.halves ? HOURS_12 : HOURS_24}
                index={clock.halves ? hour % 12 : hour}
                onChange={(i) => setTime(clock.halves ? (hour >= 12 ? 12 : 0) + i : i, minute)}
                disabled={disabled}
              />
              <ScrollColumn
                label={t('context.minute')}
                items={MINUTES}
                index={minute}
                onChange={(i) => setTime(hour, i)}
                disabled={disabled}
              />
              {clock.halves ? (
                <ScrollColumn
                  label={t('context.half')}
                  items={clock.halves}
                  index={hour >= 12 ? 1 : 0}
                  onChange={(i) => setTime((hour % 12) + i * 12, minute)}
                  disabled={disabled}
                />
              ) : null}
            </View>
          )}
          <View style={[styles.line, centered && styles.centered]}>
            <ChoicePill
              label={t('context.allDay')}
              selected={!!when.allDay}
              disabled={disabled}
              // A second tap brings the time back.
              onPress={() =>
                set(when.allDay ? { day: when.day, minutes: when.minutes } : { ...when, allDay: true })
              }
            />
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.sm },
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap },
  centered: { justifyContent: 'center' },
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
