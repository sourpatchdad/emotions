import React, { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { feelingsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { HIT, space, type, ui, usePalette } from '../../theme';
import { ChevronRight } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';
import { Unfold } from '../../ui/Unfold';
import { Dot } from './Words';

/** Shown before the rest is asked for. One left over is not worth a button. */
const FEW = 3;
/** Room for the longest of "Afternoon" and "Wed 29" at the usual text size. */
const SIDE = 70;

type Props = {
  title: string;
  checkIns: readonly CheckIn[];
  /** What tells one from the next: the part of the day on one day, the date on many. */
  side: (c: CheckIn) => string;
  /** A thin line over it, when something stands above. */
  line?: boolean;
  onOpen: (id: string) => void;
};

/** The check-ins behind what is open, the same whether a day, a feeling or a place in the body was tapped. */
export function Moments({ title, checkIns, side, line, onOpen }: Props) {
  const p = usePalette();
  const { t } = useLang();
  const [whole, setWhole] = useState(false);
  const few = checkIns.length <= FEW + 1;
  const row = (c: CheckIn, i: number) => <Moment key={c.id} checkIn={c} side={side(c)} line={i > 0} onOpen={onOpen} />;
  return (
    <View style={line && { borderTopWidth: 1, borderTopColor: p.hair }}>
      <Text accessibilityRole="header" aria-level={3} style={[type.footnote, ui.strong, styles.title, { color: p.ink }]}>{title}</Text>
      {(few ? checkIns : checkIns.slice(0, FEW)).map(row)}
      {few ? null : (
        <>
          <Unfold open={whole}>{checkIns.slice(FEW).map((c, i) => row(c, i + FEW))}</Unfold>
          <Tap accessibilityRole="button" accessibilityState={{ expanded: whole }} onPress={() => setWhole(!whole)} style={({ pressed }) => [styles.rest, pressed && styles.pressed]}>
            <Text style={[type.footnote, ui.strong, styles.link, { color: p.ink }]}>{whole ? t('patterns.showFewer') : t('patterns.showMore', { n: checkIns.length - FEW })}</Text>
          </Tap>
        </>
      )}
    </View>
  );
}

/** What the body does not say: when, the note, who was there and where. A dot ties each one to its feeling. */
function Moment({ checkIn: c, side, line, onOpen }: { checkIn: CheckIn; side: string; line: boolean; onOpen: (id: string) => void }) {
  const p = usePalette();
  const { lang } = useLang();
  const { fontScale } = useWindowDimensions();
  const feelings = feelingsOf(c);
  const note = c.what?.trim();
  const around = [c.who, c.where].filter(Boolean).join(', ');
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={[...feelings.map((id) => nameOf(id, lang)), side, note, around].filter(Boolean).join(', ')}
      onPress={() => onOpen(c.id)}
      style={({ pressed }) => [styles.row, line && { borderTopWidth: 1, borderTopColor: p.hair }, pressed && styles.pressed]}
    >
      <View style={styles.dots}>{feelings.map((id) => <Dot key={id} id={id} />)}</View>
      <Text style={[type.footnote, { width: SIDE * Math.min(Math.max(fontScale, 1), 1.5), color: p.inkSoft }]}>{side}</Text>
      <View style={styles.words}>
        {note ? <Text style={[type.excerpt, { color: p.ink }]}>{note}</Text> : null}
        {around ? <Text style={[type.footnote, { color: p.inkSoft }]}>{around}</Text> : null}
      </View>
      <View style={styles.arrow}>
        <ChevronRight size={14} color={p.ink} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.md, paddingBottom: 2 },
  row: { minHeight: HIT, flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, paddingVertical: space.md },
  dots: { width: 11, minHeight: 20, alignItems: 'center', justifyContent: 'center', gap: 3 },
  words: { flex: 1, minWidth: 0 },
  arrow: { height: 20, justifyContent: 'center' },
  rest: { minHeight: HIT, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
});
