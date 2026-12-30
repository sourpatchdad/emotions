import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { figures, HIT, radius, space, type, ui, type Palette } from '../../theme';
import { CheckIcon, ChevronRight } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';

export type Option = { key: string | null; label: string; count?: number; dot?: string; spoken?: string };
export type Line = { label: string; options: Option[]; picked: string | null; /** Nothing to choose between. */ fixed?: boolean };

type Props = {
  palette: Palette;
  lines: readonly Line[];
  /** The line whose choices are showing. */
  open: number | null;
  onOpen: (line: number | null) => void;
  onPick: (line: number, key: string | null) => void;
};

/** Choices one under the other. Each opens in place, and what is picked brings the next line. */
export function DropDown({ palette: p, lines, open, onOpen, onPick }: Props) {
  return (
    <View style={[styles.box, { borderColor: p.hair }]}>
      {lines.map((line, i) => {
        const now = line.options.find((o) => o.key === line.picked) ?? line.options[0];
        const isOpen = open === i && !line.fixed;
        return (
          <View key={line.label} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.hair }}>
            <Tap
              accessibilityRole={line.fixed ? 'text' : 'button'}
              accessibilityLabel={`${line.label}, ${now.label}`}
              accessibilityState={line.fixed ? undefined : { expanded: isOpen }}
              disabled={line.fixed}
              onPress={() => onOpen(isOpen ? null : i)}
              style={({ pressed }) => [styles.line, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[type.callout, styles.label, { color: p.inkSoft }]}>{line.label}</Text>
              {now.dot ? <View style={[styles.dot, { backgroundColor: now.dot }]} /> : null}
              <Text style={[type.callout, ui.strong, styles.value, { color: p.ink }]}>{now.label}</Text>
              <View style={[styles.end, { transform: [{ rotate: isOpen ? '-90deg' : '90deg' }] }]}>
                {line.fixed ? null : <ChevronRight color={p.inkSoft} />}
              </View>
            </Tap>
            {isOpen ? (
              <View style={[styles.options, { backgroundColor: p.surface }]}>
                {line.options.map((o) => (
                  <Tap
                    key={o.key ?? ''}
                    accessibilityRole="button"
                    accessibilityLabel={o.spoken ?? o.label}
                    accessibilityState={{ selected: o === now }}
                    onPress={() => onPick(i, o.key)}
                    style={({ pressed }) => [styles.option, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    {o.dot ? <View style={[styles.dot, { backgroundColor: o.dot }]} /> : null}
                    <Text style={[type.callout, o === now ? ui.strong : null, styles.name, { color: p.ink }]}>{o.label}</Text>
                    {o.count == null ? null : <Text style={[type.footnote, figures, { color: p.inkSoft }]}>{o.count}</Text>}
                    <View style={styles.end}>{o === now ? <CheckIcon size={14} color={p.ink} /> : null}</View>
                  </Tap>
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: space.md, borderWidth: 1.5, borderRadius: radius.cell, overflow: 'hidden' },
  line: { minHeight: HIT, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  label: { flexGrow: 1 },
  value: { flexShrink: 1, textAlign: 'right' },
  end: { width: 14, alignItems: 'center' },
  options: { paddingVertical: space.xs },
  option: { minHeight: HIT, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg },
  name: { flex: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
