import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dayKey, keyToDate, shiftDays } from '../../domain/dates';
import { PARTS, minutesOf, partOf, toDate, type When } from '../../domain/when';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst, useLang } from '../../i18n/useLang';
import { HIT, figures, space, type, usePalette } from '../../theme';
import { ChevronRight } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { Sheet } from '../../ui/Sheet';
import { Swap } from '../../ui/Swap';
import { Tap } from '../../ui/Tap';
import { WhenField } from '../../ui/entry/WhenField';

type Props = { value: When | null; onChange: (when: When | null) => void };

/** When it was, the way a person says it: "Thursday evening". It opens the exact day and time. */
export function WhenButton({ value, onChange }: Props) {
  const p = usePalette();
  const { t, locale } = useLang();
  const [open, setOpen] = useState(false);
  const now = new Date();
  const today = dayKey(now);
  const day = value?.day ?? today;
  const near = day > shiftDays(today, -7);
  const name = upperFirst(dayFormat(locale, near ? { weekday: 'long' } : { weekday: 'short', month: 'short', day: 'numeric' }).format(keyToDate(day)), locale);
  // A time someone set to the minute is shown to the minute.
  const exact = value && !value.allDay && !(Object.values(PARTS) as number[]).includes(value.minutes);
  const text = exact
    ? `${name}, ${new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(toDate(value))}`
    : t(`when.${value?.allDay ? 'allDay' : partOf(value?.minutes ?? minutesOf(now))}`, { day: name });
  return (
    <>
      <Tap
        accessibilityRole="button"
        accessibilityLabel={t('when.change', { when: text })}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.title, pressed && styles.pressed]}
      >
        <Swap id={text} style={styles.words}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[type.headline, figures, { color: p.ink }]}>
            {text}
          </Text>
        </Swap>
        <ChevronRight size={12} color={p.inkSoft} />
      </Tap>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('when.title')} closeLabel={t('common.done')}>
        <View style={styles.sheet}>
          <WhenField value={value} onChange={onChange} />
          {value ? (
            <PillButton
              variant="outline"
              label={t('when.useNow')}
              onPress={() => {
                onChange(null);
                setOpen(false);
              }}
              style={styles.now}
            />
          ) : null}
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  title: { flexShrink: 1, flexDirection: 'row', minHeight: HIT, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  words: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
  sheet: { gap: space.xl, paddingBottom: space.lg },
  now: { alignSelf: 'flex-start' },
});
