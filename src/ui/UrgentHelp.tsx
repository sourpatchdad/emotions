import React, { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { balanced, space, type, usePalette } from '../theme';
import { PillButton } from './PillButton';

/**
 * Who to turn to when someone may not be safe. The app does not know where the person is and does not ask, so the
 * line names the countries it is for. The buttons only open the phone's own dialer or messages: the person still
 * makes the call. See docs/safety-message.md.
 */
export function UrgentHelp({ center }: { center?: boolean }) {
  const p = usePalette();
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  // A computer may have nothing that calls. The number is in the words either way.
  const open = (address: string) => void Linking.openURL(address).catch(() => setFailed(true));
  const words = [center ? [type.callout, balanced, styles.words] : type.body, { color: p.ink }];
  return (
    <View style={[styles.help, center && styles.center]}>
      <Text style={words}>{t('common.urgentHelp')}</Text>
      <Text style={words}>{t('common.crisisLine')}</Text>
      <View style={[styles.buttons, center && styles.middle]}>
        <PillButton variant="outline" label={t('common.crisisCall')} onPress={() => open('tel:988')} />
        <PillButton variant="outline" label={t('common.crisisText')} onPress={() => open('sms:988')} />
      </View>
      {failed ? (
        <Text accessibilityLiveRegion="polite" style={[type.footnote, center && balanced, { color: p.danger }]}>
          {t('common.crisisFailed')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  help: { gap: space.sm, alignItems: 'flex-start' },
  center: { alignItems: 'center' },
  words: { maxWidth: 340 },
  middle: { justifyContent: 'center' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs },
});
