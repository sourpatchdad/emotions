import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { bubble, radius, space, type, ui, usePalette } from '../../theme';
import { Tap } from '../../ui/Tap';

/** A headed group. A hairline sets it apart from the one above. */
export function Section({ title, first, children }: { title: string; first?: boolean; children: React.ReactNode }) {
  const p = usePalette();
  return (
    <View style={[styles.section, first ? styles.first : { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.hair }]}>
      <Text accessibilityRole="header" aria-level={2} style={[type.headline, { color: p.ink }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

export function Words({ children }: { children: React.ReactNode }) {
  const p = usePalette();
  return <Text style={[type.callout, { color: p.inkSoft }]}>{children}</Text>;
}

export type Choice<K extends string> = { key: K; label: string; spoken?: string; lang?: string };

type ChoicesProps<K extends string> = {
  label: string;
  options: readonly Choice<K>[];
  value: K | null;
  onChange: (key: K) => void;
  disabled?: boolean;
};

/** One answer out of a few. The one in use has an ink outline. */
export function Choices<K extends string>({ label, options, value, onChange, disabled }: ChoicesProps<K>) {
  const p = usePalette();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.choices}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Tap
            key={o.key}
            accessibilityRole="radio"
            accessibilityLabel={o.spoken ?? o.label}
            accessibilityLanguage={o.lang}
            accessibilityState={{ checked: on, disabled: !!disabled }}
            disabled={disabled}
            onPress={() => !on && onChange(o.key)}
            hitSlop={bubble.slop.small}
            style={({ pressed }) => [
              styles.choice,
              {
                borderColor: on ? p.ink : p.hair,
                backgroundColor: on ? p.surface : 'transparent',
                opacity: pressed && !on ? 0.6 : 1,
              },
            ]}
          >
            <Text style={[type.footnote, ui.medium, styles.label, { color: p.ink }]}>{o.label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.md, paddingVertical: space.xl },
  first: { paddingTop: space.sm },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap },
  // One that is wider than the page, zoomed in, goes on to a second line.
  choice: { ...bubble.small, maxWidth: '100%', paddingVertical: 4, justifyContent: 'center', borderRadius: radius.control, borderWidth: 1.5 },
  label: { textAlign: 'center' },
});
