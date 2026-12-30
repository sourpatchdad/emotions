import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShell } from '../app/shell';
import { HIT, space, type, usePalette } from '../theme';
import { DemoMark } from './DemoMark';
import { GearIcon } from './Icons';
import { Tap } from './Tap';

type ButtonProps = { label: string; onPress: () => void; disabled?: boolean; children: React.ReactNode };

/** An icon with a full-size target. */
export function IconButton({ label, onPress, disabled, children }: ButtonProps) {
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed, disabled && styles.off]}
    >
      {children}
    </Tap>
  );
}

/** Settings, in the same corner of every page. */
export function SettingsButton() {
  const p = usePalette();
  const { t } = useTranslation();
  const { openSettings } = useShell();
  return (
    <IconButton label={t('settings.label')} onPress={openSettings}>
      <GearIcon color={p.ink} />
    </IconButton>
  );
}

/** A page's title, what it offers, and settings. In a browser it also says that this is the demo. */
export function ScreenHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  const p = usePalette();
  return (
    <View style={styles.row}>
      <Text accessibilityRole="header" numberOfLines={1} style={[type.display, styles.title, { color: p.ink }]}>
        {title}
      </Text>
      <DemoMark />
      {children}
      <SettingsButton />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: HIT, paddingLeft: space.lg, paddingRight: space.xs, paddingTop: space.xs },
  title: { flex: 1 },
  icon: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  off: { opacity: 0.4 },
});
