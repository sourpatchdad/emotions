import React, { memo, useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { CheckIn } from '../../domain/checkIn';
import { keyToDate, shiftDays } from '../../domain/dates';
import { dayFormat } from '../../i18n/dayFormat';
import { useLang } from '../../i18n/useLang';
import { figures, space, type, ui, usePalette } from '../../theme';
import { Tap } from '../../ui/Tap';
import { DayRing } from '../../ui/art/DayRing';
import type { Band } from '../../ui/art/bands';
import { feltByDay } from '../wheel/felt';

type Props = {
  checkIns: readonly CheckIn[];
  today: string;
  /** The day of the check-in being made. */
  selected: string;
  onSelect: (day: string) => void;
  small: boolean;
  /** The day a check-in was just saved to. */
  fresh: string | null;
};

const NONE: readonly Band[] = [];

/** The last seven days, each a ring in the colors of what was named. None is ahead, so none looks unfilled. */
export const WeekRow = memo(function WeekRow({ checkIns, today, selected, onSelect, small, fresh }: Props) {
  const p = usePalette();
  const { t, locale } = useLang();
  const { width: window } = useWindowDimensions();
  const felt = useMemo(() => feltByDay(checkIns), [checkIns]);
  const fmt = useMemo(
    () => ({ long: dayFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }), letter: dayFormat(locale, { weekday: 'narrow' }) }),
    [locale],
  );
  const size = small ? 34 : 38;
  return (
    <View accessibilityLabel={t('checkIn.week')} style={[styles.row, window < 350 && styles.wide]}>
      {Array.from({ length: 7 }, (_, i) => {
        const day = shiftDays(today, i - 6);
        const date = keyToDate(day);
        const on = day === selected;
        const here = felt.get(day);
        return (
          <Tap
            key={day}
            accessibilityRole="button"
            accessibilityLabel={`${fmt.long.format(date)}, ${here ? t('journal.count', { count: here.count }) : t('journal.dayEmpty')}`}
            accessibilityHint={t('checkIn.openDay')}
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(day)}
            style={({ pressed }) => [styles.day, pressed && styles.pressed]}
          >
            <Text maxFontSizeMultiplier={1.2} style={[type.caption, on && ui.strong, { color: on ? p.ink : p.inkSoft }]}>
              {fmt.letter.format(date)}
            </Text>
            <View style={[styles.ring, { width: size, height: size }]}>
              <DayRing bands={here?.bands ?? NONE} recorded={!!here} selected={on} size={size} fresh={day === fresh} />
              <Text maxFontSizeMultiplier={1.1} style={[small ? type.caption : type.footnote, on ? ui.strong : ui.medium, figures, { color: p.ink }]}>
                {date.getDate()}
              </Text>
            </View>
          </Tap>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: space.md, width: '100%', maxWidth: 560, alignSelf: 'center' },
  /** The smallest phones, where each day still needs 44 points. */
  wide: { paddingHorizontal: space.xs },
  day: { flex: 1, alignItems: 'center' },
  ring: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
