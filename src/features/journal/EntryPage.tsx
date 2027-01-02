import React, { useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { timeFormat } from '../../i18n/locale';
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst, useLang } from '../../i18n/useLang';
import { HIT_CLOSE, bubble, figures, radius, space, type, ui, usePalette } from '../../theme';
import { CloseIcon, PersonIcon, PlaceIcon } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';
import { TimeMark, momentOf } from '../../ui/TimeMark';
import { BodyWords } from '../patterns/BodyWords';
import { byPlace, paintOf, placeOf, type Beside } from '../patterns/patterns';
import { feelingColor } from '../wheel/wheelColors';

/** Large for one or two names, and a step down as more of them share the page. */
const sizeFor = (n: number) => (n <= 2 ? type.page : n === 3 ? type.display : type.title);

type Props = {
  checkIn: CheckIn;
  children?: React.ReactNode;
};

/** A saved check-in to read, as a page of a sketchbook: in the order of the page it was written on. Nothing here changes by touching it. */
export function EntryPage({ checkIn: c, children }: Props) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const at = useMemo(() => new Date(c.createdAt), [c.createdAt]);
  const feelings = feelingsOf(c);
  const sensations = sensationsOf(c);
  const day = upperFirst(dayFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }).format(at), locale);
  const short = upperFirst(dayFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', ...(at.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' as const }) }).format(at), locale);
  const time = c.allDay ? t('context.allDay') : timeFormat(locale).format(at);
  const named = feelings.length > 0 ? feelings : sensations;
  const names = named.length > 0 ? named.map((id) => nameOf(id, lang)) : c.what ? [] : [t('entry.note')];

  return (
    <View style={styles.page}>
      <View style={styles.head}>
        <View accessible accessibilityLabel={`${day}, ${time}`} style={styles.when}>
          <Said large>{short}</Said>
          <Said large mark={<TimeMark moment={momentOf(at.getHours() * 60 + at.getMinutes(), c.allDay)} />}>
            {time}
          </Said>
        </View>
        {names.length > 0 ? <Names names={names} feelings={feelings} /> : null}
      </View>
      {c.what ? <Text selectable={Platform.OS !== 'web' ? true : undefined} style={[type.reading, styles.note, { color: p.ink }]}>{c.what}</Text> : null}
      {sensations.length > 0 ? <Felt checkIn={c} /> : null}
      {c.who || c.where ? (
        <View style={styles.around}>
          {c.who ? <Around icon={<PersonIcon size={18} color={p.inkSoft} />} label={t('context.whoShort')} says={t('entry.whoWith')} name={c.who} /> : null}
          {c.where ? <Around icon={<PlaceIcon size={18} color={p.inkSoft} />} label={t('context.whereShort')} says={t('context.whereShort')} name={c.where} /> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** What was saved, in the shape it had when it was chosen. Without an outline, because nothing happens by touching it. */
function Said({ large, mark, children }: { large?: boolean; mark?: React.ReactNode; children: string }) {
  const p = usePalette();
  return (
    <View style={[styles.said, { backgroundColor: p.surface }]}>
      {mark}
      <Text style={[large ? type.callout : type.footnote, ui.medium, figures, styles.shrink, { color: p.ink }]}>{children}</Text>
    </View>
  );
}

const nothing = () => {};

type NamesProps = {
  names: readonly string[];
  /** The feelings among them, which come first. */
  feelings: readonly string[];
  /** Where they can be changed, each has a way to take it back. */
  onRemove?: (i: number) => void;
  disabled?: boolean;
};

/** What the page is named after, each feeling with its color. */
export function Names({ names, feelings, onRemove, disabled }: NamesProps) {
  const p = usePalette();
  const { t } = useLang();
  return (
    <View {...(onRemove ? null : { accessible: true, accessibilityRole: 'header', accessibilityLabel: names.join(', ') })} style={styles.names}>
      {names.map((name, i) => {
        const color = feelings[i] ? feelingColor(feelings[i]) : null;
        return (
          <View key={name} style={styles.name}>
            {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
            <Text style={[sizeFor(names.length), styles.shrink, { color: p.ink }]}>{color || onRemove || i === names.length - 1 ? name : `${name},`}</Text>
            {onRemove ? (
              <Tap
                accessibilityRole="button"
                accessibilityLabel={t('checkIn.remove', { name })}
                disabled={disabled}
                onPress={() => onRemove(i)}
                hitSlop={{ top: 2, bottom: 2, right: 6 }}
                style={({ pressed }) => [styles.remove, { opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }]}
              >
                <CloseIcon size={14} color={p.inkSoft} />
              </Tap>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** The body, with a line to each thing it did. */
export function Felt({ checkIn: c }: { checkIn: Pick<CheckIn, 'id' | 'entries'> }) {
  const p = usePalette();
  const paint = useMemo(() => paintOf([c]), [c]);
  // What the page is already named after is not said again beside the body.
  const labels = useMemo((): Beside[] => {
    const felt = feelingsOf(c).length > 0 ? sensationsOf(c) : [];
    const over = felt.filter((s) => !placeOf(s));
    const labels = byPlace(felt).map(([at, sensations]): Beside => ({ key: at, at, sensations, feelings: [] }));
    return over.length > 0 ? [...labels, { key: 'over', at: null, sensations: over, feelings: [] }] : labels;
  }, [c]);
  return (
    <BodyWords all id={c.id} paint={paint} tint={p.ground} labels={labels} empty="" spots={[]} open={null} onSpot={nothing} />
  );
}

/** Who was there, or where it was, as on the page it was written on. */
function Around({ icon, label, says, name }: { icon: React.ReactNode; label: string; says: string; name: string }) {
  const p = usePalette();
  return (
    <View accessible accessibilityLabel={`${says}: ${name}`} style={styles.one}>
      <View style={styles.label}>
        {icon}
        <Text style={[type.callout, { color: p.inkSoft }]}>{label}</Text>
      </View>
      <Said>{name}</Said>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl, paddingTop: space.sm },
  head: { gap: space.md },
  when: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap },
  said: { ...bubble.small, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs, borderRadius: radius.control },
  names: { maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg },
  name: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: '100%' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  shrink: { flexShrink: 1 },
  // Its reach begins at the word, so nothing else is between the two.
  remove: { minWidth: 38, minHeight: HIT_CLOSE, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  // Closer to what it is about than to what comes after.
  note: { marginTop: space.md - space.xl },
  around: { gap: space.md },
  one: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: { minWidth: 76, flexDirection: 'row', alignItems: 'center', gap: bubble.gap },
});
