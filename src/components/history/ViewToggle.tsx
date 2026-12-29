import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { HIT, radius, space, type, ui, type Palette } from '../../theme';
import { Tap } from '../ui/Tap';

export type HistoryView = 'day' | 'month';

type Props = {
  palette: Palette;
  value: HistoryView;
  onChange: (view: HistoryView) => void;
};

/**
 * The chosen segment: Pressed Paper inside an ink outline. The outline carries
 * the state (well past 3:1 against the track in both schemes) without spending
 * the ink fill that belongs to the primary action and the direction toggle.
 */
export function segmentColors(p: Palette): { fill: string; edge: string } {
  return { fill: p.surface, edge: p.ink };
}

/**
 * Day / Month switch above the calendar: a week strip with one day, or the month in color.
 * Small enough to share the title's line, which leaves the page to the check-ins. Ink fill stays
 * reserved for the primary action, so the chosen side is an ink outline on Pressed Paper.
 */
function ViewToggle({ palette: p, value, onChange }: Props) {
  const { t } = useTranslation();
  const chosen = segmentColors(p);
  const options: { key: HistoryView; label: string }[] = [
    { key: 'day', label: t('history.viewDay') },
    { key: 'month', label: t('history.viewMonth') },
  ];
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('history.viewLabel')}
      style={[styles.track, { borderColor: p.hair }]}
    >
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Tap
            key={o.key}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            onPress={() => !on && onChange(o.key)}
            hitSlop={{ top: 9, bottom: 9 }}
            style={({ pressed }) => [
              styles.option,
              {
                backgroundColor: on ? chosen.fill : 'transparent',
                borderColor: on ? chosen.edge : 'transparent',
                opacity: pressed && !on ? 0.6 : 1,
              },
            ]}
          >
            <Text style={[type.footnote, on ? ui.strong : ui.medium, { color: on ? p.ink : p.inkSoft }]}>
              {o.label}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

export default memo(ViewToggle);

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: 2,
    gap: 2,
  },
  option: {
    minHeight: 32,
    minWidth: HIT,
    borderRadius: radius.control,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
});
