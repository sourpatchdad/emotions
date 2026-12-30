import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { HIT, space, type, usePalette } from '../theme';
import { DEMO, lookForNewer, useNewer, type DemoBuild } from './demoBuild';
import { PillButton } from './PillButton';
import { Sheet } from './Sheet';
import { Tap } from './Tap';

/**
 * Says that this page is the demo, and that its check-ins are not the installed app's. It opens only when someone
 * taps it. Only a demo build has it.
 */
export function DemoMark() {
  return DEMO ? <Mark build={DEMO} /> : null;
}

function Mark({ build }: { build: DemoBuild }) {
  const p = usePalette();
  const { t } = useTranslation();
  const newer = useNewer();
  const [open, setOpen] = useState(false);
  const show = () => {
    setOpen(true);
    void lookForNewer();
  };
  return (
    <>
      <Tap accessibilityRole="button" accessibilityLabel={newer ? t('demo.newer') : t('demo.about')} onPress={show} style={({ pressed }) => [styles.mark, pressed && styles.pressed]}>
        <Text style={[type.footnote, { color: newer ? p.ink : p.inkSoft }]}>{newer ? t('demo.markNewer') : t('demo.mark')}</Text>
      </Tap>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('demo.about')}>
        <About build={build} newer={newer} />
      </Sheet>
    </>
  );
}

function About({ build, newer }: { build: DemoBuild; newer: boolean }) {
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const [copied, setCopied] = useState(false);
  const made = new Date(build.made).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Feelings Wheel demo ${build.version}, ${build.commit.slice(0, 7)}, ${build.made}`);
      setCopied(true);
    } catch {
      // The browser said no. The line itself can be selected.
    }
  };
  return (
    <View style={styles.words}>
      {newer ? <Text accessibilityLiveRegion="polite" style={[type.body, { color: p.ink }]}>{t('demo.newer')}</Text> : null}
      <Text style={[type.body, { color: p.ink }]}>{t('demo.what')}</Text>
      <Text style={[type.body, { color: p.ink }]}>{t('demo.where')}</Text>
      <Text style={[type.body, { color: p.ink }]}>{t('demo.try')}</Text>
      {/* From the home screen there is no browser around the page, so nothing else would refresh it. */}
      <PillButton label={t('demo.refresh')} onPress={() => window.location.reload()} />
      <Text style={[type.footnote, { color: p.inkSoft }]}>{t('demo.keeps')}</Text>
      <View>
        <Text selectable style={[type.footnote, { color: p.inkSoft }]}>{t('demo.build', { version: build.version, build: build.commit.slice(0, 7), made })}</Text>
        <Tap accessibilityRole="button" onPress={copy} style={({ pressed }) => [styles.copy, pressed && styles.pressed]}>
          <Text accessibilityLiveRegion="polite" style={[type.footnote, { color: p.ink }]}>{copied ? t('demo.copied') : t('demo.copy')}</Text>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { minWidth: HIT, minHeight: HIT, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  words: { gap: space.md, paddingBottom: space.lg },
  copy: { minHeight: HIT, justifyContent: 'center', alignSelf: 'flex-start' },
});
