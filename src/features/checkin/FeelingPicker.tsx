import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import EmotionWheel, { buildSegments, getRingLayout, wheelLayout, type SegmentData } from '../wheel/EmotionWheel';
import { getEmotions } from '../../domain/vocabulary/lookup';
import type { EntryRecord } from '../../storage/types';
import type { Language } from '../../i18n';
import type { Direction, Ring, Selections } from '../../domain/types';
import { HIT, space, type, ui, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { DirectionToggle } from './DirectionToggle';
import { PathChips } from './PathChips';
import { EMPTY, ORDER, clearFrom, entryFrom, pick, segFor, selectionsFrom, stageFor, wheelA11y } from '../wheel/wheelSelection';
import { Tap } from '../../ui/Tap';

type Props = {
  visible: boolean;
  /** The feeling being changed, or null to add one. */
  entry: EntryRecord | null;
  onCancel: () => void;
  onPick: (entry: EntryRecord) => void;
};

/** The wheel on its own, to change one feeling of a saved check-in or add one to it. */
export function FeelingPicker({ visible, onCancel, ...rest }: Props) {
  const reduceMotion = useReduceMotion();
  return (
    // Full screen, not a page sheet: dragging the wheel must never pull the sheet away.
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : 'slide'}
      presentationStyle="fullScreen"
      onRequestClose={onCancel}
    >
      {/* Mounted per opening, so the wheel always starts from the feeling it was opened on. */}
      {visible ? <Picker onCancel={onCancel} {...rest} /> : null}
    </Modal>
  );
}

function Picker({ entry, onCancel, onPick }: Omit<Props, 'visible'>) {
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const lang = (i18n.language?.slice(0, 2) === 'es' ? 'es' : 'en') as Language;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const emotions = useMemo(() => getEmotions(lang), [lang]);
  const built = useMemo(() => buildSegments(emotions), [emotions]);

  const [direction, setDirection] = useState<Direction>('inside-out');
  const [selections, setSelections] = useState<Selections>(() => selectionsFrom(built, entry));
  const [hover, setHover] = useState<SegmentData | null>(null);

  const stage = stageFor(direction, selections);
  const picked = entryFrom(built, selections);
  const available = height - insets.top - insets.bottom - HIT;
  const layout = wheelLayout(width, available);
  const compact = available - layout.height < 300;
  // The finished wheel draws in, and the paper it leaves goes to the panel.
  const freed = picked ? layout.height - getRingLayout('done', direction).symptom[1] * layout.scale - space.sm : 0;

  const latest = [...ORDER[direction]].reverse().find((ring) => selections[ring] != null);
  const focus = hover ?? (picked ? segFor(built, 'nuance', selections) : latest ? segFor(built, latest, selections) : null);
  const idle = direction === 'inside-out' ? 'insideOut' : 'outsideIn';
  const next = stage === 'nuance' ? 'nextNuance' : stage === 'symptom' ? 'nextSymptomPast' : 'nextCore';

  const select = (change: (s: Selections) => Selections) => {
    setSelections(change);
    setHover(null);
  };
  const clear = (ring: Ring) => select((s) => clearFrom(direction, s, ring));

  const use = picked ? (
    <PillButton label={t('detail.useFeeling')} onPress={() => onPick(picked)} style={compact ? styles.useFirst : styles.use} />
  ) : null;

  return (
    <View style={[styles.screen, { backgroundColor: p.bg, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={[styles.inner, { marginBottom: -freed }]}>
        <Tap accessibilityRole="button" onPress={onCancel} style={styles.cancel} hitSlop={4}>
          <Text style={[type.body, { color: p.inkSoft }]}>{t('detail.cancel')}</Text>
        </Tap>
        <View style={styles.toggle}>
          <DirectionToggle
            value={direction}
            onChange={(d) => {
              setDirection(d);
              select(() => EMPTY);
            }}
          />
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={[styles.panel, compact && styles.compactPanel]}>
          <Text
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={[focus ? type.display : type.prompt, styles.centered, { color: p.ink }]}
            numberOfLines={3}
            textBreakStrategy="balanced"
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {focus ? focus.name : t(`prompt.${idle}TitlePast`)}
          </Text>
          {/* On a small phone the button comes before what can scroll. */}
          {picked && compact ? use : null}
          {!picked || !compact ? (
            <Text style={[type.callout, styles.centered, styles.line, { color: p.inkSoft }]} textBreakStrategy="balanced">
              {focus ? focus.blurb : t(`prompt.${idle}Hint`)}
            </Text>
          ) : null}
          <PathChips built={built} direction={direction} selections={selections} compact={compact} onClear={clear}>
            <Tap
              accessibilityRole="button"
              onPress={() => select(() => EMPTY)}
              hitSlop={8}
              style={({ pressed }) => [styles.startOver, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Text style={[type.footnote, ui.medium, { color: p.inkSoft }]}>{t('checkIn.startOver')}</Text>
            </Tap>
          </PathChips>
          {picked ? (
            compact ? null : use
          ) : focus ? (
            <Text style={[type.footnote, styles.centered, styles.line, { color: p.inkSoft }]}>{t(`prompt.${next}`)}</Text>
          ) : null}
        </ScrollView>
      </View>
      <View style={{ height: layout.height }}>
        <EmotionWheel
          emotions={emotions}
          palette={p}
          layout={layout}
          direction={direction}
          selections={selections}
          stage={stage}
          onPick={(ring, seg) => select((s) => pick(built, s, ring, seg))}
          onDeselect={clear}
          onHover={(_, seg) => setHover(seg)}
          a11y={wheelA11y(t, built, direction)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  inner: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', zIndex: 1 },
  flex: { flex: 1 },
  cancel: { minHeight: HIT, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: space.md + space.sm },
  toggle: { paddingHorizontal: space.lg },
  panel: { flexGrow: 1, paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.sm },
  compactPanel: { paddingTop: space.sm },
  centered: { textAlign: 'center' },
  line: { marginTop: space.sm, maxWidth: 312, alignSelf: 'center' },
  startOver: { minHeight: 32, justifyContent: 'center', paddingHorizontal: space.sm },
  use: { marginTop: space.lg, alignSelf: 'center' },
  useFirst: { marginTop: space.sm, marginBottom: space.xs, alignSelf: 'center' },
});
