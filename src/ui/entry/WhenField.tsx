import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst, useLang } from '../../i18n/useLang';
import { bubble, figures, radius, space, type, ui, usePalette } from '../../theme';
import { ChoicePill } from '../ChoicePill';
import { TimeMark, momentOf } from '../TimeMark';
import { dayKey, keyToDate, shiftDays } from '../../domain/dates';
import { ScrollColumn } from '../ScrollColumn';
import { clampWhen, startWhen, toDate, type When } from '../../domain/when';
import { Tap } from '../Tap';
import { Unfold } from '../Unfold';
import { TimeColumns, clockOf, columns } from './TimeColumns';

type Props = {
  /** Null means now. */
  value: When | null;
  onChange: (next: When) => void;
  disabled?: boolean;
};

/** Days offered either side of the chosen one. The list moves along when an end comes near. */
const REACH = 45;
const NEAR = 8;

/** When it happened, as two small bubbles: the day and the time. Tapping one opens it to scroll. */
export function WhenField({ value, onChange, disabled }: Props) {
  const p = usePalette();
  const { t, locale } = useLang();
  const [open, setOpen] = useState<'day' | 'time' | null>(null);
  const clock = useMemo(() => clockOf(locale), [locale]);

  const now = new Date();
  const when = value ?? startWhen(null, now);
  const today = dayKey(now);
  // A column that is still turning when it closes speaks up late, so it adds to what is chosen by then.
  const latest = useRef({ when, onChange });
  useLayoutEffect(() => {
    latest.current = { when, onChange };
  });
  const set = (change: (was: When) => When) => {
    const next = clampWhen(change(latest.current.when), new Date());
    latest.current.when = next;
    latest.current.onChange(next);
  };

  const dayText = (key: string) => {
    const d = keyToDate(key);
    const thisYear = d.getFullYear() === now.getFullYear();
    return upperFirst(
      dayFormat(locale, {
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

  const setTime = (change: (h: number, m: number) => number) =>
    set((was) => (was.allDay ? was : { day: was.day, minutes: change(Math.floor(was.minutes / 60), was.minutes % 60) }));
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
      <View style={styles.line}>
        {opener('day', t('context.day'), dayText(when.day))}
        {opener('time', t('context.time'), timeText, <TimeMark moment={momentOf(when.minutes, when.allDay)} />)}
      </View>
      <Unfold open={open === 'day'} gap={space.sm}>
        <View style={[columns.box, { backgroundColor: p.surface }]}>
          <View pointerEvents="none" style={[columns.band, { backgroundColor: p.bg }]} />
          <ScrollColumn
            label={t('context.day')}
            items={dayNames}
            index={Math.max(0, days.indexOf(when.day))}
            onChange={(i) => set((was) => ({ ...was, day: days[i] }))}
            disabled={disabled}
          />
        </View>
      </Unfold>
      <Unfold open={open === 'time'} gap={space.sm}>
        <>
          <Unfold open={!when.allDay}>
            <TimeColumns clock={clock} minutes={when.minutes} onChange={setTime} disabled={disabled} />
          </Unfold>
          <View style={[styles.line, !when.allDay && { marginTop: space.sm }]}>
            <ChoicePill
              label={t('context.allDay')}
              selected={!!when.allDay}
              disabled={disabled}
              // A second tap brings the time back.
              onPress={() =>
                set((was) => (when.allDay ? { day: was.day, minutes: was.minutes } : { ...was, allDay: true }))
              }
            />
          </View>
        </>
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
});
