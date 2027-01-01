import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { News, useAnnounced } from '../../ui/News';
import { AREAS, FAMILIES, SENSATIONS, feelingsIn, mayBeUrgent, meaningOf, nameOf, searchWords, suggestedFeelings, type Family } from '../../domain/vocabulary';
import { MAX_NOTE } from '../../domain/checkIn';
import { useLang } from '../../i18n/useLang';
import { HIT, bubble, space, type, ui, usePalette } from '../../theme';
import { ChoicePill } from '../../ui/ChoicePill';
import { CheckIcon, ChevronRight } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { SearchField } from '../../ui/SearchField';
import { SegmentToggle } from '../../ui/SegmentToggle';
import { Sheet } from '../../ui/Sheet';
import { Tap } from '../../ui/Tap';
import { feelingColor } from '../wheel/wheelColors';
import { Glide } from '../../ui/Glide';
import { Swap } from '../../ui/Swap';
import { Unfold } from '../../ui/Unfold';
import { UrgentHelp } from '../../ui/UrgentHelp';

type Side = 'feelings' | 'body';

type Props = {
  visible: boolean;
  feelings: readonly string[];
  sensations: readonly string[];
  /** Feelings from recent check-ins, newest first. */
  recent?: readonly string[];
  onFeeling: (id: string) => void;
  onSensation: (id: string) => void;
  /** Why the last tap added nothing. */
  full?: string | null;
  /**
   * Gets a way to the feelings that may fit, while the page shows the body, and what is typed in the
   * search, to put in a note if the person asks for it. The page itself forgets it.
   */
  footer: React.ReactNode | ((seeFits: (() => void) | undefined, words: string) => React.ReactNode);
  closeLabel?: string;
  title?: string;
  onClose: () => void;
  onGone?: () => void;
};

/**
 * Every word as a list, for when the wheel is not the place to start: by what it is like, by what
 * the body is doing, or by searching. It offers and never answers.
 */
export function WordFinder({ visible, title, closeLabel, footer, onClose, onGone, ...rest }: Props) {
  const { t } = useLang();
  const [side, setSide] = useState<Side>('feelings');
  const [query, setQuery] = useState('');
  const [was, setWas] = useState(visible);
  if (was !== visible) {
    setWas(visible);
    setQuery('');
    if (visible) setSide('feelings');
  }
  const seeFits = side === 'body' && rest.sensations.length > 0 ? () => setSide('feelings') : undefined;
  return (
    <Sheet visible={visible} part={side} onClose={onClose} onGone={onGone} title={title ?? t('finder.title')} closeLabel={closeLabel ?? t('context.close')} footer={typeof footer === 'function' ? footer(seeFits, mayBeUrgent(query) ? '' : query.trim()) : footer}>
      <Finder {...rest} query={query} onQuery={setQuery} side={side} onSide={setSide} />
    </Sheet>
  );
}

function Finder({ feelings, sensations, recent = [], onFeeling, onSensation, full, query, onQuery, side, onSide }: Omit<Props, 'visible' | 'title' | 'closeLabel' | 'footer' | 'onClose' | 'onGone'> & { query: string; onQuery: (query: string) => void; side: Side; onSide: (side: Side) => void }) {
  const p = usePalette();
  const { t, lang } = useLang();
  const [open, setOpen] = useState<string | null>(null);
  // Matches for such a sentence could be painfully wrong, so the full lists stay instead.
  const urgent = mayBeUrgent(query);
  useAnnounced(urgent ? `${t('common.urgentHelp')} ${t('common.crisisLine')}` : '');
  const found = useMemo(() => searchWords(query, lang), [query, lang]);
  const fits = useMemo(() => suggestedFeelings(sensations), [sensations]);

  const feeling = (id: string) => (
    <WordRow key={id} name={nameOf(id, lang)} meaning={meaningOf(id, lang)} color={feelingColor(id)} on={feelings.includes(id)} onPress={() => onFeeling(id)} />
  );
  const sensation = (id: string) => (
    <WordRow key={id} name={nameOf(id, lang)} meaning={meaningOf(id, lang)} on={sensations.includes(id)} onPress={() => onSensation(id)} />
  );
  const broadWord = (f: Family) => (
    <WordRow key={f.id} name={t('checkIn.keep', { name: f.name[lang] })} color={feelingColor(f.id)} on={feelings.includes(f.id)} onPress={() => onFeeling(f.id)} />
  );
  const heading = (text: string) => (
    <Text accessibilityRole="header" aria-level={2} style={[type.headline, styles.heading, { color: p.ink }]}>
      {text}
    </Text>
  );

  const offered =
    fits.length > 0 ? (
      <View>
        {heading(t('finder.fits'))}
        <Text style={[type.footnote, styles.aside, { color: p.inkSoft }]}>{t('finder.fitsNote')}</Text>
        {fits.map((f) => feeling(f.id))}
      </View>
    ) : null;

  return (
    <View style={styles.page}>
      <SearchField value={query} onChange={onQuery} placeholder={t('finder.search')} clearLabel={t('finder.clearSearch')} max={MAX_NOTE} />
      <Unfold open={!!full} gap={space.lg}>
        <News style={[type.callout, { color: p.ink }]}>{full ?? ''}</News>
      </Unfold>
      {urgent ? (
        <View accessibilityLiveRegion="polite">
          <UrgentHelp />
        </View>
      ) : null}
      <Swap id={query.trim() && !urgent ? 'found' : side}>
      {query.trim() && !urgent ? (
        <View accessibilityLiveRegion="polite">
          {found.families.length + found.feelings.length + found.sensations.length === 0 ? (
            <Text style={[type.callout, { color: p.inkSoft }]}>{t('finder.none')}</Text>
          ) : null}
          {found.families.map((f) => broadWord(f))}
          {found.feelings.map((f) => feeling(f.id))}
          {found.sensations.length > 0 ? heading(t('finder.sensations')) : null}
          {found.sensations.map((s) => sensation(s.id))}
        </View>
      ) : (
        <View style={styles.page}>
          <SegmentToggle
            palette={p}
            label={t('finder.title')}
            options={[
              { key: 'feelings', label: t('finder.feelings') },
              { key: 'body', label: t('finder.sensations') },
            ]}
            value={side}
            onChange={onSide}
          />
          {side === 'feelings' ? (
            <>
              {offered}
              {recent.length > 0 && !offered ? (
                <View>
                  {heading(t('finder.recent'))}
                  <View style={styles.chips}>
                    {recent.map((id) => (
                      <ChoicePill key={id} label={nameOf(id, lang)} dot={feelingColor(id) ?? undefined} selected={feelings.includes(id)} onPress={() => onFeeling(id)} />
                    ))}
                  </View>
                </View>
              ) : null}
              <View>
                {heading(offered ? t('finder.somethingElse') : t('finder.like'))}
                {FAMILIES.map((f) => (
                  <View key={f.id}>
                    <Tap
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open === f.id }}
                      onPress={() => setOpen(open === f.id ? null : f.id)}
                      style={({ pressed }) => [styles.row, { borderTopColor: p.hair }, pressed && styles.pressed]}
                    >
                      <View style={[styles.dot, { backgroundColor: feelingColor(f.id) ?? p.inkFaint }]} />
                      <View style={styles.words}>
                        <Text style={[type.body, { color: p.ink }]}>{f.meaning[lang]}</Text>
                        <Text style={[type.footnote, { color: p.inkSoft }]}>{f.name[lang]}</Text>
                      </View>
                      <View style={{ transform: [{ rotate: open === f.id ? '-90deg' : '90deg' }] }}>
                        <ChevronRight color={p.inkSoft} />
                      </View>
                    </Tap>
                    <Unfold open={open === f.id}>
                      <View style={styles.inside}>
                        {feelingsIn(f.id).map((x) => feeling(x.id))}
                        {broadWord(f)}
                      </View>
                    </Unfold>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <>
              <View>
                {heading(t('finder.body'))}
                {AREAS.map((a) => (
                  <View key={a.id} style={styles.area}>
                    <Text style={[type.footnote, { color: p.inkSoft }]}>{a.name[lang]}</Text>
                    <View style={styles.chips}>
                      {SENSATIONS.filter((s) => s.area === a.id).map((s) => (
                        <ChoicePill key={s.id} label={s.name[lang]} accessibilityHint={s.meaning[lang]} selected={sensations.includes(s.id)} onPress={() => onSensation(s.id)} />
                      ))}
                    </View>
                  </View>
                ))}
              </View>
              {offered}
            </>
          )}
        </View>
      )}
      </Swap>
    </View>
  );
}

type RowProps = { name: string; meaning?: string | null; color?: string | null; on: boolean; onPress: () => void };

function WordRow({ name, meaning, color, on, onPress }: RowProps) {
  const p = usePalette();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={meaning ? `${name}. ${meaning}` : name}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderTopColor: p.hair }, pressed && styles.pressed]}
    >
      {color === undefined ? null : <View style={[styles.dot, { backgroundColor: color ?? p.inkFaint }]} />}
      <View style={styles.words}>
        <Text style={[type.body, on ? ui.strong : ui.medium, { color: p.ink }]}>{name}</Text>
        {meaning ? <Text style={[type.callout, { color: p.inkSoft }]}>{meaning}</Text> : null}
      </View>
      <Swap id={on ? 'on' : 'off'} style={styles.check}>{on ? <CheckIcon size={18} color={p.ink} /> : null}</Swap>
    </Tap>
  );
}

/** What is chosen so far as one line, and the way on. */
export function FinderFooter({ chosen, pills, primary, onPrimary, disabled, secondary, onSecondary, fits, onFits }: { chosen: string; /** The same, where each can be taken back. */ pills?: React.ReactNode; fits?: string; onFits?: () => void; primary: string; onPrimary: () => void; disabled?: boolean; secondary?: string; onSecondary?: () => void }) {
  const p = usePalette();
  const id = `${primary}|${fits ?? ''}|${secondary ?? ''}`;
  return (
    <>
      {pills}
      <Unfold open={!!chosen} gap={space.sm}>
        <Text numberOfLines={2} accessibilityLiveRegion="polite" style={[type.callout, ui.medium, styles.chosen, { color: p.ink }]}>
          {chosen}
        </Text>
      </Unfold>
      <Glide id={id}>
      <Swap id={id}>
      <View style={styles.buttons}>
        <PillButton label={primary} onPress={onPrimary} disabled={disabled} />
        {fits && onFits ? <PillButton variant="outline" label={fits} onPress={onFits} /> : null}
        {secondary && onSecondary ? <PillButton variant="outline" label={secondary} onPress={onSecondary} /> : null}
      </View>
      </Swap>
      </Glide>
    </>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg },
  heading: { marginTop: space.sm, marginBottom: space.xs },
  aside: { marginBottom: space.sm },
  row: { minHeight: HIT, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  pressed: { opacity: 0.6 },
  words: { flex: 1 },
  check: { width: 18 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  inside: { paddingLeft: space.xl },
  area: { gap: space.sm, marginBottom: space.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap },
  chosen: { textAlign: 'center' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
});
