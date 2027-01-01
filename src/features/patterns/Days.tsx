import React, { memo, useId, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getLocales } from 'expo-localization';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import type { CheckIn } from '../../domain/checkIn';
import { dayKey, monthCells, weekStartFor, weekdayInitials } from '../../domain/dates';
import { nameOf } from '../../domain/vocabulary';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst, useLang } from '../../i18n/useLang';
import { figures, HIT_CLOSE, space, type, ui, usePalette, type Palette } from '../../theme';
import { Swap } from '../../ui/Swap';
import { Tap } from '../../ui/Tap';
import { useFrame } from '../../ui/layout';
import { blendStops } from '../../ui/art/bands';
import { dayColor, mix } from '../../ui/dayColor';
import { feelingColor } from '../wheel/wheelColors';
import { dayFeelings, type Open } from './patterns';

/** A day beside the one that is open, still there and quiet. */
const QUIET: Record<Palette['scheme'], number> = { light: 0.28, dark: 0.17 };

/** The colors of a day, top to bottom. One with no feeling is gray, and null is a day with nothing to show. */
function fillsOf(checkIns: readonly CheckIn[] | undefined, open: Open, quiet: boolean, p: Palette): string[] | null {
  const feelings = dayFeelings(checkIns, open);
  if (!feelings) return null;
  const colors = [...new Set(feelings.flatMap((id) => feelingColor(id) ?? []))];
  if (colors.length === 0) return [p.hair];
  return colors.map((color) => (quiet ? mix(p.ground, color, QUIET[p.scheme]) : dayColor(color, p)));
}

/** One feeling's color passes into the next. */
const Blended = ({ id, fills }: { id: string; fills: readonly string[] }) => (
  <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    {blendStops(fills.map((color) => ({ color, share: 1 }))).map((s, i) => (
      <Stop key={i} offset={s.offset} stopColor={s.color} />
    ))}
  </LinearGradient>
);

const cellsOf = (month: string, weekStart: 0 | 1) => monthCells({ year: Number(month.slice(0, 4)), month: Number(month.slice(5)) - 1 }, weekStart).map((date) => (date ? dayKey(date) : null));

type MonthProps = { month: string; days: ReadonlyMap<string, CheckIn[]>; open: Open; onDay: (day: string) => void; /** How wide the circle of a day is, where a tablet has room for more than a phone. */ size?: number };

/** One month, a circle for each day in the colors of what was felt on it. */
export function Month({ month, days, open, onDay, size: given }: MonthProps) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const { width } = useFrame();
  // On the narrowest phones the edges give way, so seven days still have room for a finger.
  const edge = Math.max(0, Math.min(10, (width - 7 * HIT_CLOSE) / 2));
  // Zoomed in, a day is as wide as a seventh of the page, and its circle stays inside it.
  const size = given ?? Math.min(SIZE, Math.floor(width / 7) - 2);
  const weekStart = weekStartFor(lang, getLocales()[0]?.regionCode);
  const fmt = useMemo(() => dayFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }), [locale]);
  const say = (key: string) => {
    const on = days.get(key);
    const [y, m, d] = key.split('-').map(Number);
    const feelings = dayFeelings(on, { feeling: null, day: null, spot: null }) ?? [];
    return [fmt.format(new Date(y, m - 1, d)), on ? t('journal.count', { count: on.length }) : t('journal.dayEmpty'), ...feelings.map((id) => nameOf(id, lang))].join(', ');
  };
  return (
    <View style={[styles.month, { paddingHorizontal: edge }]}>
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.week}>
        {weekdayInitials(locale, weekStart).map((w, i) => (
          <Text key={i} maxFontSizeMultiplier={1.5} style={[type.caption, styles.initial, { color: p.inkSoft }]}>{w}</Text>
        ))}
      </View>
      <View style={styles.week}>
        {cellsOf(month, weekStart).map((key, i) =>
          key ? (
            <Day key={key} day={key} label={say(key)} fills={fillsOf(days.get(key), open, open.day !== null && open.day !== key, p)?.join() ?? null} selected={open.day === key} size={size} onDay={onDay} />
          ) : (
            <View key={`x${i}`} style={styles.cell} />
          ),
        )}
      </View>
    </View>
  );
}

type DayProps = { day: string; label: string; /** Its colors, joined, so a day that stays the same is not drawn again. */ fills: string | null; selected: boolean; size: number; onDay: (day: string) => void };

const SIZE = 41;
const Day = memo(function Day({ day, label, fills, selected, size, onDay }: DayProps) {
  const p = usePalette();
  // The gray of a day with no feeling has commas of its own.
  const colors = !fills ? [p.surface] : fills.startsWith('#') ? fills.split(',') : [fills];
  return (
    <Tap accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={() => onDay(day)} hitSlop={{ top: 2, bottom: 2 }} style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>
      <View style={[styles.circle, { width: size, height: size }, size > SIZE && { marginVertical: 5 }]}>
        <Swap ground id={colors.join()} style={StyleSheet.absoluteFill}>
          <Fill colors={colors} size={size} />
        </Swap>
        <Text maxFontSizeMultiplier={1.3} style={[size > 64 ? type.headline : size > SIZE ? type.body : type.excerpt, figures, { color: p.ink }]}>{Number(day.slice(8))}</Text>
        {selected ? <View style={[styles.ring, { borderColor: p.ink }]} /> : null}
      </View>
    </Tap>
  );
});

function Fill({ colors, size }: { colors: readonly string[]; size: number }) {
  // In a browser a gradient's id counts for the whole page.
  const id = `day-${useId().replace(/\W/g, '')}`;
  if (colors.length === 1) return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors[0] }} />;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${SIZE} ${SIZE}`}>
      <Defs>
        <Blended id={id} fills={colors} />
      </Defs>
      <Circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

type AllProps = { months: readonly string[]; days: ReadonlyMap<string, CheckIn[]>; open: Open; name: (month: string) => string; onMonth: (month: string) => void };

/** Every month, small, the oldest first. A tap opens one. */
export function AllMonths({ months, days, open, name, onMonth }: AllProps) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const weekStart = weekStartFor(lang, getLocales()[0]?.regionCode);
  return (
    <View style={styles.all}>
      {months.map((m) => (
        <Tap key={m} accessibilityRole="button" accessibilityLabel={t('patterns.showsMonth', { month: name(m) })} onPress={() => onMonth(m)} style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
          <Text numberOfLines={1} style={[type.footnote, ui.strong, { color: p.ink }]}>{upperFirst(name(m), locale)}</Text>
          <Small cells={cellsOf(m, weekStart)} fills={cellsOf(m, weekStart).map((key) => (key ? (fillsOf(days.get(key), open, false, p)?.join() ?? '') : '')).join(';')} />
        </Tap>
      ))}
    </View>
  );
}

const Small = memo(
  function Small({ cells, fills }: { cells: readonly (string | null)[]; fills: string }) {
    const p = usePalette();
    const id = `month-${useId().replace(/\W/g, '')}`;
    const each = fills.split(';').map((f) => (!f ? [p.hair] : f.startsWith('#') ? f.split(',') : [f]));
    return (
      <View style={{ width: '100%', aspectRatio: 7 / (cells.length / 7) }}>
        <Svg width="100%" height="100%" viewBox={`0 0 70 ${(cells.length / 7) * 10}`}>
          <Defs>
            {each.map((colors, i) => (cells[i] && colors.length > 1 ? <Blended key={i} id={`${id}-${i}`} fills={colors} /> : null))}
          </Defs>
          {each.map((colors, i) =>
            cells[i] ? <Circle key={i} cx={(i % 7) * 10 + 5} cy={Math.floor(i / 7) * 10 + 5} r={4.1} fill={colors.length > 1 ? `url(#${id}-${i})` : colors[0]} /> : null,
          )}
        </Svg>
      </View>
    );
  },
  (a, b) => a.fills === b.fills && a.cells.length === b.cells.length && a.cells[0] === b.cells[0],
);

const styles = StyleSheet.create({
  month: { paddingTop: space.sm },
  week: { flexDirection: 'row', flexWrap: 'wrap' },
  initial: { width: `${100 / 7}%`, textAlign: 'center' },
  cell: { width: `${100 / 7}%`, minHeight: HIT_CLOSE, alignItems: 'center', justifyContent: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 99, borderWidth: 2, pointerEvents: 'none' },
  all: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 7, paddingTop: 14, rowGap: space.md },
  small: { width: `${100 / 3}%`, paddingHorizontal: 9 },
  pressed: { opacity: 0.6 },
});
