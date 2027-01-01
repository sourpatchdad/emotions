import React, { useState, useSyncExternalStore } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import app from '../../../app.json';
import { getLanguageChoice, setLanguageChoice, subscribeLanguageChoice, type LanguageChoice } from '../../i18n';
import { APPEARANCE_CHOICES, setAppearance, useAppearance } from '../../settings/appearance';
import { LANGUAGE_CHOICES } from '../../settings/language';
import { refreshReminderLanguage, remindersSupported } from '../../settings/reminders';
import { inBrowser } from '../../storage/where';
import { HIT, balanced, space, type, usePalette } from '../../theme';
import { ChevronRight } from '../../ui/Icons';
import { Sheet } from '../../ui/Sheet';
import { Picture } from '../../ui/art/Picture';
import { Tap } from '../../ui/Tap';
import { UrgentHelp } from '../../ui/UrgentHelp';
import { HelpSheet } from '../help/HelpSheet';
import { BackupBlock } from './BackupBlock';
import { ReminderBlock } from './ReminderBlock';
import { Choices, Section, Words } from './Section';

/** What the device's own backups take along. See docs/backups.md. */
const BACKUPS = Platform.select({ android: 'settings.privacyBackupsAndroid', ios: 'settings.privacyBackupsApple', default: 'settings.privacyBackups' });

/** Everything that is not a check-in: how the app looks and speaks, what is kept where, and help. */
export function SettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('settings.label')}>
      <AppearanceBlock />
      <LanguageBlock />
      {remindersSupported ? <ReminderBlock /> : null}
      <BackupBlock />
      <Section title={t('settings.privacy')}>
        <View style={styles.picture}>
          <Picture name="private" width={168} />
        </View>
        <Words>{t('settings.privacyNone')}</Words>
        <Words>{t(inBrowser ? 'settings.privacyInBrowser' : 'settings.privacyOnDevice')}</Words>
        <Words>{t(BACKUPS)}</Words>
        <Words>{t('settings.privacyVoice')}</Words>
      </Section>
      <HelpRow />
      <Foot />
    </Sheet>
  );
}

/** The end of the page, in the middle like the last page of a book: what this is, what it is not, and who to turn to. */
function Foot() {
  const p = usePalette();
  const { t } = useTranslation();
  return (
    <View style={[styles.foot, { borderTopColor: p.hair }]}>
      <View style={styles.urgent}>
        <Text accessibilityRole="header" aria-level={2} style={[type.headline, balanced, { color: p.ink }]}>
          {t('settings.helpNow')}
        </Text>
        <UrgentHelp center />
      </View>
      <Text style={[type.footnote, balanced, styles.about, { color: p.inkSoft }]}>{t('settings.aboutWords')}</Text>
      <Text style={[type.footnote, balanced, { color: p.inkSoft }]}>{t('settings.version', { version: app.expo.version })}</Text>
    </View>
  );
}

function AppearanceBlock() {
  const { t } = useTranslation();
  const choice = useAppearance();
  const title = t('settings.appearance');
  return (
    <Section title={title} first>
      <Choices label={title} options={APPEARANCE_CHOICES.map((key) => ({ key, label: t(`settings.look.${key}`) }))} value={choice} onChange={setAppearance} />
    </Section>
  );
}

/** Each language in its own words, whichever one the app is in. */
const OWN_NAMES: Record<Exclude<LanguageChoice, 'device'>, string> = { en: 'English', es: 'Español' };

function LanguageBlock() {
  const { t } = useTranslation();
  const choice = useSyncExternalStore(subscribeLanguageChoice, getLanguageChoice, getLanguageChoice);
  const title = t('settings.language');
  const change = async (next: LanguageChoice) => {
    await setLanguageChoice(next);
    // A reminder that is already scheduled carries the old words.
    refreshReminderLanguage().catch(() => undefined);
  };
  return (
    <Section title={title}>
      <Choices
        label={title}
        options={LANGUAGE_CHOICES.map((key) => (key === 'device' ? { key, label: t('settings.deviceLanguage') } : { key, label: OWN_NAMES[key], lang: key }))}
        value={choice}
        onChange={(next) => void change(next)}
      />
    </Section>
  );
}

function HelpRow() {
  const p = usePalette();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.hair }}>
      <Tap accessibilityRole="button" accessibilityLabel={t('help.title')} onPress={() => setOpen(true)} style={({ pressed }) => [styles.help, pressed && styles.pressed]}>
        <Text style={[type.headline, styles.helpTitle, { color: p.ink }]}>{t('help.title')}</Text>
        <ChevronRight color={p.inkSoft} />
      </Tap>
      {/* Inside this page, because iOS opens a second page only from the one on top. */}
      <HelpSheet visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { alignItems: 'center', paddingVertical: space.sm },
  foot: { alignItems: 'center', gap: space.lg, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.xl, paddingBottom: space.lg },
  urgent: { alignItems: 'center', gap: space.md },
  about: { maxWidth: 340 },
  help: { minHeight: HIT, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.lg },
  helpTitle: { flex: 1 },
  pressed: { opacity: 0.6 },
});
