import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { HIT, radius, space, type, type Palette } from '../../theme';
import { CloseIcon, SearchIcon } from '../../ui/Icons';
import { Tap } from '../../ui/Tap';

type Props = { palette: Palette; value: string; onChange: (text: string) => void };

/** One line to look a word up in every check-in. */
export function SearchField({ palette: p, value, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <View style={[styles.field, { borderColor: value ? p.ink : p.hair }]}>
      <SearchIcon color={p.inkSoft} />
      <TextInput
        accessibilityLabel={t('moments.search')}
        value={value}
        onChangeText={onChange}
        placeholder={t('moments.search')}
        placeholderTextColor={p.inkSoft}
        maxLength={60}
        returnKeyType="search"
        autoCorrect={false}
        selectionColor={p.ink}
        cursorColor={p.ink}
        style={[type.body, styles.input, { color: p.ink }]}
      />
      {value ? (
        <Tap accessibilityRole="button" accessibilityLabel={t('moments.clearSearch')} onPress={() => onChange('')} style={styles.clear}>
          <CloseIcon size={14} color={p.inkSoft} />
        </Tap>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: HIT,
    marginTop: space.md,
    paddingLeft: space.md,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
  // The pill is the field's edge, so a browser adds no box of its own.
  input: { flex: 1, minHeight: HIT - 4, paddingVertical: 0, paddingHorizontal: space.sm, outlineStyle: 'solid', outlineWidth: 0 },
  clear: { width: HIT, height: HIT - 4, alignItems: 'center', justifyContent: 'center' },
});
