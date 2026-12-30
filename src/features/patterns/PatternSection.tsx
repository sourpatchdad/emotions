import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { HIT, figures, space, type, usePalette } from '../../theme';
import { ChevronRight } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { Tap } from '../../ui/Tap';

const SHORT = 6;

export type PatternRow = {
  id: string;
  /** A name beside its count, or a whole sentence when there is no count. */
  text: string;
  count?: string;
  /** How long the bar is, 0 to 1, and its color. */
  bar?: { share: number; color: string };
  /** Drawn over the words of a row that stands beside the others. */
  mark?: React.ReactNode;
  /** The row read as a sentence, and what a tap does. */
  label: string;
  onPress: () => void;
};

export function Row({ text, count, bar, label, onPress }: Omit<PatternRow, 'id' | 'mark'>) {
  const p = usePalette();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !bar && { borderBottomColor: p.hair, borderBottomWidth: StyleSheet.hairlineWidth }, pressed && styles.pressed]}
    >
      <View style={styles.line}>
        <Text style={[type.callout, styles.text, { color: p.ink }]}>{text}</Text>
        {count ? <Text style={[type.callout, figures, { color: p.inkSoft }]}>{count}</Text> : null}
        <ChevronRight size={14} color={p.inkSoft} />
      </View>
      {bar ? <View style={[styles.bar, { width: `${bar.share * 100}%`, backgroundColor: bar.color }]} /> : null}
    </Tap>
  );
}

export type SectionProps = {
  title: string;
  hint?: string;
  rows: readonly PatternRow[];
  /** The few rows stand side by side, each under its picture. */
  across?: boolean;
};

/** A list under a heading. A long one starts with its first rows. */
export function PatternSection({ title, hint, rows, across }: SectionProps) {
  const p = usePalette();
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  return (
    <View>
      <Text accessibilityRole="header" aria-level={2} style={[type.headline, { color: p.ink }]}>
        {title}
      </Text>
      {hint ? <Text style={[type.footnote, { color: p.inkSoft }]}>{hint}</Text> : null}
      {across ? (
        <View style={styles.across}>
          {rows.map(({ id, text, count, label, onPress, mark }) => (
            <Tap key={id} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.one, pressed && styles.pressed]}>
              {mark}
              <Text style={[type.footnote, { color: p.ink }]}>{text}</Text>
              <Text style={[type.headline, figures, { color: p.ink }]}>{count}</Text>
            </Tap>
          ))}
        </View>
      ) : (
        <View style={styles.rows}>
          {(all ? rows : rows.slice(0, SHORT)).map(({ id, mark: _, ...row }) => (
            <Row key={id} {...row} />
          ))}
        </View>
      )}
      {rows.length > SHORT ? (
        <PillButton
          variant="text"
          label={all ? t('patterns.showFewer') : t('patterns.showAll', { n: rows.length })}
          onPress={() => setAll(!all)}
          style={styles.more}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { marginTop: space.xs },
  row: { minHeight: HIT, justifyContent: 'center', paddingVertical: space.sm, gap: space.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  text: { flex: 1 },
  bar: { height: 8, minWidth: 4, borderRadius: 4 },
  across: { flexDirection: 'row', marginTop: space.md },
  one: { flex: 1, alignItems: 'center', gap: space.xs },
  more: { alignSelf: 'flex-start' },
  pressed: { opacity: 0.5 },
});
