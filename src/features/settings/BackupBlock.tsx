import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BackupFormatError, parseBackup, serializeBackup } from '../backup/backupFile';
import { pickTextFile, saveTextFile } from '../backup/files';
import { useCheckIns } from '../../storage';
import { headingFace, space, type, ui, usePalette } from '../../theme';
import { dayKey } from '../journal/dates';
import { PillButton } from '../../ui/PillButton';

type Status = { text: string; failed?: boolean };

/**
 * Save every check-in to a file the person keeps, and add them back from one. Restoring only
 * adds what is missing: it never changes or removes a check-in that is already here.
 */
export function BackupBlock() {
  const p = usePalette();
  const { t } = useTranslation();
  const { ready, error, checkIns, reload, restore } = useCheckIns();
  const [status, setStatus] = useState<Status | null>(null);

  const save = async () => {
    setStatus(null);
    const now = new Date();
    try {
      const result = await saveTextFile(
        `${t('settings.copyFileName')}-${dayKey(now)}.json`,
        // Straight from storage: another open tab may have saved since this one loaded.
        serializeBackup(await reload(), now),
      );
      if (result === 'shared') setStatus({ text: t('settings.copySaved') });
      if (result === 'downloaded') setStatus({ text: t('settings.copyDownloaded') });
    } catch {
      setStatus({ text: t('settings.copyFailed'), failed: true });
    }
  };

  const open = async () => {
    setStatus(null);
    try {
      const text = await pickTextFile();
      if (text === null) return;
      const added = await restore(parseBackup(text));
      setStatus({ text: added > 0 ? t('settings.restored', { count: added }) : t('settings.restoredNone') });
    } catch (cause) {
      const key = cause instanceof BackupFormatError ? 'settings.restoreUnreadable' : 'settings.restoreFailed';
      setStatus({ text: t(key), failed: true });
    }
  };

  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[type.callout, headingFace, { color: p.ink }]}>
        {t('settings.copies')}
      </Text>
      <Text style={[type.footnote, styles.hint, { color: p.inkSoft }]}>{t('settings.copiesHint')}</Text>
      <View style={styles.buttons}>
        <PillButton
          variant="outline"
          label={t('settings.saveCopy')}
          onPress={() => void save()}
          disabled={!ready || !!error || checkIns.length === 0}
        />
        <PillButton variant="outline" label={t('settings.restoreCopy')} onPress={() => void open()} />
      </View>
      <Text style={[type.footnote, { color: p.inkSoft }]}>{t('settings.copyPrivacy')}</Text>
      <Text
        accessibilityLiveRegion="polite"
        style={[type.footnote, ui.medium, { color: status?.failed ? p.danger : p.ink }]}
      >
        {status?.text ?? ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  hint: { marginTop: -space.xs },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs },
});
