import { useState } from 'react';
import type { CheckIn, CheckInUpdate } from '../../domain/checkIn';
import type { ContextText } from './ContextFields';

const KEYS = ['who', 'what', 'where'] as const;
type Key = keyof ContextText;
/** What was typed, and the saved words it was typed over. */
type Edit = { value: string; over: string };
type Edits = Partial<Record<Key, Edit>>;

/**
 * The words on a saved check-in while someone edits them. Only what they typed is kept here, so words
 * changed somewhere else meanwhile show up, and are never written over by an old copy.
 */
export function useSavedText(checkIn: CheckIn | null) {
  const [edits, setEdits] = useState<Edits>({});
  const saved = (key: Key) => checkIn?.[key] ?? '';
  const edited = (edit: Edit) => edit.value.trim() !== edit.over.trim();
  const shown = (key: Key) => {
    const edit = edits[key];
    // Typed and taken back is no edit, so words saved elsewhere since then show up.
    return edit && (edited(edit) || edit.over === saved(key)) ? edit.value : saved(key);
  };
  const differ = KEYS.filter((k) => edits[k] && edited(edits[k]) && shown(k).trim() !== saved(k).trim());
  const changes: CheckInUpdate = {};
  for (const k of differ) changes[k] = shown(k).trim() || null;
  return {
    text: { who: shown('who'), what: shown('what'), where: shown('where') } satisfies ContextText,
    set: (key: Key, value: string) =>
      setEdits((was) => {
        const edit = was[key];
        return { ...was, [key]: { value, over: edit && edited(edit) ? edit.over : saved(key) } };
      }),
    changed: differ.length > 0,
    /** Only the fields that were changed. */
    changes,
    clear: () => setEdits({}),
  };
}
