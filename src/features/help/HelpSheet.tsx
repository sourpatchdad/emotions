import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { nameOf } from '../../domain/vocabulary';
import { useLang } from '../../i18n/useLang';
import { inBrowser } from '../../storage/where';
import { HIT, space, type, ui, usePalette } from '../../theme';
import { ChevronRight } from '../../ui/Icons';
import { Sheet } from '../../ui/Sheet';
import { Tap } from '../../ui/Tap';

/** In the order a person meets them. The words are in the locale files under `help.asks`. */
export const QUESTIONS = ['find', 'meaning', 'unsure', 'body', 'save', 'when', 'journal', 'patterns', 'share', 'copy', 'keys'] as const;
const HERE = QUESTIONS.filter((q) => q !== 'keys' || inBrowser);

/** How the app works, as questions. Tapping one opens its answer. */
export function HelpSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useLang();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('help.title')}>
      <Questions />
    </Sheet>
  );
}

function Questions() {
  const p = usePalette();
  const { t, lang } = useLang();
  const [open, setOpen] = useState<string | null>(null);
  // Buttons go by the names they carry on their own pages.
  const names = {
    keep: t('checkIn.keep', { name: nameOf('joy', lang) }),
    unsure: t('checkIn.unsure'),
    save: t('checkIn.save'),
    addNote: t('checkIn.addNote'),
    now: t('when.now'),
    allDay: t('context.allDay'),
    journal: t('tabs.journal'),
    patterns: t('tabs.patterns'),
    saveCopy: t('settings.saveCopy'),
    restoreCopy: t('settings.restoreCopy'),
  };
  return (
    <View>
      {HERE.map((q, i) => {
        const on = q === open;
        return (
          <View key={q} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.hair }}>
            <Tap
              accessibilityRole="button"
              accessibilityState={{ expanded: on }}
              onPress={() => setOpen(on ? null : q)}
              style={({ pressed }) => [styles.question, pressed && styles.pressed]}
            >
              <Text style={[type.body, ui.medium, styles.words, { color: p.ink }]}>{t(`help.asks.${q}.q`, names)}</Text>
              <View style={{ transform: [{ rotate: on ? '-90deg' : '90deg' }] }}>
                <ChevronRight color={p.inkSoft} />
              </View>
            </Tap>
            {on ? (
              <Text accessibilityLiveRegion="polite" style={[type.callout, styles.answer, { color: p.inkSoft }]}>
                {t(`help.asks.${q}.a`, names)}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  question: { minHeight: HIT, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  words: { flex: 1 },
  answer: { paddingBottom: space.lg, paddingRight: space.xl },
  pressed: { opacity: 0.6 },
});
