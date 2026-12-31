import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HIT, bubble, figures, space, type, usePalette } from '../../theme';
import { CheckIcon, ChevronRight } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';
import { Swap } from '../../ui/Swap';
import { Unfold } from '../../ui/Unfold';
import { ZOOMED, useFrame } from '../../ui/layout';

type ChoiceProps = { label: string; value: string; open: boolean; onToggle: () => void; children: React.ReactNode };

/** One thing to decide and what it is set to. Its choices open under it. */
export function ChoiceRow({ label, value, open, onToggle, children }: ChoiceProps) {
  const p = usePalette();
  // Zoomed in, what it is set to stands under its name.
  const zoomed = useFrame().width < ZOOMED;
  return (
    <View style={[styles.edge, { borderTopColor: p.hair }]}>
      <Tap
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={zoomed ? styles.words : styles.pair}>
          <Text style={[type.body, { color: p.ink }]}>{label}</Text>
          <Text style={[type.callout, figures, !zoomed && styles.value, { color: p.inkSoft }]}>{value}</Text>
        </View>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <ChevronRight color={p.inkSoft} />
        </View>
      </Tap>
      <Unfold open={open}>
        <View style={styles.inside}>{children}</View>
      </Unfold>
    </View>
  );
}

type CheckProps = { label: string; detail?: string; on: boolean; onPress: () => void };

/** One thing that goes or stays behind. */
export function CheckRow({ label, detail, on, onPress }: CheckProps) {
  const p = usePalette();
  return (
    <Tap
      accessibilityRole="checkbox"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, styles.edge, { borderTopColor: p.hair }, pressed && styles.pressed]}
    >
      <View style={styles.words}>
        <Text style={[type.body, figures, { color: p.ink }]}>{label}</Text>
        {detail ? (
          <Text numberOfLines={2} style={[type.footnote, { color: p.inkSoft }]}>
            {detail}
          </Text>
        ) : null}
      </View>
      <View style={[styles.check, { borderColor: on ? p.ink : p.inkSoft }]}><Swap id={on ? 'on' : 'off'}>{on ? <CheckIcon size={16} color={p.ink} /> : null}</Swap></View>
    </Tap>
  );
}

export function Pills({ children }: { children: React.ReactNode }) {
  return <View style={styles.pills}>{children}</View>;
}

const styles = StyleSheet.create({
  edge: { borderTopWidth: StyleSheet.hairlineWidth },
  row: { minHeight: HIT, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  pressed: { opacity: 0.6 },
  pair: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  value: { flex: 1, textAlign: 'right' },
  inside: { paddingBottom: space.lg, paddingLeft: space.lg, gap: space.md },
  words: { flex: 1 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap },
});
