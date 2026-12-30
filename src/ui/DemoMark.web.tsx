import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { HIT, space, type, usePalette } from '../theme';
import { Sheet } from './Sheet';
import { Tap } from './Tap';

/**
 * Says that the page in a browser is the demo, and that its check-ins are not the installed app's.
 * It opens only when someone taps it. It reads and saves nothing.
 */
export function DemoMark() {
  const p = usePalette();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tap accessibilityRole="button" accessibilityLabel={t('demo.about')} onPress={() => setOpen(true)} style={({ pressed }) => [styles.mark, pressed && styles.pressed]}>
        <Text style={[type.footnote, { color: p.inkSoft }]}>{t('demo.mark')}</Text>
      </Tap>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('demo.about')}>
        <View style={styles.words}>
          <Text style={[type.body, { color: p.ink }]}>{t('demo.what')}</Text>
          <Text style={[type.body, { color: p.ink }]}>{t('demo.where')}</Text>
          <Text style={[type.body, { color: p.ink }]}>{t('demo.try')}</Text>
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  mark: { minWidth: HIT, minHeight: HIT, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  words: { gap: space.md, paddingBottom: space.lg },
});
