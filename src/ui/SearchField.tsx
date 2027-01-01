import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { HIT, radius, space, type, usePalette } from '../theme';
import { CloseIcon, SearchIcon } from './Icons';
import { Tap } from './Tap';

type Props = { value: string; onChange: (text: string) => void; placeholder: string; clearLabel: string; /** How many letters fit. A person's own sentence needs as many as a note. */ max?: number };

/** One line to look something up. */
export function SearchField({ value, onChange, placeholder, clearLabel, max = 60 }: Props) {
  const p = usePalette();
  return (
    <View style={[styles.field, { borderColor: value ? p.ink : p.hair }]}>
      <SearchIcon color={p.inkSoft} />
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={p.inkSoft}
        maxLength={max}
        returnKeyType="search"
        autoCorrect={false}
        // A browser is not to remember what was looked up.
        autoComplete="off"
        selectionColor={p.ink}
        cursorColor={p.ink}
        style={[type.body, styles.input, { color: p.ink }]}
      />
      {value ? (
        <Tap accessibilityRole="button" accessibilityLabel={clearLabel} onPress={() => onChange('')} style={styles.clear}>
          <CloseIcon size={14} color={p.inkSoft} />
        </Tap>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', minHeight: HIT, paddingLeft: space.md, borderRadius: radius.control, borderWidth: 1.5 },
  // The pill is the field's edge, so a browser adds no box of its own.
  input: { flex: 1, minWidth: 0, minHeight: HIT - 4, paddingVertical: 0, paddingHorizontal: space.sm, outlineStyle: 'solid', outlineWidth: 0 },
  clear: { width: HIT, height: HIT - 4, alignItems: 'center', justifyContent: 'center' },
});
