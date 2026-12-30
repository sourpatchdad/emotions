import { useState } from 'react';
import {
  feelingEntry,
  feelingsOf,
  sensationEntry,
  sensationsOf,
  withoutFeeling,
  withoutSensation,
  type CheckIn,
  type CheckInUpdate,
  type EntryRecord,
} from '../../domain/checkIn';
import { sensationKey } from '../../domain/vocabulary';
import { readWhen, toDate, whenOf, type When } from '../../domain/when';
import { readUnsaved, useUnsaved } from '../../storage/unsaved/useUnsaved';
import type { ContextText } from './ContextFields';

type Values = ContextText & { when: When; feelings: string[]; sensations: string[] };
export type Field = keyof Values;
/** In the order the page shows them. */
const FIELDS: readonly Field[] = ['when', 'feelings', 'sensations', 'what', 'who', 'where'];

/** What was changed, and a key for what was saved when the change began. */
type Edit<T> = { value: T; over: string };
type Edits = { [K in Field]?: Edit<Values[K]> };
/** One field that was changed here and, since then, somewhere else too. */
export type Conflict = { [K in Field]: { field: K; saved: Values[K]; mine: Values[K] } }[Field];
export type Choice = 'saved' | 'mine' | 'both';

const NONE: Edits = {};
const moment = (at: string, allDay?: boolean) => `${at.slice(0, 16)}${allDay ? ' all day' : ''}`;
const list = (ids: readonly string[]) => [...new Set(ids)].sort().join(' ');

/** Two values with the same key say the same thing. */
const KEY: { [K in Field]: (value: Values[K]) => string } = {
  who: (text) => text.trim(),
  what: (text) => text.trim(),
  where: (text) => text.trim(),
  when: (when) => moment(toDate(when).toISOString(), when.allDay),
  feelings: list,
  sensations: (ids) => list(ids.map(sensationKey)),
};
const keyOf = <K extends Field>(field: K, value: Values[K]) => KEY[field](value);

const savedIn = (c: CheckIn | null): Values => ({
  who: c?.who ?? '',
  what: c?.what ?? '',
  where: c?.where ?? '',
  when: c ? whenOf(c) : { day: '1970-01-01', minutes: 0 },
  feelings: c ? feelingsOf(c) : [],
  sensations: c ? sensationsOf(c) : [],
});

const isText = (value: unknown) => (typeof value === 'string' ? value : null);
const isList = (value: unknown) => (Array.isArray(value) && value.every((id) => typeof id === 'string') ? (value as string[]) : null);
const READ: { [K in Field]: (value: unknown) => Values[K] | null } = {
  who: isText, what: isText, where: isText, when: readWhen, feelings: isList, sensations: isList,
};

function parseEdits(text: string): Edits {
  let kept: Partial<Record<Field, { value?: unknown; over?: unknown }>> | null;
  try {
    kept = JSON.parse(text);
  } catch {
    return NONE;
  }
  const edits: Edits = {};
  for (const field of FIELDS) {
    const value = READ[field](kept?.[field]?.value);
    const over = kept?.[field]?.over;
    if (value !== null && typeof over === 'string') edits[field] = { value, over } as never;
  }
  return edits;
}

function keptFor(checkIn: CheckIn | null): Edits {
  const kept = checkIn && readUnsaved(checkIn.id);
  return kept ? parseEdits(kept.value) : NONE;
}

/** Saved words with other feelings or sensations in them. What stays keeps the shape it was saved in. */
function withWords(entries: EntryRecord[], feelings: readonly string[], sensations: readonly string[]): EntryRecord[] {
  const wanted = new Set(sensations.map(sensationKey));
  let next = entries;
  for (const id of feelingsOf({ entries })) if (!feelings.includes(id)) next = withoutFeeling(next, id);
  for (const id of sensationsOf({ entries })) if (!wanted.has(sensationKey(id))) next = withoutSensation(next, id);
  const felt = feelingsOf({ entries: next });
  const noticed = sensationsOf({ entries: next }).map(sensationKey);
  return [
    ...next,
    ...feelings.filter((id) => !felt.includes(id)).map(feelingEntry),
    ...sensations.filter((id) => !noticed.includes(sensationKey(id))).map(sensationEntry),
  ];
}

/**
 * Changes to a saved check-in until they are saved too. Only what was changed is kept here, so what is
 * changed somewhere else meanwhile shows up. A field changed in both places is a conflict: both values
 * stay until the person chooses. The changes are kept on this device in case the app closes first.
 */
export function useEdits(checkIn: CheckIn | null, keep = true) {
  const [first] = useState(() => keptFor(checkIn));
  const [edits, setEdits] = useState<Edits>(first);
  /** Changes from before the app closed, not made just now. */
  const [found, setFound] = useState(first !== NONE);
  // What was typed for one check-in never goes to another.
  const id = checkIn?.id ?? null;
  const [was, setWas] = useState(id);
  if (was !== id) {
    const kept = keptFor(checkIn);
    setWas(id);
    setEdits(kept);
    setFound(kept !== NONE);
  }

  const saved = savedIn(checkIn);
  const savedKey = (field: Field) => (field === 'when' && checkIn ? moment(checkIn.createdAt, checkIn.allDay) : keyOf(field, saved[field] as never));
  /** Typed and taken back is no change, and neither is what was saved the same somewhere else. */
  const isChanged = (field: Field, edit = edits[field]) => {
    const key = edit && keyOf(field, edit.value as never);
    return !!edit && key !== edit.over && key !== savedKey(field);
  };
  const shown = <K extends Field>(field: K): Values[K] => {
    const edit = edits[field] as Edit<Values[K]> | undefined;
    return edit && (isChanged(field) || edit.over === savedKey(field)) ? edit.value : saved[field];
  };

  const isConflict = (field: Field) => isChanged(field) && edits[field]!.over !== savedKey(field);
  const conflicts = FIELDS.filter(isConflict).map(
    (field) => ({ field, saved: saved[field], mine: shown(field) }) as Conflict,
  );
  const entries = checkIn && (isChanged('feelings') || isChanged('sensations')) ? withWords(checkIn.entries, shown('feelings'), shown('sensations')) : null;
  const when = isChanged('when') ? shown('when') : null;
  const changed = FIELDS.some((field) => isChanged(field));
  // A field still in question is never in here, whoever asks.
  const changes: CheckInUpdate = {
    ...(when && !isConflict('when') ? { when: { createdAt: toDate(when).toISOString(), allDay: !!when.allDay } } : {}),
    ...(entries && !isConflict('feelings') && !isConflict('sensations') ? { entries } : {}),
  };
  for (const field of ['who', 'what', 'where'] as const) if (isChanged(field) && !isConflict(field)) changes[field] = shown(field).trim() || null;

  useUnsaved(id, keep && changed ? JSON.stringify(edits) : '', (kept) => {
    const left = parseEdits(kept.value);
    setEdits(left);
    setFound(left !== NONE);
  });

  const set = <K extends Field>(field: K, value: Values[K]) => {
    if (!changed) setFound(false);
    setEdits((now) => ({ ...now, [field]: { value, over: isChanged(field, now[field] as Edits[Field]) ? now[field]!.over : savedKey(field) } }));
  };

  return {
    text: { who: shown('who'), what: shown('what'), where: shown('where') } satisfies ContextText,
    /** Null until changed, so what is left alone keeps its exact value. */
    when,
    entries,
    set: (field: keyof ContextText, value: string) => set(field, value),
    setWhen: (value: When) => set('when', value),
    setEntries(next: EntryRecord[]) {
      const [feelings, sensations] = [feelingsOf({ entries: next }), sensationsOf({ entries: next })];
      if (keyOf('feelings', feelings) !== keyOf('feelings', shown('feelings'))) set('feelings', feelings);
      if (keyOf('sensations', sensations) !== keyOf('sensations', shown('sensations'))) set('sensations', sensations);
    },
    changed,
    /** Only what was changed and is settled. */
    changes,
    /** Fields changed here and somewhere else. Nothing can be saved until each is chosen. */
    conflicts,
    choose(field: Field, choice: Choice) {
      setEdits(({ [field]: edit, ...rest }) => {
        if (!edit || choice === 'saved') return rest;
        const value = choice === 'both' ? bothNotes(saved.what, shown('what')) : edit.value;
        return { ...rest, [field]: { value, over: savedKey(field) } };
      });
    },
    fromBefore: changed && found,
    clear() {
      setEdits(NONE);
      setFound(false);
    },
  };
}

/** The saved note, then the one that was not. */
export const bothNotes = (saved: string, mine: string) => `${saved.trim()}\n\n${mine.trim()}`;
