import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { HIT, space, type, ui, usePalette } from '../../theme';
import { ChevronRight } from '../../ui/Icons';
import { PillButton } from '../../ui/PillButton';
import { Tap } from '../../ui/Tap';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { HELP, type HelpPage } from './pages';

type Props = { page: HelpPage; visible: boolean; onClose: () => void; onTour: () => void };

/** The questions a person may have about one page. Tapping one opens its answer. */
export function HelpSheet({ visible, onClose, ...rest }: Props) {
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible ? <Questions onClose={onClose} {...rest} /> : null}
    </Modal>
  );
}

function Questions({ page, onClose, onTour }: Omit<Props, 'visible'>) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View style={[styles.sheet, { backgroundColor: p.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <Tap accessibilityRole="button" onPress={onClose} style={styles.close}>
          <Text style={[type.body, { color: p.inkSoft }]}>{t('help.close')}</Text>
        </Tap>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}>
        <Text accessibilityRole="header" style={[type.title, styles.title, { color: p.ink }]}>
          {t(`help.${page}.title`)}
        </Text>
        {HELP[page].asks.map((ask, i) => {
          const on = ask === open;
          return (
            <View key={ask} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.hair }}>
              <Tap
                accessibilityRole="button"
                accessibilityState={{ expanded: on }}
                onPress={() => setOpen(on ? null : ask)}
                style={({ pressed }) => [styles.ask, pressed && styles.pressed]}
              >
                <Text style={[type.body, ui.medium, styles.words, { color: p.ink }]}>{t(`help.${page}.asks.${ask}.q`)}</Text>
                <View style={{ transform: [{ rotate: on ? '-90deg' : '90deg' }] }}>
                  <ChevronRight color={p.inkSoft} />
                </View>
              </Tap>
              {on ? (
                <Text accessibilityLiveRegion="polite" style={[type.callout, styles.answer, { color: p.inkSoft }]}>
                  {t(`help.${page}.asks.${ask}.a`)}
                </Text>
              ) : null}
            </View>
          );
        })}
        <PillButton variant="outline" label={t('help.tour')} onPress={onTour} style={styles.tour} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: { flexDirection: 'row', paddingHorizontal: space.md },
  close: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { marginBottom: space.md },
  ask: { minHeight: HIT, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  words: { flex: 1 },
  answer: { paddingBottom: space.lg, paddingRight: space.xl },
  pressed: { opacity: 0.6 },
  tour: { marginTop: space.xl, alignSelf: 'flex-start' },
});
