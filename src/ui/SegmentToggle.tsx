import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HIT, radius, space, type, ui, type Palette } from '../theme';
import { Tap } from './Tap';

/**
 * The chosen segment: Pressed Paper inside an ink outline. The outline carries
 * the state (well past 3:1 against the track in both schemes) without spending
 * the ink fill that belongs to the primary action and the direction toggle.
 */
export function segmentColors(p: Palette): { fill: string; edge: string } {
  return { fill: p.surface, edge: p.ink };
}

type Props<K extends string> = {
  palette: Palette;
  /** What is being switched, for a screen reader. */
  label: string;
  options: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
};

/** A small switch between two views of a page. It shares the title's line. */
export function SegmentToggle<K extends string>({ palette: p, label, options, value, onChange }: Props<K>) {
  const chosen = segmentColors(p);
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={[styles.track, { borderColor: p.hair }]}>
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
            <Text style={[type.footnote, on ? ui.strong : ui.medium, { color: on ? p.ink : p.inkSoft }]}>{o.label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'flex-start',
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
