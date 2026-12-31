import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { feelingsOf, sensationsOf, type EntryRecord } from '../../domain/checkIn';
import type { RecentContext } from '../../domain/recentContext';
import { nameOf } from '../../domain/vocabulary';
import { toDate, type When } from '../../domain/when';
import { useLang } from '../../i18n/useLang';
import { inBrowser } from '../../storage/where';
import { space, type, usePalette } from '../../theme';
import { PillButton } from '../../ui/PillButton';
import { Sheet } from '../../ui/Sheet';
import { ContextFields, type ContextText } from '../../ui/entry/ContextFields';
import { WhenField } from '../../ui/entry/WhenField';
import { EntryFoot, FOOT } from '../journal/EntryFoot';
import { Felt, Names } from '../journal/EntryPage';

type Props = {
  visible: boolean;
  /** What the note is about. Nothing, for a note alone. */
  entries: EntryRecord[];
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

/** A page for what happened, who and where. It looks as the page of the check-in will once it is saved. */
export function NoteSheet({ visible, entries, when, onWhen, text, onText, recent, canSave, saveLabel, saving, error, onClose, onSave }: Props) {
  const p = usePalette();
  const { t, lang } = useLang();
  /** How tall the words of the page are, so its painting has the rest. */
  const [words, setWords] = useState(0);
  // Now, until a time is chosen. Asked again each time the page opens, so the sky is this hour's.
  const [now, setNow] = useState(() => new Date());
  const [was, setWas] = useState(visible);
  if (was !== visible) {
    setWas(visible);
    if (visible) setNow(new Date());
  }
  const about = useMemo(() => ({ id: 'new', createdAt: (when ? toDate(when) : now).toISOString(), allDay: when?.allDay, entries }), [when, now, entries]);
  const feelings = feelingsOf(about);
  const sensations = sensationsOf(about);
  const named = feelings.length > 0 ? feelings : sensations;
  const names = named.length > 0 ? named.map((id) => nameOf(id, lang)) : [t('context.title')];
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      label={names.join(', ')}
      closeLabel={t('context.close')}
      busy={saving}
      foot={{ drawing: <EntryFoot checkIn={about} words={words} />, under: FOOT }}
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
      <View style={styles.page} onLayout={(e) => setWords(e.nativeEvent.layout.height)}>
        <View style={styles.head}>
          <WhenField value={when} onChange={onWhen} disabled={saving} />
          <Names names={names} feelings={feelings} />
        </View>
        <ContextFields value={text} onChange={onText} editable={!saving} recent={recent}>
          {sensations.length > 0 ? <Felt checkIn={about} /> : null}
        </ContextFields>
        <Text style={[type.footnote, { color: p.inkSoft }]}>{t(inBrowser ? 'context.privacyBrowser' : 'context.privacyDevice')}</Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl, paddingTop: space.sm },
  head: { gap: space.md },
});
