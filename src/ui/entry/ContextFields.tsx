import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { News } from '../News';
import { HIT, bubble, radius, space, type, usePalette } from '../../theme';
import { DictateButton } from './DictateButton';
import { ChoicePill } from '../ChoicePill';
import { PersonIcon, PlaceIcon, PlusIcon } from '../Icons';
import { MAX_NOTE } from '../../domain/checkIn';
import { sameText, type RecentContext } from '../../domain/recentContext';
import { Tap } from '../Tap';

export type ContextText = { who: string; what: string; where: string };

const NOTE_MAX = MAX_NOTE;
const NAME_MAX = 120;
/** Lines of room in an empty box. A longer note makes its own. */
const LINES = 4;

type Props = {
  value: ContextText;
  onChange: (key: keyof ContextText, text: string) => void;
  editable: boolean;
  recent: RecentContext;
  /** Between what happened and who was there. */
  children?: React.ReactNode;
};

/** What happened in a clear box, then who and where, the same in a new check-in and a saved one. */
export function ContextFields({ value, onChange, editable, recent, children }: Props) {
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const note = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [pointing, setPointing] = useState<'useKeyboardMic' | 'useComputerMic' | null>(null);
  const [writing, setWriting] = useState(false);
  return (
    <View style={styles.fields}>
      <View style={[styles.box, { backgroundColor: p.clear, borderColor: writing ? p.ink : p.hair }]}>
        {/* At the top of the box: the keyboard it talks about covers what is below. */}
        {pointing ? (
          <News style={[type.footnote, styles.hint, { color: p.ink }]}>{t(`context.${pointing}`)}</News>
        ) : null}
        <NoteInput
          ref={note}
          value={value.what}
          onChange={(text) => onChange('what', text)}
          onFocus={() => setWriting(true)}
          onBlur={() => {
            setPointing(null);
            setWriting(false);
          }}
          editable={editable}
        />
        {value.what.length >= NOTE_MAX ? (
          <News style={[type.footnote, styles.hint, { color: p.ink }]}>{t('context.noteFull', { most: new Intl.NumberFormat(i18n.language).format(NOTE_MAX) })}</News>
        ) : null}
        <DictateButton
          value={value.what}
          maxLength={NOTE_MAX}
          onChange={(text) => onChange('what', text)}
          onType={(computer) => {
            note.current?.focus();
            setPointing(computer ? 'useComputerMic' : 'useKeyboardMic');
          }}
          disabled={!editable}
        />
      </View>
      {children}
      <View style={styles.names}>
        <NameRow
          icon={<PersonIcon size={18} color={p.inkSoft} />}
          label={t('context.whoShort')}
          question={t('context.who')}
          placeholder={t('context.whoPlaceholder')}
          add={t('context.addWho')}
          value={value.who}
          past={recent.who}
          onChange={(text) => onChange('who', text)}
          editable={editable}
        />
        <NameRow
          icon={<PlaceIcon size={18} color={p.inkSoft} />}
          label={t('context.whereShort')}
          question={t('context.where')}
          placeholder={t('context.wherePlaceholder')}
          add={t('context.addWhere')}
          value={value.where}
          past={recent.where}
          onChange={(text) => onChange('where', text)}
          editable={editable}
        />
      </View>
    </View>
  );
}

type NoteProps = {
  ref: React.Ref<React.ComponentRef<typeof TextInput>>;
  value: string;
  onChange: (text: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  editable: boolean;
};

function NoteInput({ ref, value, onChange, onFocus, onBlur, editable }: NoteProps) {
  const p = usePalette();
  const { t } = useTranslation();
  const { fontScale } = useWindowDimensions();
  const line = type.note.lineHeight * fontScale;
  const [height, setHeight] = useState(0);
  const lines = Math.max(LINES, Math.ceil((height - 2) / line));
  return (
    <TextInput
      ref={ref}
      editable={editable}
      accessibilityLabel={t('context.what')}
      accessibilityHint={t('context.whatPlaceholder')}
      value={value}
      onChangeText={onChange}
      onFocus={onFocus}
      onBlur={onBlur}
      placeholder={t('context.what')}
      placeholderTextColor={p.inkSoft}
      multiline
      scrollEnabled={false}
      maxLength={NOTE_MAX}
      onContentSizeChange={(e) => setHeight(e.nativeEvent.contentSize.height)}
      selectionColor={p.ink}
      cursorColor={p.ink}
      style={[type.note, styles.note, { minHeight: lines * line, color: p.ink }]}
    />
  );
}

type RowProps = {
  /** Beside the label, which says the same. */
  icon: React.ReactNode;
  label: string;
  /** The whole question, for a screen reader. */
  question: string;
  placeholder: string;
  add: string;
  value: string;
  past: string[];
  onChange: (text: string) => void;
  editable: boolean;
};

/** Recent answers as bubbles. The plus opens a line to write another. */
function NameRow({ icon, label, question, placeholder, add, value, past, onChange, editable }: RowProps) {
  const p = usePalette();
  const [writing, setWriting] = useState(false);
  const [focusNow, setFocusNow] = useState(false);
  const [focused, setFocused] = useState(false);
  const chosen = past.some((text) => sameText(value, text));
  const open = writing || past.length === 0 || (value !== '' && !chosen);
  return (
    <View style={styles.row}>
      <View style={styles.label}>
        {icon}
        <Text style={[type.callout, { color: p.inkSoft }]}>{label}</Text>
      </View>
      <View style={styles.answers}>
        {past.map((text) => {
          const on = sameText(value, text);
          return (
            <ChoicePill
              key={text}
              label={text}
              selected={on}
              disabled={!editable}
              // A second tap takes it back.
              onPress={() => {
                setWriting(false);
                onChange(on ? '' : text);
              }}
            />
          );
        })}
        {open ? (
          <TextInput
            autoFocus={focusNow}
            editable={editable}
            accessibilityLabel={question}
            value={value}
            onChangeText={onChange}
            // Clearing the line must not close it under the keyboard.
            onFocus={() => {
              setWriting(true);
              setFocused(true);
            }}
            onBlur={() => setFocused(false)}
            placeholder={placeholder}
            placeholderTextColor={p.inkSoft}
            maxLength={NAME_MAX}
            returnKeyType="done"
            selectionColor={p.ink}
            cursorColor={p.ink}
            style={[type.body, styles.name, { color: p.ink, borderBottomColor: focused ? p.ink : p.hair }]}
          />
        ) : (
          <Tap
            accessibilityRole="button"
            accessibilityLabel={add}
            accessibilityState={{ disabled: !editable }}
            disabled={!editable}
            onPress={() => {
              if (chosen) onChange('');
              setFocusNow(true);
              setWriting(true);
            }}
            hitSlop={bubble.slop.small}
            style={({ pressed }) => [
              styles.add,
              { borderColor: p.hair, opacity: editable ? (pressed ? 0.6 : 1) : 0.4 },
            ]}
          >
            <PlusIcon color={p.ink} />
          </Tap>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fields: { gap: space.xl },
  box: { borderRadius: radius.box, borderWidth: 1, paddingHorizontal: space.lg, paddingVertical: space.md },
  hint: { marginBottom: space.sm },
  // The box or the line is the field's edge, so a browser adds no box of its own.
  note: { outlineStyle: 'solid', outlineWidth: 0, padding: 0, paddingTop: 0, paddingBottom: 0, textAlignVertical: 'top' },
  names: { gap: space.md },
  row: { flexDirection: 'row', gap: space.sm },
  label: { minWidth: 76, minHeight: bubble.small.minHeight, flexDirection: 'row', alignItems: 'center', gap: bubble.gap, alignSelf: 'flex-start' },
  answers: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap },
  name: { outlineStyle: 'solid', outlineWidth: 0, flexBasis: '100%', minHeight: HIT, paddingHorizontal: 0, paddingVertical: space.xs, borderBottomWidth: 1 },
  add: {
    ...bubble.small,
    minWidth: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
});
