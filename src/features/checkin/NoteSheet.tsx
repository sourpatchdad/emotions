import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { RecentContext } from '../../domain/recentContext';
import type { When } from '../../domain/when';
import { inBrowser } from '../../storage/where';
import { space, type, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import { Sheet } from '../../ui/Sheet';
import { ContextFields, type ContextText } from '../../ui/entry/ContextFields';
import { WhenField } from '../../ui/entry/WhenField';

type Props = {
  visible: boolean;
  /** What the note is about: each feeling, in its color, or null for a note alone. */
  feelings: { name: string; color: string | null }[];
  sensations: string[];
  when: When | null;
  onWhen: (when: When) => void;
  text: ContextText;
  onText: (key: keyof ContextText, text: string) => void;
  recent: RecentContext;
  canSave: boolean;
  saveLabel: string;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: () => void;
};

/** One, two or more names. */
const NAME = [type.page, type.title, type.headline];

/** A page for what happened, who and where. */
export function NoteSheet({ visible, feelings, sensations, when, onWhen, text, onText, recent, canSave, saveLabel, saving, error, onClose, onSave }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const face = NAME[Math.min(feelings.length, 3) - 1] ?? type.title;
  const names = feelings.map((f) => f.name);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      label={(names.length > 0 ? names : sensations).join(', ') || t('context.title')}
      closeLabel={t('context.close')}
      busy={saving}
      colors={feelings.flatMap((f) => f.color ?? [])}
      footer={
        <>
          {error ? (
            <Text accessibilityLiveRegion="polite" style={[type.callout, { color: p.danger }]}>
              {error}
            </Text>
          ) : null}
          <PillButton label={saveLabel} onPress={onSave} disabled={saving || !canSave} />
        </>
      }
    >
      <View style={styles.head}>
        {(names.length > 0 ? names : sensations.length > 0 ? [] : [t('context.title')]).map((name) => (
          <Text key={name} accessibilityRole="header" style={[face, { color: p.ink }]}>
            {name}
          </Text>
        ))}
      </View>
      {sensations.length > 0 ? (
        <Text style={[feelings.length > 0 ? type.callout : type.title, styles.body, { color: p.ink }]}>{sensations.join(', ')}</Text>
      ) : null}
      <View style={styles.when}>
        <WhenField value={when} onChange={onWhen} disabled={saving} centered />
      </View>
      <ContextFields value={text} onChange={onText} editable={!saving} recent={recent} />
      <Text style={[type.footnote, styles.privacy, { color: p.inkSoft }]}>
        {t(inBrowser ? 'context.privacyBrowser' : 'context.privacyDevice')}
      </Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.lg },
  body: { textAlign: 'center', marginTop: space.xs },
  when: { marginTop: space.lg, marginBottom: space.xl },
  privacy: { marginTop: space.xl },
});
