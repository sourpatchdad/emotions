import React from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { HIT, usePalette } from '../../theme';
import { QuestionIcon } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';

/** Opens the questions about the page it is on. */
export function HelpButton({ onPress }: { onPress: () => void }) {
  const p = usePalette();
  const { t } = useTranslation();
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('help.label')}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <QuestionIcon size={24} color={p.ink} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
});
