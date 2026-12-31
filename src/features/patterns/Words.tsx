import React, { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { nameOf } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { type, usePalette } from '../../theme';
import { feelingColor } from '../wheel/wheelColors';

/** The color that says which feeling. */
export function Dot({ id, size = 10 }: { id: string; size?: number }) {
  const p = usePalette();
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: feelingColor(id) ?? p.inkFaint }} />;
}

/** Every feeling of a day, each once. As many on a line as there is room for. */
export function Every({ ids }: { ids: readonly string[] }) {
  const p = usePalette();
  const { lang } = useLang();
  return (
    <View style={styles.every}>
      {ids.map((id) => (
        <View key={id} style={styles.one}>
          <Dot id={id} />
          <Text style={[type.footnote, styles.shrink, { color: p.ink }]}>{nameOf(id, lang)}</Text>
        </View>
      ))}
    </View>
  );
}

const GAP = 7;
/** Wider than any line of words, so a line takes the width it wants and can be measured. */
const ROOM = 2000;

/** One or two feelings read as one line, their dots together before it. When they do not fit, each has a line of its own; never a mix. */
export function Words({ ids }: { ids: readonly string[] }) {
  const { width, fontScale } = useWindowDimensions();
  const { lang } = useLang();
  // Measured again when anything it depends on changes.
  return <Line key={[ids.join(), width, fontScale, lang].join('|')} ids={ids} />;
}

function Line({ ids }: { ids: readonly string[] }) {
  const p = usePalette();
  const { t, lang } = useLang();
  const [room, setRoom] = useState(0);
  const [wants, setWants] = useState(0);
  const text = [type.footnote, { color: p.ink }];
  const dot = ids.length > 1 ? 8 : 10;
  const fits = !room || !wants || wants + dot + GAP <= room + 0.5;
  if (ids.length < 3 && fits) {
    return (
      <View style={styles.line} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
        <View style={styles.wide}>
          <View style={styles.dots}>{ids.map((id) => <Dot key={id} id={id} size={dot} />)}</View>
          <Text style={text} onLayout={(e) => setWants(e.nativeEvent.layout.width)}>{ids.map((id) => nameOf(id, lang)).join(', ')}</Text>
        </View>
      </View>
    );
  }
  // One left over is not worth saying.
  const shown = ids.length > 4 ? ids.slice(0, 3) : ids;
  return (
    <View>
      {shown.map((id) => (
        <View key={id} style={styles.one}>
          <Dot id={id} />
          <Text style={[text, styles.shrink]}>{nameOf(id, lang)}</Text>
        </View>
      ))}
      {ids.length > shown.length ? <Text style={text}>{t('patterns.more', { n: ids.length - shown.length })}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { overflow: 'hidden' },
  wide: { width: ROOM, flexDirection: 'row', alignItems: 'center', gap: GAP },
  dots: { gap: 1 },
  every: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 },
  one: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  shrink: { flexShrink: 1 },
});
