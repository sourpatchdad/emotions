import React, { memo, useId } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { figures, radius, space, type, ui, usePalette } from '../../theme';
import { StarIcon } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';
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
  onOpen: (id: string) => void;
};

/** The dates share one width, so every note starts at the same place. It grows with the text, up to a point. */
const DATE = 62;
const LARGEST = 1.5;
const PICTURE = 56;
/** What stands beside a feeling's name, from one edge of the screen to the other, without the date and the picture. */
const AROUND = 76;
/** The longest names, such as Desaprobación, at the usual text size. */
const LONGEST = 122;
/** Beside a calendar in a wide window the list is at least this wide. */
const NARROWEST_WIDE = 416;

/** Whether the picture leaves room for the longest name on one line. If not, the words come first. */
export function hasPicture(width: number, fontScale: number): boolean {
  const room = Math.min(width, NARROWEST_WIDE) - DATE * Math.min(Math.max(fontScale, 1), LARGEST) - PICTURE - AROUND;
  return room >= LONGEST * fontScale;
}

/** One check-in in the journal: a section of its own, faint in the colors of its feelings, with its painting. Opens it. */
function EntryRow({ checkIn: c, weekday, number, date, timeFmt, more, onOpen }: Props) {
  const p = usePalette();
  const { t, lang } = useLang();
  const { width, fontScale } = useWindowDimensions();
  const time = c.allDay ? t('context.allDay') : timeFmt.format(new Date(c.createdAt));
  const feelings = feelingsOf(c);
  const colors = [...new Set(feelings.map(feelingColor).filter((color) => color !== null))];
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

  return (
    <Tap
      onPress={() => onOpen(c.id)}
      accessibilityRole="button"
      accessibilityLabel={label.filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, more && styles.close, { backgroundColor: colors.length > 0 ? faintColor(colors[0], p) : p.leaf }, pressed && styles.pressed]}
    >
      {colors.length > 1 ? <Blend colors={colors.map((color) => faintColor(color, p))} /> : null}
      <View
        style={[
          styles.date,
          { width: DATE * Math.min(Math.max(fontScale, 1), LARGEST), borderRightColor: colors.length > 0 ? lineColor(colors[0], p) : p.inkFaint },
        ]}
      >
        <Text maxFontSizeMultiplier={LARGEST} style={[type.footnote, styles.center, { color: p.ink }]}>{weekday}</Text>
        <Text maxFontSizeMultiplier={LARGEST} style={[type.day, figures, styles.number, { color: p.ink }]}>{number}</Text>
        <Text maxFontSizeMultiplier={LARGEST} style={[type.caption, figures, styles.center, { color: p.inkSoft }]}>{time}</Text>
      </View>
      <View style={styles.words}>
        <View style={styles.feelings}>
          {feelings.map((id) => (
            <View key={id} style={styles.feeling}>
              <View style={[styles.dot, { backgroundColor: feelingColor(id) ?? p.inkFaint }]} />
              <Text style={[type.body, ui.strong, styles.shrink, { color: p.ink }]}>{nameOf(id, lang)}</Text>
            </View>
          ))}
          {feelings.length === 0 ? <Text style={[type.body, ui.strong, styles.shrink, { color: p.ink }]}>{sensations || t('entry.note')}</Text> : null}
          {c.starred ? <StarIcon size={14} color={p.ink} filled /> : null}
        </View>
        {c.what ? (
          <Text numberOfLines={2} style={[type.excerpt, { color: p.ink }]}>
            {c.what}
          </Text>
        ) : null}
        {under || around ? (
          <View style={styles.foot}>
            {under ? <Text style={[type.footnote, styles.shrink, { color: p.inkSoft }]}>{under}</Text> : null}
            {around ? <Text style={[type.footnote, styles.shrink, { color: p.inkSoft }]}>{around}</Text> : null}
          </View>
        ) : null}
      </View>
      {hasPicture(width, fontScale) ? (
        <View style={styles.picture}>
          <EntryPainting checkIn={c} width={PICTURE} shape="arch" />
        </View>
      ) : null}
    </Tap>
  );
}

/** More than one feeling: their faint colors side by side, each passing into the next. */
function Blend({ colors }: { colors: readonly string[] }) {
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
  pressed: { opacity: 0.6 },
  date: { paddingVertical: space.sm, borderRightWidth: 1.5 },
  center: { textAlign: 'center' },
  // A number has no tail, so the lines around it can come closer.
  number: { textAlign: 'center', marginVertical: -space.xs },
  words: { flex: 1, minWidth: 0, paddingVertical: space.sm, paddingLeft: space.md, paddingRight: space.md, gap: 2 },
  picture: { paddingVertical: 10, paddingRight: 10 },
  feelings: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  feeling: { flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: '100%' },
  foot: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.lg },
  shrink: { flexShrink: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
