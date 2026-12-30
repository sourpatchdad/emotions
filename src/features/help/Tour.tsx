import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { readSetting, writeSetting } from '../../settings/store';
import { figures, HIT, radius, space, type, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import { HelpButton } from './HelpButton';
import { HelpSheet } from './HelpSheet';
import { ENDS_AT, HELP, POINTS_AT, type HelpPage } from './pages';

type Target = React.ComponentRef<typeof View>;
type Box = { x: number; y: number; w: number; h: number };

/** The page settles, and a sheet finishes sliding in, before anything is pointed at. */
const SETTLE_MS = 600;
const PAD = 6;
const seenKey = (page: HelpPage) => `help.${page}`;

/**
 * One page's help: a short tutorial the first time the page opens, and a question button after that.
 * Put `at('name')` on the views it points at, `button` in the title row, and `layer` last on the page.
 */
export function useHelp(page: HelpPage, ready = true) {
  const targets = useRef(new Map<string, Target>());
  const refs = useRef(new Map<string, (node: Target | null) => void>());
  const at = useCallback((name: string) => {
    let ref = refs.current.get(name);
    if (!ref) {
      ref = (node) => void (node ? targets.current.set(name, node) : targets.current.delete(name));
      refs.current.set(name, ref);
    }
    return ref;
  }, []);
  const [asking, setAsking] = useState(false);
  const [steps, setSteps] = useState<string[] | null>(null);

  // A page can be without some of its parts, such as before the first check-in.
  const start = useCallback(() => {
    const here = HELP[page].steps.filter((s) => targets.current.has(POINTS_AT[s] ?? s));
    if (here.length > 0) setSteps(here);
    return here.length > 0;
  }, [page]);

  useEffect(() => {
    if (!ready || readSetting(seenKey(page))) return;
    const timer = setTimeout(start, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [page, ready, start]);

  const end = useCallback(() => {
    writeSetting(seenKey(page), '1');
    setSteps(null);
  }, [page]);

  return {
    at,
    button: <HelpButton onPress={() => setAsking(true)} />,
    layer: (
      <>
        {steps ? <Tour page={page} steps={steps} targets={targets.current} onEnd={end} /> : null}
        <HelpSheet
          page={page}
          visible={asking}
          onClose={() => setAsking(false)}
          onTour={() => {
            setAsking(false);
            start();
          }}
        />
      </>
    ),
  };
}

type TourProps = { page: HelpPage; steps: string[]; targets: Map<string, Target>; onEnd: () => void };

/** Dims the page around one part of it at a time and says what that part does. */
function Tour({ page, steps, targets, onEnd }: TourProps) {
  const p = usePalette();
  const { t } = useTranslation();
  const root = useRef<Target>(null);
  const [i, setI] = useState(0);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [cardH, setCardH] = useState(0);
  const step = steps[i];
  const last = i === steps.length - 1;

  useEffect(() => {
    let current = true;
    root.current?.measureInWindow((rx, ry, rw, rh) => {
      const point = (floor: number) => targets.get(POINTS_AT[step] ?? step)?.measureInWindow((x, y, w, h) => {
        if (!current) return;
        // Only the part that is on the page.
        const left = Math.max(0, x - rx - PAD);
        const top = Math.max(0, y - ry - PAD);
        const right = Math.min(rw, x - rx + w + PAD);
        const bottom = Math.min(floor, y - ry + h + PAD);
        setBox(right > left && bottom > top ? { x: left, y: top, w: right - left, h: bottom - top } : null);
      });
      const under = targets.get(ENDS_AT[step]);
      if (under) under.measureInWindow((_x, y) => point(y - ry));
      else point(rh);
    });
    return () => {
      current = false;
    };
  }, [step, size, targets]);

  // The words go on whichever side of the part has more room.
  const below = !!box && !!size && size.h - box.y - box.h >= box.y;
  const beside = !box || !size ? Infinity : below ? box.y + box.h + space.sm : box.y - space.sm - cardH;
  // On a small phone the card may cover a little of the part, but it is never cut off itself.
  const top = size ? Math.max(space.sm, Math.min(beside, size.h - cardH - space.sm)) : 0;

  return (
    <View
      ref={root}
      collapsable={false}
      accessibilityViewIsModal
      onLayout={({ nativeEvent: { layout } }) => setSize({ w: layout.width, h: layout.height })}
      style={styles.layer}
    >
      {/* Takes the touches, so nothing under it is picked by accident. */}
      <Pressable accessible={false} style={StyleSheet.absoluteFill}>
        {size ? (
          <Svg width={size.w} height={size.h}>
            <Path d={`M0 0H${size.w}V${size.h}H0Z${box ? hole(box) : ''}`} fill={p.scrim} fillRule="evenodd" />
          </Svg>
        ) : null}
      </Pressable>
      <View
        onLayout={({ nativeEvent: { layout } }) => setCardH(layout.height)}
        // Hidden until it knows its own height, so it does not jump into place.
        style={[styles.card, { top, opacity: cardH ? 1 : 0, backgroundColor: p.bg, borderColor: p.hair }]}
      >
        <View accessible accessibilityLiveRegion="polite" style={styles.words}>
          <Text style={[type.headline, { color: p.ink }]}>{t(`help.${page}.steps.${step}.title`)}</Text>
          <Text style={[type.callout, { color: p.inkSoft }]}>{t(`help.${page}.steps.${step}.text`)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={[type.footnote, figures, styles.count, { color: p.inkSoft }]}>
            {t('help.step', { step: i + 1, steps: steps.length })}
          </Text>
          {last ? null : (
            <Pressable accessibilityRole="button" onPress={onEnd} style={styles.skip}>
              <Text style={[type.callout, { color: p.inkSoft }]}>{t('help.skip')}</Text>
            </Pressable>
          )}
          <PillButton label={t(last ? 'help.done' : 'help.next')} onPress={last ? onEnd : () => setI(i + 1)} />
        </View>
      </View>
    </View>
  );
}

function hole({ x, y, w, h }: Box): string {
  const r = Math.min(radius.cell, w / 2, h / 2);
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 10 },
  card: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    maxWidth: 480,
    marginHorizontal: 'auto',
    borderWidth: 1.5,
    borderRadius: radius.cell,
    padding: space.lg,
    gap: space.md,
  },
  words: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  count: { flex: 1 },
  skip: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
});
