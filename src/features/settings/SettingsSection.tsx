import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  AppState,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getLanguageChoice, setLanguageChoice, subscribeLanguageChoice, type LanguageChoice } from '../../i18n';
import {
  REMINDER_ORDER,
  REMINDER_TIMES,
  disableReminder,
  enableReminder,
  getReminder,
  getReminderPermission,
  refreshReminderLanguage,
  remindersSupported,
  type ReminderTime,
} from '../../settings/reminders';
import { backupSupported } from '../backup/files';
import { BackupBlock } from './BackupBlock';
import { PillButton } from '../../ui/PillButton';
import { CheckIcon } from '../../ui/Icons';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { localeTag } from '../../i18n/locale';
import { HIT, bubble, radius, headingFace, space, type, ui, usePalette } from '../../theme';
import { Tap } from '../../ui/Tap';

type Option<K extends string> = { key: K; label: string; a11yLabel?: string; lang?: string };

function ChoiceGroup<K extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: Option<K>[];
  value: K | null;
  onChange: (key: K) => void;
  disabled?: boolean;
}) {
  const p = usePalette();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.pills}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Tap
            key={o.key}
            accessibilityRole="radio"
            accessibilityLabel={o.a11yLabel ?? o.label}
            accessibilityLanguage={o.lang}
            accessibilityState={{ checked: on, disabled: !!disabled }}
            disabled={disabled}
            onPress={() => !on && onChange(o.key)}
            hitSlop={bubble.slop.small}
            // Ink fill belongs to the primary action and the direction toggle. A chosen
            // option is an ink outline with a check, so it reads without color alone.
            style={({ pressed }) => [
              styles.pill,
              on ? styles.pillOn : null,
              { borderColor: on ? p.ink : p.hair, opacity: pressed && !on ? 0.6 : 1 },
            ]}
          >
            {on ? <CheckIcon size={14} color={p.ink} /> : null}
            <Text style={[type.footnote, on ? ui.strong : ui.medium, { color: p.ink }]}>{o.label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

type ReminderState = {
  time: ReminderTime | null;
  /** Shown when the system will not deliver notifications from this app. */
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
      // A reminder that was on but lost its permission reads as blocked.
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
    void load();
    // Coming back from system settings can change the permission.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void load();
    });
    return () => {
      mounted.current = false;
      sub.remove();
    };
  }, [load]);

  const choose = useCallback(
    async (next: ReminderTime | null) => {
      const previous = state;
      setFailed(false);
      setBusy(true);
      setState({ time: next, blocked: false });
      try {
        if (next === null) {
          await disableReminder();
        } else if ((await enableReminder(next)) === 'denied') {
          if (mounted.current) setState({ time: null, blocked: true });
        }
      } catch {
        if (mounted.current) {
          setState(previous);
          setFailed(true);
        }
      } finally {
        if (mounted.current) setBusy(false);
      }
    },
    [state],
  );

  return { state, busy, failed, choose };
}

function ReminderBlock() {
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const { state, busy, failed, choose } = useReminder();
  const locale = localeTag((i18n.language ?? 'en').startsWith('es') ? 'es' : 'en');

  const options = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
    const times: Option<ReminderTime | 'off'>[] = REMINDER_ORDER.map((key) => {
      const { hour, minute } = REMINDER_TIMES[key];
      const time = fmt.format(new Date(2000, 0, 1, hour, minute));
      return { key, label: time, a11yLabel: t('settings.timeOption', { period: t(`settings.${key}`), time }) };
    });
    return [{ key: 'off' as const, label: t('settings.off') }, ...times];
  }, [locale, t]);

  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[type.callout, headingFace, { color: p.ink }]}>
        {t('settings.reminder')}
      </Text>
      <Text style={[type.footnote, styles.hint, { color: p.inkSoft }]}>{t('settings.reminderHint')}</Text>
      <ChoiceGroup
        label={t('settings.reminder')}
        options={options}
        value={state ? (state.time ?? 'off') : null}
        onChange={(key) => void choose(key === 'off' ? null : key)}
        disabled={!state || busy}
      />
      {state?.blocked ? (
        <View style={styles.notice}>
          <Text style={[type.footnote, styles.noticeText, { color: p.inkSoft }]}>{t('settings.notificationsOff')}</Text>
          <PillButton variant="text" label={t('settings.openSettings')} onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}
      {failed ? (
        <Text accessibilityLiveRegion="polite" style={[type.footnote, { color: p.danger }]}>
          {t('settings.reminderFailed')}
        </Text>
      ) : null}
    </View>
  );
}

function LanguageBlock() {
  const p = usePalette();
  const { t } = useTranslation();
  const choice = useSyncExternalStore(subscribeLanguageChoice, getLanguageChoice);
  const options: Option<LanguageChoice>[] = [
    { key: 'es', label: t('settings.spanish'), lang: 'es' },
    { key: 'en', label: t('settings.english'), lang: 'en' },
    { key: 'device', label: t('settings.phoneLanguage') },
  ];
  const onChange = async (next: LanguageChoice) => {
    await setLanguageChoice(next);
    // Keep a scheduled reminder in the language the person now reads.
    refreshReminderLanguage().catch(() => undefined);
  };
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[type.callout, headingFace, { color: p.ink }]}>
        {t('settings.language')}
      </Text>
      <ChoiceGroup label={t('settings.language')} options={options} value={choice} onChange={(k) => void onChange(k)} />
    </View>
  );
}

/**
 * Daily reminder, language and saved copies. The reminder renders only where local
 * notifications exist, and saved copies only where the app can write and open files.
 */
export function SettingsSection({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.section, style]}>
      {remindersSupported ? <ReminderBlock /> : null}
      <LanguageBlock />
      {backupSupported ? <BackupBlock /> : null}
    </View>
  );
}

/** Settings as a page sheet, opened from the gear on History. */
export function SettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.sheet, { backgroundColor: p.bg }]}>
        <View
          style={[styles.sheetHeader, { paddingTop: Platform.OS === 'ios' ? space.sm : insets.top + space.sm }]}
        >
          <Tap accessibilityRole="button" onPress={onClose} style={styles.headerButton} hitSlop={4}>
            <Text style={[type.body, ui.strong, { color: p.ink }]}>{t('settings.done')}</Text>
          </Tap>
        </View>
        <ScrollView contentContainerStyle={[styles.sheetContent, { paddingBottom: insets.bottom + space.xl }]}>
          <Text accessibilityRole="header" style={[type.title, styles.sheetTitle, { color: p.ink }]}>
            {t('settings.label')}
          </Text>
          {visible ? <SettingsSection /> : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.xl },
  sheet: { flex: 1 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: space.md },
  headerButton: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  sheetContent: { paddingHorizontal: space.xl, paddingTop: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  sheetTitle: { marginBottom: space.xl },
  group: { gap: space.sm },
  hint: { marginTop: -space.xs },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap, marginTop: space.xs },
  pill: {
    ...bubble.small,
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth * 2,
    flexDirection: 'row',
    gap: space.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A 2 pt ink outline; padding gives back the extra border so the pill keeps its size.
  pillOn: { borderWidth: 2, paddingHorizontal: bubble.small.paddingHorizontal - (2 - StyleSheet.hairlineWidth * 2) },
  notice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  noticeText: { flexShrink: 1 },
});
