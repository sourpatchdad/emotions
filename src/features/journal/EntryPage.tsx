import React, { useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { upperFirst, useLang } from '../../i18n/useLang';
import { figures, space, type, ui, usePalette } from '../../theme';
import { Picture, type PictureName } from '../../ui/art/Picture';
import { BodyWords } from '../patterns/BodyWords';
import { peoplePicture, placePicture } from '../patterns/around';
import { SPOTS, paintOf, spotOf, type Beside } from '../patterns/patterns';
import { feelingColor } from '../wheel/wheelColors';

/** Large for one or two names, and a step down as more of them share the page. */
const sizeFor = (n: number) => (n <= 2 ? type.page : n === 3 ? type.display : type.title);

/** Narrower than this, the place and the people stand under the body and not beside it. */
const BESIDE = 375;

type Props = {
  checkIn: CheckIn;
  /** How tall it all is, for the painting under it. */
  onHeight: (height: number) => void;
  children?: React.ReactNode;
};

/** A saved check-in to read, as a page of a sketchbook: the day, the words, then the body and the place. Nothing here changes by touching it. */
export function EntryPage({ checkIn: c, onHeight, children }: Props) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const { width, fontScale } = useWindowDimensions();
  const at = useMemo(() => new Date(c.createdAt), [c.createdAt]);
  const feelings = feelingsOf(c);
  const sensations = sensationsOf(c);
  const day = upperFirst(new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }).format(at), locale);
  const time = c.allDay ? t('context.allDay') : new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(at);
  const named = feelings.length > 0 ? feelings : sensations;
  const names = named.length > 0 ? named.map((id) => nameOf(id, lang)) : c.what ? [] : [t('entry.note')];

  const drawn = sensations.length > 0;
  const beside = drawn && width * Math.min(1, 1 / fontScale) >= BESIDE;
  const around =
    c.where || c.who ? (
      <View style={[styles.around, beside ? styles.beside : styles.under]}>
        {c.where ? <Around label={t('context.whereShort')} name={c.where} picture={placePicture(c.where)} end={beside} /> : null}
        {c.who ? <Around label={t('entry.whoWith')} name={c.who} picture={peoplePicture(c.who)} end={beside} /> : null}
      </View>
    ) : null;

  return (
    <View style={styles.page} onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
      <View style={styles.head}>
        <Text style={[type.callout, figures, { color: p.inkSoft }]}>{`${day}, ${time}`}</Text>
        {names.length > 0 ? <Names names={names} feelings={feelings} /> : null}
      </View>
      {c.what ? <Text style={[type.reading, styles.note, { color: p.ink }]}>{c.what}</Text> : null}
      {drawn ? (
        <Felt checkIn={c}>{beside ? around : null}</Felt>
      ) : null}
      {beside ? null : around}
      {children}
    </View>
  );
}

const nothing = () => {};

/** What the page is named after, each feeling with its color. */
export function Names({ names, feelings }: { names: readonly string[]; /** The feelings among them, which come first. */ feelings: readonly string[] }) {
  const p = usePalette();
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={names.join(', ')} style={styles.names}>
      {names.map((name, i) => {
        const color = feelings[i] ? feelingColor(feelings[i]) : null;
        return (
          <View key={name} style={styles.name}>
            {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
            <Text style={[sizeFor(names.length), styles.shrink, { color: p.ink }]}>{name}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** The body, with a line to each thing it did. */
export function Felt({ checkIn: c, children }: { checkIn: Pick<CheckIn, 'id' | 'entries'>; children?: React.ReactNode }) {
  const p = usePalette();
  const paint = useMemo(() => paintOf([c]), [c]);
  // What the page is already named after is not said again beside the body.
  const labels = useMemo((): Beside[] => {
    const felt = feelingsOf(c).length > 0 ? sensationsOf(c) : [];
    return [...SPOTS, null].map((spot) => ({ key: spot ?? 'over', at: spot, sensations: felt.filter((s) => spotOf(s) === spot), feelings: [] })).filter((l) => l.sensations.length > 0);
  }, [c]);
  return (
    <BodyWords all id={c.id} paint={paint} tint={p.ground} labels={labels} empty="" spots={[]} open={null} onSpot={nothing}>
      {children}
    </BodyWords>
  );
}

/** Where it was, or who was there, in the person's own words beside a small picture. */
function Around({ label, name, picture, end }: { label: string; name: string; picture: PictureName; end: boolean }) {
  const p = usePalette();
  return (
    <View accessible accessibilityLabel={`${label}: ${name}`} style={[styles.one, end && styles.end]}>
      <Picture name={picture} width={56} />
      <Text style={[type.excerpt, ui.strong, styles.shrink, { color: p.ink }]}>{name}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl, paddingTop: space.sm },
  head: { gap: 2 },
  names: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg },
  name: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: '100%' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  shrink: { flexShrink: 1 },
  // Closer to what it is about than to what comes after.
  note: { marginTop: space.md - space.xl },
  around: { gap: space.sm },
  beside: { marginTop: space.sm },
  under: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, rowGap: space.md },
  one: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: '100%' },
  end: { flexDirection: 'row-reverse' },
});
