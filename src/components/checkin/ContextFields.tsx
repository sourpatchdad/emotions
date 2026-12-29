import React, { useRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { HIT, bubble, radius, space, type, ui, usePalette } from '../../theme';
import { DictateButton } from './DictateButton';
import { ChoicePill } from '../ui/ChoicePill';
import { sameText, type RecentContext } from './recentContext';

export type ContextText = { who: string; what: string; where: string };

const NOTE_MAX = 500;

type Props = {
  value: ContextText;
  onChange: (key: keyof ContextText, text: string) => void;
  editable: boolean;
  recent: RecentContext;
};

/** Who, what and where, the same in a new check-in and a saved one. */
export function ContextFields({ value, onChange, editable, recent }: Props) {
  const p = usePalette();
  const { t } = useTranslation();
  const whatInput = useRef<React.ComponentRef<typeof TextInput>>(null);

  const fields: { key: keyof ContextText; label: string; placeholder: string; multiline?: boolean }[] = [
    { key: 'who', label: t('context.who'), placeholder: t('context.whoPlaceholder') },
    { key: 'what', label: t('context.what'), placeholder: t('context.whatPlaceholder'), multiline: true },
    { key: 'where', label: t('context.where'), placeholder: t('context.wherePlaceholder') },
  ];

  return (
    <View style={styles.fields}>
      {fields.map((f) => {
        const past = f.key === 'what' ? [] : recent[f.key];
        return (
          <View key={f.key}>
            <Text nativeID={`ctx-${f.key}`} style={[type.footnote, ui.strong, styles.label, { color: p.inkSoft }]}>
              {f.label}
            </Text>
            <TextInput
              ref={f.key === 'what' ? whatInput : undefined}
              editable={editable}
              accessibilityLabel={f.label}
              accessibilityLabelledBy={`ctx-${f.key}`}
              value={value[f.key]}
              onChangeText={(text) => onChange(f.key, text)}
              placeholder={f.placeholder}
              placeholderTextColor={p.inkSoft}
              multiline={f.multiline}
              maxLength={f.multiline ? NOTE_MAX : 120}
              returnKeyType={f.key === 'who' ? 'next' : f.multiline ? 'default' : 'done'}
              submitBehavior={f.key === 'who' ? 'submit' : undefined}
              onSubmitEditing={f.key === 'who' ? () => whatInput.current?.focus() : undefined}
              selectionColor={p.ink}
              cursorColor={p.ink}
              style={[
                type.body,
                styles.input,
                f.multiline && styles.multiline,
                { color: p.ink, backgroundColor: p.surface, borderColor: p.hair },
              ]}
            />
            {f.key === 'what' ? (
              <DictateButton
                value={value.what}
                maxLength={NOTE_MAX}
                onChange={(text) => onChange('what', text)}
                onType={() => whatInput.current?.focus()}
                disabled={!editable}
              />
            ) : null}
            {past.length > 0 ? (
              <View style={styles.recent}>
                {past.map((text) => {
                  const on = sameText(value[f.key], text);
                  return (
                    <ChoicePill
                      key={text}
                      label={text}
                      selected={on}
                      disabled={!editable}
                      // A second tap takes it back.
                      onPress={() => onChange(f.key, on ? '' : text)}
                    />
                  );
                })}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fields: { gap: space.lg },
  label: { marginBottom: space.xs },
  input: {
    minHeight: HIT,
    borderRadius: radius.cell,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  recent: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, marginTop: bubble.gap },
});
