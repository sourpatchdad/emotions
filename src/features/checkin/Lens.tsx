import React, { useImperativeHandle, useLayoutEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { balanced, bubble, space, type, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import type { Segment, WheelWords } from '../wheel/wheelGeometry';

export type LensHandle = { show: (segment: Segment | null) => void };

type Props = {
  ref: React.Ref<LensHandle>;
  onPick: (segment: Segment) => void;
  /** What is picked already. Another word is added to it. */
  picked: ReadonlySet<string>;
  /** Beside the button that takes the word, such as the one that saves. */
  beside?: React.ReactNode;
  /** Called as a word starts and stops being read, so the page can make room for it. */
  onChange: (reading: boolean) => void;
  /** While the page finds room, the word that needs the most stands in, so the next one never moves anything. */
  longest: Segment | null;
  large: boolean;
  /** The buttons stand closer on a narrow phone. */
  narrow: boolean;
  /** The least room there is, in the shortest windows. */
  bare: boolean;
  /** What stands here while no word is being read. */
  children: React.ReactNode;
};

/**
 * Spells out the word at the top of the wheel, level and in full, while the person turns it. It keeps
 * the word to itself, so a turning wheel redraws these lines and nothing else.
 */
export function Lens({ ref, onPick, picked, beside, onChange, longest, large, narrow, bare, children }: Props) {
  const [segment, setSegment] = useState<Segment | null>(null);
  useImperativeHandle(ref, () => ({ show: setSegment }), []);
  const reading = segment !== null;
  // Before it is painted, so no frame shows the word with too little room.
  useLayoutEffect(() => {
    onChange(reading);
    return () => onChange(false);
  }, [reading, onChange]);
  if (!segment) return children;
  return (
    <Offer
      segment={segment}
      says={longest}
      picked={picked}
      onPick={() => {
        setSegment(null);
        onPick(segment);
      }}
      beside={beside}
      large={large}
      narrow={narrow}
      bare={bare}
    />
  );
}

type OfferProps = Pick<Props, 'picked' | 'beside' | 'large' | 'narrow' | 'bare'> & {
  segment: Segment;
  /** Stands in for the word while the page finds room. */
  says?: Segment | null;
  onPick: () => void;
  live?: boolean;
};

/**
 * One word, what it means, and the button that takes it. That button is the filled one: over a word that is
 * not picked, a filled Save would read as if it saved the word.
 */
export function Offer({ segment, says, picked, onPick, beside, large, narrow, bare, live }: OfferProps) {
  const { t } = useTranslation();
  const { name, meaning } = says ?? segment;
  const on = picked.has(segment.id);
  // A family opens on its feelings, so nothing is added yet.
  const label = on ? 'checkIn.takeOut' : picked.size > 0 && segment.ring !== 'family' ? 'checkIn.add' : 'checkIn.choose';
  return (
    <View style={[styles.lens, bare && styles.bare]}>
      <Meaning live={live} name={name} meaning={meaning} large={large} />
      <View style={[styles.buttons, narrow && styles.wider]}>
        <PillButton variant={on ? 'outline' : undefined} style={narrow && bubble.narrow} label={t(label)} accessibilityHint={segment.name} onPress={onPick} />
        {beside}
      </View>
    </View>
  );
}

/** A word and what it means, or the meaning alone under a word that is already named. */
export function Meaning({ name, meaning, live, large = true }: { name?: string; meaning: string; live?: boolean; large?: boolean }) {
  const p = usePalette();
  return (
    <View accessibilityLiveRegion={live ? 'polite' : 'none'} style={styles.meaning}>
      {name ? <Text style={[type.headline, balanced, { color: p.ink }]}>{name}</Text> : null}
      {meaning ? (
        <Text style={[large ? type.callout : type.footnote, balanced, { color: p.inkSoft }]} textBreakStrategy="balanced">
          {meaning}
        </Text>
      ) : null}
    </View>
  );
}

const longestIn = new WeakMap<WheelWords, Segment>();
/** The word on the wheel whose meaning takes the most lines. */
export function longestWord(words: WheelWords): Segment {
  const known = longestIn.get(words);
  if (known) return known;
  const all = [...words.family, ...words.feeling, ...words.body];
  const found = all.reduce((a, b) => (b.meaning.length > a.meaning.length ? b : a));
  longestIn.set(words, found);
  return found;
}

const styles = StyleSheet.create({
  lens: { alignItems: 'center', gap: space.sm },
  bare: { gap: space.xs },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  /** Out into the margins of the words, so two buttons fit on one line. */
  wider: { marginHorizontal: -space.md },
  meaning: { alignItems: 'center', maxWidth: 420 },
});
