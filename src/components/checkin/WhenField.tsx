import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { HIT, figures, radius, space, type, ui, usePalette } from '../../theme';
import type { Language } from '../../i18n';
import { localeTag } from '../../i18n/locale';
import { ChevronLeft, ChevronRight } from '../ui/Icons';
import { ChoicePill } from '../ui/ChoicePill';
import { PARTS, latestMinutes, moveDay, moveTime, startWhen, toDate, type Part, type When } from './when';

type Props = {
  /** Null means now. */
  value: When | null;
  onChange: (next: When | null) => void;
  disabled?: boolean;
};

function Stepper({
  text,
  previous,
  next,
  onPrevious,
  onNext,
  disabled,
}: {
  text: string;
  previous: string;
  next: string;
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  disabled?: boolean;
}) {
  const p = usePalette();
  const arrow = (label: string, onPress: (() => void) | null, icon: React.ReactNode) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || !onPress }}
      disabled={disabled || !onPress}
      onPress={onPress ?? undefined}
      style={({ pressed }) => [styles.arrow, { opacity: disabled || !onPress ? 0.3 : pressed ? 0.5 : 1 }]}
    >
      {icon}
    </Pressable>
  );
  return (
    <View style={[styles.stepper, { backgroundColor: p.surface, borderColor: p.hair }]}>
      {arrow(previous, onPrevious, <ChevronLeft size={16} color={p.ink} />)}
      <Text accessibilityLiveRegion="polite" style={[type.body, figures, styles.value, { color: p.ink }]}>
        {text}
      </Text>
      {arrow(next, onNext, <ChevronRight size={16} color={p.ink} />)}
    </View>
  );
}

/**
 * When it happened. Now is one quiet line, since most check-ins are made in the moment.
 * Change opens a day, a time in half hours, and three shortcuts for a rough part of the day.
 */
export function WhenField({ value, onChange, disabled }: Props) {
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const locale = localeTag((i18n.language?.startsWith('es') ? 'es' : 'en') as Language);
  const now = new Date();

  const action = (label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, { opacity: disabled ? 0.4 : pressed ? 0.5 : 1 }]}
    >
      <Text style={[type.callout, ui.strong, { color: p.ink }]}>{label}</Text>
    </Pressable>
  );

  const label = <Text style={[type.footnote, ui.strong, { color: p.inkSoft }]}>{t('context.when')}</Text>;

  if (!value) {
    return (
      <View style={styles.line}>
        <View style={styles.flex}>
          {label}
          <Text style={[type.body, { color: p.ink }]}>{t('context.now')}</Text>
        </View>
        {action(t('context.changeWhen'), () => onChange(startWhen(null, now)))}
      </View>
    );
  }

  const date = toDate(value);
  const raw = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' as const }),
  }).format(date);
  const latest = latestMinutes(value.day, now);
  const earlier = moveTime(value, -1, now);
  const later = moveTime(value, 1, now);
  const isToday = moveDay(value, 1, now).day === value.day;

  return (
    <View style={styles.open}>
      <View style={styles.line}>
        <View style={styles.flex}>{label}</View>
        {action(t('context.useNow'), () => onChange(null))}
      </View>
      <Stepper
        text={raw.charAt(0).toLocaleUpperCase(locale) + raw.slice(1)}
        previous={t('context.previousDay')}
        next={t('context.nextDay')}
        onPrevious={() => onChange(moveDay(value, -1, now))}
        onNext={isToday ? null : () => onChange(moveDay(value, 1, now))}
        disabled={disabled}
      />
      <Stepper
        text={new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date)}
        previous={t('context.earlier')}
        next={t('context.later')}
        onPrevious={earlier.minutes >= value.minutes ? null : () => onChange(earlier)}
        onNext={later.minutes <= value.minutes ? null : () => onChange(later)}
        disabled={disabled}
      />
      <View style={styles.parts}>
        {(Object.keys(PARTS) as Part[]).map((part) =>
          // A part of today that has not come yet is left out, not shown as off.
          PARTS[part] <= latest ? (
            <ChoicePill
              key={part}
              label={t(`settings.${part}`)}
              selected={value.minutes === PARTS[part]}
              disabled={disabled}
              onPress={() => onChange({ ...value, minutes: PARTS[part] })}
            />
          ) : null,
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: HIT },
  action: { minHeight: HIT, justifyContent: 'center', paddingLeft: space.lg },
  open: { gap: space.sm },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: HIT,
    borderRadius: radius.cell,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  arrow: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, textAlign: 'center' },
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
