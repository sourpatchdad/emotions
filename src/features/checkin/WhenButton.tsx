import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dayKey, keyToDate } from '../../domain/dates';
import { toDate, type When } from '../../domain/when';
import { upperFirst, useLang } from '../../i18n/useLang';
import { bubble, figures, radius, space, type, ui, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import { Sheet } from '../../ui/Sheet';
import { Tap } from '../../ui/Tap';
import { WhenField } from '../../ui/entry/WhenField';

type Props = { value: When | null; onChange: (when: When | null) => void };

/** When it was, in a few words. It says "Now" until the person needs another time. */
export function WhenButton({ value, onChange }: Props) {
  const p = usePalette();
  const { t, locale } = useLang();
  const [open, setOpen] = useState(false);
  const text = value ? whenText(value, locale, t('context.allDay')) : t('when.now');
  return (
    <>
      <Tap
        accessibilityRole="button"
        accessibilityLabel={t('when.change', { when: text })}
        onPress={() => setOpen(true)}
        hitSlop={bubble.slop.small}
        style={({ pressed }) => [styles.pill, { borderColor: value ? p.ink : p.hair, opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={[type.footnote, ui.medium, figures, { color: p.ink }]}>{text}</Text>
      </Tap>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={t('when.title')}
        closeLabel={t('common.done')}
      >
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

/** "Mon, Dec 28, 9:00 AM", or only the time when it was today. */
export function whenText(when: When, locale: string, allDay: string): string {
  const time = when.allDay ? allDay : new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(toDate(when));
  if (when.day === dayKey(new Date())) return time;
  const day = new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric' }).format(keyToDate(when.day));
  return `${upperFirst(day, locale)}, ${time}`;
}

const styles = StyleSheet.create({
  pill: { ...bubble.small, justifyContent: 'center', borderRadius: radius.control, borderWidth: 1.5 },
  sheet: { gap: space.xl, paddingBottom: space.lg },
  now: { alignSelf: 'flex-start' },
});
