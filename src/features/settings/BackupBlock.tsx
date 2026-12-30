import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dayKey } from '../../domain/dates';
import { useLang } from '../../i18n/useLang';
import { useCheckIns } from '../../storage';
import { inBrowser, storageProblemKey } from '../../storage/where';
import { figures, space, type, ui, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import { BackupFormatError, parseBackup, serializeBackup } from '../backup/backupFile';
import { pickTextFile, saveTextFile } from '../backup/files';
import { Section, Words } from './Section';

type Status = { text: string; failed?: boolean };

const SAVED = { shared: 'settings.copyShared', downloaded: 'settings.copyDownloaded', saved: 'settings.copySaved' } as const;

/** True once the browser says it will not clear this site's storage on its own. */
function useKept(): boolean {
  const [kept, setKept] = useState(false);
  useEffect(() => {
    if (!inBrowser) return;
    let current = true;
    globalThis.navigator?.storage?.persisted?.().then(
      (yes) => current && setKept(yes),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, []);
  return kept;
}

/**
 * Where check-ins are kept, and a file of them the person can keep too. Restoring only adds what
 * is missing: it never changes or removes a check-in that is already here.
 */
export function BackupBlock() {
  const p = usePalette();
  const { t, locale } = useLang();
  const { ready, error, checkIns, reload, restore } = useCheckIns();
  const kept = useKept();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const count = checkIns.length;

  async function save() {
    setBusy(true);
    setStatus({ text: t('settings.copyPreparing') });
    const now = new Date();
    try {
      const result = await saveTextFile(
        `${t('settings.copyFileName')}-${dayKey(now)}.json`,
        // Straight from storage: another open tab may have saved since this one loaded.
        serializeBackup(await reload(), now),
      );
      setStatus(result === 'cancelled' ? null : { text: t(SAVED[result]) });
    } catch {
      setStatus({ text: t('settings.copyFailed'), failed: true });
    } finally {
      setBusy(false);
    }
  }

  async function open() {
    setStatus(null);
    try {
      const text = await pickTextFile();
      if (text === null) return;
      setBusy(true);
      setStatus({ text: t('settings.restoring') });
      const added = await restore(parseBackup(text));
      setStatus({
        text: added > 0 ? t('settings.restored', { count: added, formatted: added.toLocaleString(locale) }) : t('settings.restoredNone'),
      });
    } catch (cause) {
      setStatus({ text: t(problemKey(cause)), failed: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title={t('settings.checkIns')}>
      {error ? (
        <Text style={[type.callout, { color: p.danger }]}>{t(storageProblemKey(error))}</Text>
      ) : ready ? (
        <Text style={[type.callout, ui.medium, figures, { color: p.ink }]}>
          {count === 0 ? t('settings.countNone') : t('settings.count', { count, formatted: count.toLocaleString(locale) })}
        </Text>
      ) : null}
      <Words>{t(inBrowser ? 'settings.keptInBrowser' : 'settings.keptOnDevice')}</Words>
      {kept ? <Words>{t('settings.keptPersistent')}</Words> : null}
      <Words>{t('settings.copyHint')}</Words>
      <View style={styles.buttons}>
        <PillButton variant="outline" label={t('settings.saveCopy')} onPress={() => void save()} disabled={busy || !ready || !!error || count === 0} />
        <PillButton variant="outline" label={t('settings.restoreCopy')} onPress={() => void open()} disabled={busy} />
      </View>
      {/* Always here, so a screen reader hears it change. */}
      <Text accessibilityLiveRegion="polite" style={[type.callout, ui.medium, !status && styles.quiet, { color: status?.failed ? p.danger : p.ink }]}>
        {status?.text ?? ''}
      </Text>
    </Section>
  );
}

function problemKey(cause: unknown): string {
  if (!(cause instanceof BackupFormatError)) return 'settings.restoreFailed';
  return cause.newer ? 'settings.restoreNewer' : 'settings.restoreUnreadable';
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, rowGap: space.md },
  // Takes no room while there is nothing to say.
  quiet: { height: 0, marginTop: -space.md },
});
