import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { CheckIn } from '../../db/types';
import { labelFor } from '../../data/lookup';
import { space, type, type Palette } from '../../theme';
import { coreColor } from './coreColor';
import type { Lang } from './dates';

const SWATCH = 10;

export type CheckInRowProps = {
  checkIn: CheckIn;
  palette: Palette;
  lang: Lang;
  timeFmt: Intl.DateTimeFormat;
  onRequestDelete: (checkIn: CheckIn) => void;
};

function CheckInRow({ checkIn, palette: p, lang, timeFmt, onRequestDelete }: CheckInRowProps) {
  const { t } = useTranslation();
  const time = timeFmt.format(new Date(checkIn.createdAt));

  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'delete') onRequestDelete(checkIn);
  };

  return (
    <Pressable
      onLongPress={() => onRequestDelete(checkIn)}
      delayLongPress={450}
      accessible
      accessibilityActions={[{ name: 'delete', label: t('history.delete') }]}
      onAccessibilityAction={onAction}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      <Text style={[type.footnote, styles.tabular, { color: p.inkSoft }]}>{time}</Text>

      {checkIn.entries.map((e, i) => {
        const swatch = coreColor(e.coreId, p.scheme);
        return (
          <View key={`${e.symptomId}-${i}`} style={styles.entry}>
            <View style={styles.nuanceLine}>
              <View
                style={[styles.swatch, { backgroundColor: swatch ?? p.inkFaint }]}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
              <Text style={[type.headline, styles.shrink, { color: p.ink }]}>{labelFor(e.nuanceId, lang)}</Text>
            </View>
            <Text style={[type.callout, styles.indent, { color: p.inkSoft }]}>
              {labelFor(e.coreId, lang)} · {labelFor(e.symptomId, lang)}
            </Text>
          </View>
        );
      })}

      {(checkIn.who || checkIn.where || checkIn.what) && (
        <View style={styles.context}>
          {checkIn.who ? (
            <Text style={[type.callout, { color: p.inkSoft }]}>{t('history.with', { who: checkIn.who })}</Text>
          ) : null}
          {checkIn.where ? (
            <Text style={[type.callout, { color: p.inkSoft }]}>{t('history.at', { where: checkIn.where })}</Text>
          ) : null}
          {checkIn.what ? <Text style={[type.callout, { color: p.ink }]}>{checkIn.what}</Text> : null}
        </View>
      )}
    </Pressable>
  );
}

export default memo(CheckInRow);

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    gap: space.sm,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  entry: { gap: 2 },
  nuanceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
  },
  shrink: { flexShrink: 1 },
  indent: { marginLeft: SWATCH + space.sm },
  context: { gap: 2, marginTop: space.xs },
});
