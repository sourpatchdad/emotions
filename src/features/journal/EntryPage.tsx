import React, { useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { upperFirst, useLang } from '../../i18n/useLang';
import { figures, radius, space, type, usePalette } from '../../theme';
import { EntryPainting } from './EntryPainting';

/** Large for one or two names, and a step down as more of them share the page. */
const sizeFor = (n: number) => (n <= 2 ? type.page : n === 3 ? type.display : type.title);

const PICTURE = 326;
/** Room for the longest label at the usual text size. */
const LABEL = 104;

/** A saved check-in to read, as a page of a journal: its painting, then its words. Nothing here changes by touching it. */
export function EntryPage({ checkIn: c, children }: { checkIn: CheckIn; children?: React.ReactNode }) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const { width, fontScale } = useWindowDimensions();
  const at = useMemo(() => new Date(c.createdAt), [c.createdAt]);
  const feelings = feelingsOf(c);
  const sensations = sensationsOf(c).map((id) => nameOf(id, lang)).join(', ');
  const day = upperFirst(new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }).format(at), locale);
  const time = c.allDay ? t('context.allDay') : new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(at);
  const names = feelings.length > 0 ? feelings.map((id) => nameOf(id, lang)) : [sensations || (c.what ? '' : t('entry.note'))].filter(Boolean);

  // Only what was saved has a line.
  const saved = (
    [
      [t('finder.sensations'), feelings.length > 0 ? sensations : ''],
      [t('context.whereShort'), c.where],
      [t('entry.whoWith'), c.who],
    ] as const
  ).filter(([, value]) => value);
  const rule = [styles.rule, { borderTopColor: p.hair }];

  return (
    <View style={styles.page}>
      <View style={styles.picture}>
        <EntryPainting checkIn={c} width={Math.min(width - space.xl * 2, PICTURE)} shape="dome" />
      </View>
      <View style={styles.head}>
        {names.length > 0 ? (
          <Text accessibilityRole="header" style={[sizeFor(feelings.length), { color: p.ink }]}>
            {names.join(', ')}
          </Text>
        ) : null}
        <Text style={[type.callout, figures, { color: p.inkSoft }]}>{`${day}, ${time}`}</Text>
      </View>
      {c.what ? (
        <View style={[styles.note, { backgroundColor: p.surface }]}>
          <Text style={[type.note, { color: p.ink }]}>{c.what}</Text>
        </View>
      ) : null}
      {saved.length > 0 ? (
        <View>
          {saved.map(([label, value], i) => (
            // The shade of the note already parts it from the first line.
            <View key={label} style={[(i > 0 || !c.what) && rule, styles.line]}>
              <Text style={[type.callout, { width: LABEL * Math.min(Math.max(fontScale, 1), 1.5), color: p.inkSoft }]}>{label}</Text>
              <Text style={[type.callout, styles.value, { color: p.ink }]}>{value}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {children ? <View style={[rule, styles.part]}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg },
  picture: { alignItems: 'center', marginTop: space.xs },
  head: { gap: 2 },
  // Its words stay in line with the rest of the page, and the shade reaches past them.
  note: { marginHorizontal: -space.md, padding: space.md, borderRadius: radius.card },
  // A thin line over each part, so what was around it and the way on do not run together.
  rule: { borderTopWidth: 1 },
  part: { paddingTop: space.lg },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingVertical: space.sm, gap: space.md },
  value: { flex: 1 },
});
