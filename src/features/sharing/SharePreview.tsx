import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useLang } from '../../i18n/useLang';
import { figures, HIT, radius, space, type, usePalette } from '../../theme';
import { ChevronLeft, ChevronRight } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { Tap } from '../../ui/Tap';
import type { ReportFile } from './reportFile';

/** Lines drawn before the person asks for the rest. */
const LINES = 200;

/** The words that will go, as they will go. */
export function TextPreview({ text }: { text: string }) {
  const p = usePalette();
  const { t } = useLang();
  const [whole, setWhole] = useState(false);
  const lines = text.split('\n');
  const long = !whole && lines.length > LINES;
  return (
    <View style={[styles.text, { backgroundColor: p.surface }]}>
      <Text style={[type.callout, { color: p.ink }]}>{long ? lines.slice(0, LINES).join('\n') : text}</Text>
      {long ? <PillButton variant="outline" label={t('shareSheet.showRest')} onPress={() => setWhole(true)} style={styles.rest} /> : null}
    </View>
  );
}

/** Every page of the file that will go, one at a time. */
export function FilePreview({ file }: { file: ReportFile }) {
  const p = usePalette();
  const { t } = useLang();
  const [i, setI] = useState(0);
  const last = file.pages.length - 1;
  const turn = (key: 'previousPage' | 'nextPage', to: number, icon: React.ReactNode) => {
    const off = to < 0 || to > last;
    return (
      <Tap
        accessibilityRole="button"
        accessibilityLabel={t(`shareSheet.${key}`)}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={() => setI(to)}
        style={({ pressed }) => [styles.turn, { opacity: off ? 0.4 : pressed ? 0.6 : 1 }]}
      >
        {icon}
      </Tap>
    );
  };
  return (
    <View>
      {last > 0 ? (
        <View style={styles.pages}>
          {turn('previousPage', i - 1, <ChevronLeft size={18} color={p.ink} />)}
          <Text accessibilityLiveRegion="polite" style={[type.footnote, figures, { color: p.inkSoft }]}>
            {t('share.page', { page: i + 1, pages: last + 1 })}
          </Text>
          {turn('nextPage', i + 1, <ChevronRight size={18} color={p.ink} />)}
        </View>
      ) : null}
      <Image
        source={{ uri: file.pages[i].uri }}
        accessibilityLabel={file.pages[i].words}
        resizeMode="contain"
        style={[styles.page, { aspectRatio: file.ratio, borderColor: p.hair }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  text: { borderRadius: radius.cell, padding: space.lg, gap: space.md },
  rest: { alignSelf: 'center' },
  pages: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  turn: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' },
  page: { width: '100%', borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: radius.cell },
});
