import React from 'react';
import { StyleSheet, View } from 'react-native';
import { feelingEntry, type CheckIn } from '../../domain/checkIn';
import { useLang } from '../../i18n/useLang';
import { radius, space, usePalette } from '../../theme';
import { Swap } from '../../ui/Swap';
import { faintColor } from '../../ui/dayColor';
import { EntryPainting } from '../journal/EntryPainting';
import { Blend } from '../journal/EntryRow';
import { feelingColor } from '../wheel/wheelColors';
import { dayPartOf, tally } from './patterns';

/** A section like those of the journal: faint in the colors of its feelings, with a painting of them rising from its corner. */
export function Section({ feelings, of, tall, children }: { /** As tall as what stands beside it. */ tall?: boolean; /** The ones that came up most. */ feelings: readonly string[]; of: readonly CheckIn[]; children: React.ReactNode }) {
  const p = usePalette();
  const { lang } = useLang();
  const colors = [...new Set(feelings.flatMap((id) => feelingColor(id) ?? []))].map((color) => faintColor(color, p));
  // The painting has the hour that comes up most.
  const usual = tally(of, (c) => [dayPartOf(c)], lang)[0]?.[0];
  const like = of.find((c) => dayPartOf(c) === usual);
  const scene = like && feelings.length > 0 ? { id: `pattern-${feelings[0]}`, createdAt: like.createdAt, allDay: like.allDay, entries: feelings.map(feelingEntry) } : null;
  const end = colors.at(-1) ?? p.surface;
  return (
    <View style={[styles.section, tall && { flexGrow: 1, justifyContent: 'space-between' }]}>
      <Swap ground fill id={[p.scheme, ...feelings, scene?.createdAt].join()} style={StyleSheet.absoluteFill}>
        <View style={[styles.ground, { backgroundColor: end }]}>
          {colors.length > 1 ? <Blend colors={colors} /> : null}
          {scene ? (
            <View style={styles.scene}>
              <EntryPainting checkIn={scene} shape="edge" section={end} />
            </View>
          ) : null}
        </View>
      </Swap>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginHorizontal: space.sm, marginVertical: 10, paddingHorizontal: space.md, paddingTop: space.sm, borderRadius: radius.card, overflow: 'hidden' },
  ground: { flexGrow: 1 },
  // Larger than in the journal, where it stands behind a line or two.
  scene: { ...StyleSheet.absoluteFill, transform: [{ scale: 1.4 }], transformOrigin: 'bottom right' },
});
