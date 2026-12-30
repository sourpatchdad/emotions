import React, { useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { upperFirst, useLang } from '../../i18n/useLang';
import { figures, space, type, usePalette } from '../../theme';
import { EntryPainting } from './EntryPainting';

/** Large for one or two names, and a step down as more of them share the page. */
const sizeFor = (n: number) => (n <= 2 ? type.page : n === 3 ? type.display : type.title);

const PICTURE = 326;

/** A saved check-in to read, as a page of a journal: its painting, then its words. Nothing here changes by touching it. */
export function EntryPage({ checkIn: c, children }: { checkIn: CheckIn; children?: React.ReactNode }) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const { width } = useWindowDimensions();
  const at = useMemo(() => new Date(c.createdAt), [c.createdAt]);
  const feelings = feelingsOf(c);
  const sensations = sensationsOf(c).map((id) => nameOf(id, lang)).join(', ');
  const day = upperFirst(new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }).format(at), locale);
  const time = c.allDay ? t('context.allDay') : new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(at);
  const names = feelings.length > 0 ? feelings.map((id) => nameOf(id, lang)) : [sensations || (c.what ? '' : t('entry.note'))].filter(Boolean);

  return (
    <View style={styles.page}>
      <View style={styles.picture}>
        <EntryPainting checkIn={c} width={Math.min(width - space.xl * 2, PICTURE)} shape="dome" />
      </View>
      <View style={styles.head}>
        <View>
          {names.map((name) => (
            <Text key={name} accessibilityRole="header" style={[sizeFor(feelings.length), { color: p.ink }]}>
              {name}
            </Text>
          ))}
        </View>
        {feelings.length > 0 && sensations ? <Text style={[type.body, { color: p.ink }]}>{sensations}</Text> : null}
        <Text style={[type.callout, figures, { color: p.inkSoft }]}>{`${day}, ${time}`}</Text>
      </View>
      {c.what ? <Text style={[type.note, { color: p.ink }]}>{c.what}</Text> : null}
      {c.who || c.where ? (
        <View style={styles.around}>
          {([['context.whoShort', c.who], ['context.whereShort', c.where]] as const).map(([label, value]) =>
            value ? (
              <View key={label} style={styles.line}>
                <Text style={[type.callout, styles.label, { color: p.inkSoft }]}>{t(label)}</Text>
                <Text style={[type.callout, styles.value, { color: p.ink }]}>{value}</Text>
              </View>
            ) : null,
          )}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl },
  picture: { alignItems: 'center', marginTop: space.xs, marginBottom: -space.sm },
  head: { gap: space.sm },
  around: { gap: space.xs },
  line: { flexDirection: 'row', gap: space.md },
  label: { minWidth: 56 },
  value: { flex: 1 },
});
