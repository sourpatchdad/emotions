import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { getLocales } from 'expo-localization';
import { weekStartFor } from '../../domain/dates';
import { upperFirst, useLang } from '../../i18n/useLang';
import { FIRST_TIME, disableReminder, enableReminder, getReminder, getReminderPermission, type Reminder } from '../../settings/reminders';
import { HIT, bubble, figures, radius, space, type, ui, usePalette } from '../../theme';
import { CheckIcon } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { Tap } from '../../ui/Tap';
import { TimeMark, momentOf } from '../../ui/TimeMark';
import { Unfold } from '../../ui/Unfold';
import { TimeColumns, clockOf } from '../../ui/entry/TimeColumns';
import { Choices, Section, Words } from './Section';

type ReminderState = {
  reminder: Reminder | null;
  /** The person wanted a reminder, but the system will not deliver one from this app. */
  blocked: boolean;
};

function useReminder() {
  const [state, setState] = useState<ReminderState | null>(null);
  const [failed, setFailed] = useState(false);
  const mounted = useRef(true);
  /** Counts the changes. While one is on its way, only the last of them says how it went. */
  const last = useRef(0);

  const load = useCallback(async () => {
    const before = last.current;
    try {
      const [reminder, permission] = await Promise.all([getReminder(), getReminderPermission()]);
      if (!mounted.current || before !== last.current) return;
      setState((prev) => ({
        reminder: permission === 'denied' ? null : reminder,
        blocked: permission === 'denied' && (reminder !== null || !!prev?.blocked),
      }));
    } catch {
      if (mounted.current) setState((prev) => prev ?? { reminder: null, blocked: false });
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

  async function choose(next: Reminder | null) {
    const mine = ++last.current;
    const isLast = () => mounted.current && mine === last.current;
    setFailed(false);
    setState({ reminder: next, blocked: false });
    try {
      if (next === null) await disableReminder();
      else if ((await enableReminder(next)) === 'denied' && isLast()) setState({ reminder: null, blocked: true });
    } catch {
      if (!isLast()) return;
      setFailed(true);
      // Some of the days may have been changed, so it shows what the phone has now.
      await load();
    }
  }

  return { state, failed, choose };
}

const WEEK = [0, 1, 2, 3, 4, 5, 6];

/** At most one notification a day, at one time or at a time for each day. The system is asked for permission only once it is turned on. */
export function ReminderBlock() {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const { state, failed, choose } = useReminder();
  const clock = useMemo(() => clockOf(locale), [locale]);
  /** The clock that is open to scroll: a day of the week, or the one for every day. */
  const [open, setOpen] = useState<number | 'daily' | null>(null);
  const days = useMemo(() => {
    const first = weekStartFor(lang, getLocales()[0]?.regionCode);
    const name = new Intl.DateTimeFormat(locale, { weekday: 'long' });
    // January 7, 2024 was a Sunday.
    return WEEK.map((i) => (i + first) % 7).map((day) => ({ day, name: upperFirst(name.format(new Date(2024, 0, 7 + day)), locale) }));
  }, [lang, locale]);

  const reminder = state?.reminder ?? null;
  // A column can come to rest after the next change, so it adds to what is chosen by then. Turned off, a time is kept until this page closes.
  const latest = useRef<Reminder | null>(reminder);
  const kept = useRef<(number | null)[]>([]);
  useEffect(() => {
    latest.current = reminder;
    if (reminder) for (const day of WEEK) kept.current[day] = ('daily' in reminder ? reminder.daily : reminder.days[day]) ?? kept.current[day] ?? null;
  }, [reminder]);
  const save = (next: Reminder | null) => {
    latest.current = next;
    void choose(next);
  };
  const timeFor = (day: number) => kept.current[day] ?? kept.current.find((at) => at != null) ?? FIRST_TIME;

  const mode = !state ? null : !reminder ? 'off' : 'daily' in reminder ? 'daily' : 'days';
  const setMode = (next: 'off' | 'daily' | 'days') => {
    setOpen(null);
    save(next === 'off' ? null : next === 'daily' ? { daily: timeFor(days[0].day) } : { days: WEEK.map(timeFor) });
  };
  const setDay = (day: number, change: (at: number | null) => number | null) => {
    const now = latest.current;
    if (now && 'days' in now) save({ days: now.days.map((at, i) => (i === day ? change(at) : at)) });
  };
  const moved = (at: number, change: (hour: number, minute: number) => number) => change(Math.floor(at / 60), at % 60);

  const say = (at: number) => clock.fmt.format(new Date(2000, 0, 1, Math.floor(at / 60), at % 60));
  /** A small bubble with the time. Tapping it opens the clock under it. */
  const bubbleFor = (which: number | 'daily', at: number, label: string) => (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open === which }}
      onPress={() => setOpen(open === which ? null : which)}
      hitSlop={bubble.slop.small}
      style={({ pressed }) => [styles.time, { backgroundColor: p.surface, borderColor: open === which ? p.ink : p.hair, opacity: pressed ? 0.6 : 1 }]}
    >
      <TimeMark moment={momentOf(at)} />
      <Text style={[type.callout, ui.medium, figures, { color: p.ink }]}>{say(at)}</Text>
    </Tap>
  );

  return (
    <Section title={t('settings.reminder')}>
      <Words>{t('settings.reminderHint')}</Words>
      <Choices
        label={t('settings.reminder')}
        options={[
          { key: 'off', label: t('settings.off') },
          { key: 'daily', label: t('settings.everyDay') },
          { key: 'days', label: t('settings.eachDay') },
        ]}
        value={mode}
        onChange={setMode}
        disabled={!state}
      />
      {reminder && 'daily' in reminder ? (
        <View style={styles.everyDay}>
          <View style={styles.daily}>{bubbleFor('daily', reminder.daily, t('settings.reminderTime', { time: say(reminder.daily) }))}</View>
          <Unfold open={open === 'daily'} gap={space.sm}>
            <TimeColumns
              clock={clock}
              minutes={reminder.daily}
              onChange={(change) => {
                const now = latest.current;
                if (now && 'daily' in now) save({ daily: moved(now.daily, change) });
              }}
            />
          </Unfold>
        </View>
      ) : null}
      {reminder && 'days' in reminder ? (
        <View>
          {days.map(({ day, name }, i) => {
            const at = reminder.days[day];
            return (
              <View key={day} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.hair }}>
                <View style={styles.day}>
                  <Tap
                    accessibilityRole="checkbox"
                    accessibilityLabel={name}
                    accessibilityState={{ checked: at !== null }}
                    onPress={() => {
                      if (open === day) setOpen(null);
                      setDay(day, (was) => (was === null ? timeFor(day) : null));
                    }}
                    style={({ pressed }) => [styles.name, pressed && styles.pressed]}
                  >
                    <View style={[styles.check, { borderColor: at !== null ? p.ink : p.inkSoft }]}>{at !== null ? <CheckIcon size={16} color={p.ink} /> : null}</View>
                    <Text style={[type.body, styles.shrink, { color: at !== null ? p.ink : p.inkSoft }]}>{name}</Text>
                  </Tap>
                  {at !== null ? bubbleFor(day, at, t('settings.reminderDayTime', { day: name, time: say(at) })) : null}
                </View>
                <Unfold open={open === day && at !== null}>
                  <View style={styles.clock}>
                    <TimeColumns clock={clock} minutes={at ?? timeFor(day)} onChange={(change) => setDay(day, (was) => (was === null ? null : moved(was, change)))} />
                  </View>
                </Unfold>
              </View>
            );
          })}
        </View>
      ) : null}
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
  time: { ...bubble.small, flexDirection: 'row', alignItems: 'center', gap: space.xs, borderRadius: radius.control, borderWidth: 1.5 },
  everyDay: { gap: space.sm },
  daily: { alignItems: 'flex-start' },
  // Zoomed in, the time goes under its day.
  day: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  name: { flexGrow: 1, minHeight: HIT, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  clock: { paddingBottom: space.md },
  pressed: { opacity: 0.6 },
});
