import React, { memo, useId } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { figures, radius, space, type, ui, usePalette } from '../../theme';
import { BodyIcon, PersonIcon, PlaceIcon, StarIcon } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';
import { ZOOMED } from '../../ui/layout';
import { faintColor, lineColor } from '../../ui/dayColor';
import { feelingColor } from '../wheel/wheelColors';
import { EntryPainting } from './EntryPainting';

type Props = {
  checkIn: CheckIn;
  /** Its day, short: "Tue" and 29. */
  weekday: string;
  number: number;
  /** The same day in full, for a screen reader. */
  date: string;
  timeFmt: Intl.DateTimeFormat;
  /** Another check-in of the same day comes next, and stands closer. */
  more: boolean;
  /** It stands open beside the list, on a tablet. */
  chosen?: boolean;
  onOpen: (id: string) => void;
};

/** The dates share one width, so every note starts at the same place. It grows with the text, up to a point. */
const DATE = { en: 62, es: 68 };
const LARGEST = 1.5;
/** The signs at the end of a section, across from its date. Their place is there without any, so every note is as wide. */
const SIGNS = 34;

/** One check-in in the journal: a section of its own, faint in the colors of its feelings, with its painting in the corner. Opens it. */
function EntryRow({ checkIn: c, weekday, number, date, timeFmt, more, chosen, onOpen }: Props) {
  const p = usePalette();
  const { t, lang } = useLang();
  const { fontScale, width } = useWindowDimensions();
  // Zoomed in, the day stands on one line over the words, so a long name has the whole width.
  const zoomed = width < ZOOMED;
  const time = c.allDay ? t('context.allDay') : timeFmt.format(new Date(c.createdAt));
  const feelings = feelingsOf(c);
  const colors = [...new Set(feelings.map(feelingColor).filter((color) => color !== null))];
  const faint = colors.length > 0 ? colors.map((color) => faintColor(color, p)) : [p.surface];
  const sensations = sensationsOf(c).map((id) => nameOf(id, lang)).join(', ');
  const under = feelings.length > 0 ? sensations : '';
  const around = [c.who, c.where].filter(Boolean).join(', ');
  // What was felt comes first, so asking for a row by those words finds it.
  const label = [
    ...(feelings.length > 0 ? feelings.map((id) => nameOf(id, lang)) : [sensations || t('entry.note')]),
    date,
    time,
    c.what,
    under,
    around,
    c.starred ? t('entry.starred') : null,
  ];

  // What else was saved, in one order. The words themselves are on the check-in's own page.
  const signs = [sensations && BodyIcon, c.who && PersonIcon, c.where && PlaceIcon].flatMap((Sign) => Sign || []);
  const drawn = signs.map((Sign, i) => <Sign key={i} size={18} color={p.ink} />);

  // It stays beside the words, so it never stands alone on a line.
  const star = c.starred ? (
    <View style={styles.star}>
      <StarIcon size={14} color={p.ink} filled />
    </View>
  ) : null;

  return (
    <Tap
      // A finger that lands to scroll does not press the row first.
      unstable_pressDelay={Platform.OS === 'web' ? undefined : 80}
      onPress={() => onOpen(c.id)}
      accessibilityRole="button"
      accessibilityLabel={label.filter(Boolean).join(', ')}
      accessibilityState={chosen ? { selected: true } : undefined}
      style={({ pressed }) => [styles.row, zoomed && styles.stacked, more && styles.close, { backgroundColor: faint[0] }, chosen && { boxSizing: 'border-box', borderWidth: 1.5, borderColor: p.ink }, pressed && styles.pressed]}
    >
      {faint.length > 1 ? <Blend colors={faint} /> : null}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, !zoomed && styles.beforeSigns]}>
        <EntryPainting checkIn={c} shape="edge" section={faint[faint.length - 1]} />
      </View>
      <View
        style={[
          styles.date,
          zoomed ? styles.dateLine : { width: DATE[lang] * Math.min(Math.max(fontScale, 1), LARGEST) },
          { borderRightColor: colors.length > 0 ? lineColor(colors[0], p) : p.inkFaint },
        ]}
      >
        <Text maxFontSizeMultiplier={LARGEST} style={[type.footnote, styles.center, { color: p.ink }]}>{weekday}</Text>
        <Text maxFontSizeMultiplier={LARGEST} style={[type.day, figures, styles.number, { color: p.ink }]}>{number}</Text>
        <Text maxFontSizeMultiplier={LARGEST} style={[type.caption, figures, styles.center, { color: p.inkSoft }]}>{time}</Text>
        {zoomed && signs.length > 0 ? <View style={styles.signsAcross}>{drawn}</View> : null}
      </View>
      <View style={[styles.words, zoomed && styles.wordsUnder]}>
        <View style={styles.feelings}>
          {feelings.map((id, i) => (
            <View key={id} style={styles.feeling}>
              <View style={[styles.dot, { backgroundColor: feelingColor(id) ?? p.inkFaint }]} />
              <Text style={[type.body, ui.strong, styles.shrink, { color: p.ink }]}>{nameOf(id, lang)}</Text>
              {i === feelings.length - 1 ? star : null}
            </View>
          ))}
          {feelings.length === 0 ? (
            <View style={styles.feeling}>
              <Text style={[type.body, ui.strong, styles.shrink, { color: p.ink }]}>{sensations || t('entry.note')}</Text>
              {star}
            </View>
          ) : null}
        </View>
        {c.what ? (
          <Text numberOfLines={2} style={[type.excerpt, { color: p.ink }]}>
            {c.what}
          </Text>
        ) : null}
      </View>
      {zoomed ? null : (
        <View style={[styles.signs, { borderLeftColor: colors.length > 0 ? lineColor(colors[colors.length - 1], p) : p.inkFaint }]}>{drawn}</View>
      )}
    </Tap>
  );
}

/** More than one feeling: their faint colors side by side, each passing into the next. */
export function Blend({ colors }: { colors: readonly string[] }) {
  // In a browser a gradient's id counts for the whole page.
  const id = `blend-${useId().replace(/\W/g, '')}`;
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          {colors.map((color, i) => (
            <Stop key={color} offset={0.25 + (0.5 * i) / (colors.length - 1)} stopColor={color} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

export default memo(EntryRow);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginBottom: space.sm, borderRadius: radius.card, overflow: 'hidden' },
  close: { marginBottom: 3 },
  stacked: { flexDirection: 'column' },
  dateLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm, paddingHorizontal: space.md, paddingBottom: 0, borderRightWidth: 0 },
  wordsUnder: { flex: 0, paddingTop: 0 },
  pressed: { opacity: 0.6 },
  date: { paddingVertical: space.sm, borderRightWidth: 1.5 },
  center: { textAlign: 'center' },
  // A number has no tail, so the lines around it can come closer.
  number: { textAlign: 'center', marginVertical: -space.xs },
  words: { flex: 1, minWidth: 0, paddingVertical: space.sm, paddingLeft: space.md, paddingRight: space.md, gap: 2 },
  feelings: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  feeling: { flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: '100%' },
  beforeSigns: { right: SIGNS },
  signs: { width: SIGNS, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: space.sm, borderLeftWidth: 1.5 },
  signsAcross: { flexDirection: 'row', alignSelf: 'center', gap: space.sm, marginLeft: 'auto' },
  shrink: { flexShrink: 1 },
  star: { flexShrink: 0 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
