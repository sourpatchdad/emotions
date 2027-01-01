import React, { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { feelingsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { bubble, space, type, ui, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import { Unfold } from '../../ui/Unfold';
import { Dot } from './Words';

/** Room for the longest of "Afternoon" and "Wed 29" at the usual text size. */
const SIDE = 70;
/** Narrower than this for the size of the letters, the note stands under the day and not beside it. */
const NARROW = 230;

type Props = {
  title: string;
  checkIns: readonly CheckIn[];
  /** What tells one from the next: the part of the day on one day, the date on many. */
  side: (c: CheckIn) => string;
  /** A thin line over it, when something stands above. */
  line?: boolean;
  /** Side by side, on a tablet. */
  columns?: 1 | 2;
  /** How many are shown there before the rest is asked for. */
  few?: number;
  /** Goes to these in the journal, where each can be opened. */
  onJournal: () => void;
};

/**
 * The check-ins behind what is open, the same whether a day, a feeling or a place in the body was tapped. They are here to
 * read. All that is in one is on this page already, so nothing opens it again. Changing and sharing are in the journal.
 */
export function Moments({ title, checkIns, side, line, onJournal, columns = 1, few: most = 8 }: Props) {
  const p = usePalette();
  const { t } = useLang();
  const [whole, setWhole] = useState(false);
  const first = columns === 2 ? most : 3;
  // One left over is not worth a button.
  const few = checkIns.length <= first + 1;
  const shown = few ? checkIns : checkIns.slice(0, first);
  const middle = Math.ceil(shown.length / 2);
  const row = (c: CheckIn, i: number) => <Moment key={c.id} checkIn={c} side={side(c)} line={i > 0} />;
  return (
    <View style={line && { borderTopWidth: 1, borderTopColor: p.hair }}>
      <Text accessibilityRole="header" aria-level={3} style={[type.footnote, ui.strong, styles.title, { color: p.ink }]}>{title}</Text>
      {columns === 2 ? (
        <View style={{ flexDirection: 'row', gap: space.xxl }}>
          {[shown.slice(0, middle), shown.slice(middle)].map((half, i) => (
            <View key={i} style={{ flex: 1, minWidth: 0 }}>{half.map(row)}</View>
          ))}
        </View>
      ) : (
        shown.map(row)
      )}
      {few ? null : <Unfold open={whole}>{checkIns.slice(first).map((c, i) => row(c, i + first))}</Unfold>}
      <View style={styles.links}>
        {few ? null : (
          <PillButton small variant="outline" expanded={whole} label={whole ? t('patterns.showFewer') : t('patterns.showMore', { n: checkIns.length - first })} onPress={() => setWhole(!whole)} />
        )}
        <PillButton small variant="outline" label={t('patterns.inJournal')} onPress={onJournal} />
      </View>
    </View>
  );
}

/** What the body does not say: when, the note, who was there and where. A dot ties each one to its feeling. */
function Moment({ checkIn: c, side, line }: { checkIn: CheckIn; side: string; line: boolean }) {
  const p = usePalette();
  const { lang } = useLang();
  const { fontScale, width } = useWindowDimensions();
  const under = width / Math.max(fontScale, 1) < NARROW;
  const feelings = feelingsOf(c);
  const note = c.what?.trim();
  const names = feelings.map((id) => nameOf(id, lang));
  const around = [c.who, c.where].filter(Boolean).join(', ');
  return (
    <View
      accessible
      accessibilityLabel={[...names, side, note, around].filter(Boolean).join(', ')}
      style={[styles.row, under && styles.wraps, line && { borderTopWidth: 1, borderTopColor: p.hair }]}
    >
      <View style={styles.dots}>{feelings.map((id) => <Dot key={id} id={id} />)}</View>
      <Text style={[type.footnote, !under && { width: SIDE * Math.min(Math.max(fontScale, 1), 1.5) }, { color: p.inkSoft }]}>{side}</Text>
      <View style={under ? styles.whole : styles.words}>
        {note ? <Text style={[type.excerpt, { color: p.ink }]}>{note}</Text> : null}
        {around ? <Text style={[type.footnote, { color: p.inkSoft }]}>{around}</Text> : null}
        {note || around ? null : <Text style={[type.footnote, { color: p.inkSoft }]}>{names.join(', ')}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.md, paddingBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, paddingVertical: space.md },
  dots: { width: 11, minHeight: 20, alignItems: 'center', justifyContent: 'center', gap: 3 },
  words: { flex: 1, minWidth: 0 },
  wraps: { flexWrap: 'wrap' },
  whole: { width: '100%' },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm, rowGap: bubble.rowGap, paddingTop: space.xs, paddingBottom: space.sm },
});
