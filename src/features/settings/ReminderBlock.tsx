import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { useLang } from '../../i18n/useLang';
import {
  REMINDER_ORDER,
  REMINDER_TIMES,
  disableReminder,
  enableReminder,
  getReminder,
  getReminderPermission,
  type ReminderTime,
} from '../../settings/reminders';
import { space, type, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import { Choices, Section, Words, type Choice } from './Section';

type ReminderState = {
  time: ReminderTime | null;
  /** The person wanted a reminder, but the system will not deliver one from this app. */
  blocked: boolean;
};

function useReminder() {
  const [state, setState] = useState<ReminderState | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    try {
      const [time, permission] = await Promise.all([getReminder(), getReminderPermission()]);
      if (!mounted.current) return;
      setState((prev) => ({
        time: permission === 'denied' ? null : time,
        blocked: permission === 'denied' && (time !== null || !!prev?.blocked),
      }));
    } catch {
      if (mounted.current) setState((prev) => prev ?? { time: null, blocked: false });
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the system, then sets state
    void load();
    // Coming back from the system's settings can change the permission.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void load();
    });
    return () => {
      mounted.current = false;
      sub.remove();
    };
  }, [load]);

  async function choose(next: ReminderTime | null) {
    const previous = state;
    setFailed(false);
    setBusy(true);
    setState({ time: next, blocked: false });
    try {
      if (next === null) await disableReminder();
      else if ((await enableReminder(next)) === 'denied' && mounted.current) setState({ time: null, blocked: true });
    } catch {
      if (!mounted.current) return;
      setState(previous);
      setFailed(true);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return { state, busy, failed, choose };
}

/** One notification a day. The system is asked for permission only once a time is chosen. */
export function ReminderBlock() {
  const p = usePalette();
  const { t, locale } = useLang();
  const { state, busy, failed, choose } = useReminder();

  const options = useMemo(() => {
    const clock = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
    const times: Choice<ReminderTime | 'off'>[] = REMINDER_ORDER.map((key) => {
      const { hour, minute } = REMINDER_TIMES[key];
      const time = clock.format(new Date(2000, 0, 1, hour, minute));
      return { key, label: time, spoken: t('settings.timeOption', { period: t(`settings.${key}`), time }) };
    });
    return [{ key: 'off' as const, label: t('settings.off') }, ...times];
  }, [locale, t]);

  return (
    <Section title={t('settings.reminder')}>
      <Words>{t('settings.reminderHint')}</Words>
      <Choices
        label={t('settings.reminder')}
        options={options}
        value={state ? (state.time ?? 'off') : null}
        onChange={(key) => void choose(key === 'off' ? null : key)}
        disabled={!state || busy}
      />
      {state?.blocked ? (
        <View accessibilityLiveRegion="polite" style={styles.blocked}>
          <Words>{t('settings.notificationsOff')}</Words>
          <PillButton variant="outline" label={t('settings.openSettings')} onPress={() => void Linking.openSettings()} style={styles.button} />
        </View>
      ) : null}
      {failed ? (
        <Text accessibilityLiveRegion="polite" style={[type.callout, { color: p.danger }]}>
          {t('settings.reminderFailed')}
        </Text>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  blocked: { gap: space.md },
  button: { alignSelf: 'flex-start' },
});
