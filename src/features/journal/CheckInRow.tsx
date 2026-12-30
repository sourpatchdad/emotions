import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { CheckIn } from '../../storage/types';
import { labelFor } from '../../domain/vocabulary/lookup';
import { figures, space, type, type Palette } from '../../theme';
import { TimeMark, momentOf } from '../../ui/TimeMark';
import { minutesOf } from '../checkin/when';
import { ChevronRight, StarIcon } from '../../ui/Icons';
import { coreColor } from './coreColor';
import type { Lang } from './dates';

const SWATCH = 10;

export type CheckInRowProps = {
  checkIn: CheckIn;
  palette: Palette;
  lang: Lang;
  timeFmt: Intl.DateTimeFormat;
  onRequestDelete: (checkIn: CheckIn) => void;
  /** Opens the check-in to edit or delete it. */
  onOpen: (checkIn: CheckIn) => void;
};

function CheckInRow({ checkIn, palette: p, lang, timeFmt, onRequestDelete, onOpen }: CheckInRowProps) {
  const { t } = useTranslation();
  const time = checkIn.allDay ? t('context.allDay') : timeFmt.format(new Date(checkIn.createdAt));
  const who = checkIn.who ? t('history.with', { who: checkIn.who }) : null;
  const where = checkIn.where ? t('history.at', { where: checkIn.where }) : null;

  // One spoken line, commas only, so screen readers do not read the middle dot.
  const label = [
    time,
    ...checkIn.entries.map((e) =>
      [labelFor(e.nuanceId, lang), labelFor(e.coreId, lang), labelFor(e.symptomId, lang)].join(', '),
    ),
    who,
    where,
    checkIn.what,
    checkIn.starred ? t('detail.starred') : null,
  ]
    .filter(Boolean)
    .join(', ');

  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'activate') onOpen(checkIn);
    else if (e.nativeEvent.actionName === 'delete') onRequestDelete(checkIn);
  };

  return (
    <Pressable
      onPress={() => onOpen(checkIn)}
      onLongPress={() => onRequestDelete(checkIn)}
      delayLongPress={450}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t('history.openHint')}
      accessibilityActions={[
        { name: 'activate' },
        { name: 'delete', label: t('history.delete') },
      ]}
      onAccessibilityAction={onAction}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.time}>
        <TimeMark moment={momentOf(minutesOf(new Date(checkIn.createdAt)), checkIn.allDay)} size={18} />
        <Text style={[type.footnote, figures, { color: p.inkSoft }]}>{time}</Text>
        {checkIn.starred ? <StarIcon size={14} color={p.ink} filled /> : null}
      </View>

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
              <Text style={[type.headline, styles.name, { color: p.ink }]}>{labelFor(e.nuanceId, lang)}</Text>
              {i === 0 ? <ChevronRight size={16} color={p.inkFaint} /> : null}
            </View>
            <Text style={[type.callout, styles.indent, { color: p.inkSoft }]}>
              {labelFor(e.coreId, lang)} · {labelFor(e.symptomId, lang)}
            </Text>
          </View>
        );
      })}

      {(checkIn.who || checkIn.where || checkIn.what) && (
        <View style={styles.context}>
          {who ? <Text style={[type.callout, { color: p.inkSoft }]}>{who}</Text> : null}
          {where ? <Text style={[type.callout, { color: p.inkSoft }]}>{where}</Text> : null}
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
  time: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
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
  name: { flex: 1 },
  indent: { marginLeft: SWATCH + space.sm },
  // Context lines start where the feeling names start.
  context: { gap: 2, marginTop: space.xs, marginLeft: SWATCH + space.sm },
});
