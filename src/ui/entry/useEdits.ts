import { useState } from 'react';
import type { CheckIn, CheckInUpdate, EntryRecord } from '../../domain/checkIn';
import { readWhen, toDate, type When } from '../../domain/when';
import { readUnsaved, useUnsaved } from '../../storage/unsaved/useUnsaved';
import type { ContextText } from './ContextFields';

const KEYS = ['who', 'what', 'where'] as const;
type Key = keyof ContextText;
/** What was changed, and what was saved at the time. */
type Edit<T> = { value: T; over: string };
type Edits = Partial<Record<Key, Edit<string>>> & { when?: Edit<When>; entries?: Edit<EntryRecord[]> };

const NONE: Edits = {};
const timeOf = (c: CheckIn) => `${c.createdAt}${c.allDay ? ' all day' : ''}`;
const entriesOf = (c: CheckIn) => JSON.stringify(c.entries);
const edited = (edit: Edit<string>) => edit.value.trim() !== edit.over.trim();

/** Changes kept from before, without a time or words that were changed somewhere else since. */
function parseEdits(value: string, checkIn: CheckIn): Edits {
  let kept;
  try {
    kept = JSON.parse(value);
  } catch {
    return NONE;
  }
  if (!kept || typeof kept !== 'object') return NONE;
  const edits: Edits = {};
  for (const k of KEYS) {
    if (typeof kept[k]?.value === 'string' && typeof kept[k].over === 'string') edits[k] = { value: kept[k].value, over: kept[k].over };
  }
  const when = readWhen(kept.when?.value);
  if (when && kept.when.over === timeOf(checkIn)) edits.when = { value: when, over: kept.when.over };
  if (Array.isArray(kept.entries?.value) && kept.entries.over === entriesOf(checkIn)) edits.entries = kept.entries;
  return edits;
}

const isAny = (edits: Edits) => Object.keys(edits).length > 0;

function keptFor(checkIn: CheckIn | null): Edits {
  const kept = checkIn && readUnsaved(checkIn.id);
  return kept ? parseEdits(kept.value, checkIn) : NONE;
}

/**
 * Changes to a saved check-in until they are saved too. Only what was changed is kept here, so words
 * changed somewhere else meanwhile show up, and are never written over by an old copy. The changes
 * are kept on this device in case the app closes first.
 */
export function useEdits(checkIn: CheckIn | null, on = true) {
  const [first] = useState(() => keptFor(checkIn));
  const [edits, setEdits] = useState<Edits>(first);
  /** Changes from before the app closed, not made just now. */
  const [found, setFound] = useState(isAny(first));
  // What was typed for one check-in never goes to another.
  const id = checkIn?.id ?? null;
  const [was, setWas] = useState(id);
  if (was !== id) {
    const kept = keptFor(checkIn);
    setWas(id);
    setEdits(kept);
    setFound(isAny(kept));
  }

  const saved = (key: Key) => checkIn?.[key] ?? '';
  const shown = (key: Key) => {
    const edit = edits[key];
    // Typed and taken back is no edit, so words saved elsewhere since then show up.
    return edit && (edited(edit) || edit.over === saved(key)) ? edit.value : saved(key);
  };
  const changes: CheckInUpdate = {};
  for (const k of KEYS) {
    const edit = edits[k];
    if (edit && edited(edit) && shown(k).trim() !== saved(k).trim()) changes[k] = shown(k).trim() || null;
  }
  if (edits.when) changes.when = { createdAt: toDate(edits.when.value).toISOString(), allDay: !!edits.when.value.allDay };
  if (edits.entries) changes.entries = edits.entries.value;
  const changed = Object.keys(changes).length > 0;

  useUnsaved(id, on && changed ? JSON.stringify(edits) : '', (kept) => {
    const left = checkIn ? parseEdits(kept.value, checkIn) : NONE;
    setEdits(left);
    setFound(isAny(left));
  });

  return {
    text: { who: shown('who'), what: shown('what'), where: shown('where') } satisfies ContextText,
    /** Null until changed, so what is left alone keeps its exact value. */
    when: edits.when?.value ?? null,
    entries: edits.entries?.value ?? null,
    set: (key: Key, value: string) =>
      setEdits((was) => {
        const edit = was[key];
        return { ...was, [key]: { value, over: edit && edited(edit) ? edit.over : saved(key) } };
      }),
    setWhen: (value: When) => setEdits((was) => ({ ...was, when: { value, over: was.when?.over ?? (checkIn ? timeOf(checkIn) : '') } })),
    setEntries: (value: EntryRecord[]) => setEdits((was) => ({ ...was, entries: { value, over: was.entries?.over ?? (checkIn ? entriesOf(checkIn) : '') } })),
    changed,
    /** Only what was changed. */
    changes,
    fromBefore: changed && found,
    clear() {
      setEdits(NONE);
      setFound(false);
    },
  };
}
