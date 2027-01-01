import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { dayKey } from '../../domain/dates';
import { findFamily, findFeeling, findSensation } from '../../domain/vocabulary';
import { minutesOf, readWhen, type When } from '../../domain/when';
import { NEW_CHECK_IN } from '../../storage/unsaved/contract';
import { readUnsaved, useUnsaved } from '../../storage/unsaved/useUnsaved';
import type { ContextText } from '../../ui/entry/ContextFields';
import { NO_PICKS, type Picks } from '../wheel/wheelSelection';

const HOUR = 3_600_000;

export type Draft = {
  picks: Picks;
  text: ContextText;
  when: When | null;
  /** The time is when it was begun, and nobody chose it. */
  begun?: boolean;
};

const isEmpty = ({ picks, text }: Draft) =>
  picks.feelings.length + picks.sensations.length === 0 && !text.who.trim() && !text.what.trim() && !text.where.trim();

const words = (list: unknown, known: (id: string) => unknown): string[] =>
  Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string' && !!known(id)) : [];
const line = (value: unknown) => (typeof value === 'string' ? value : '');

function parseDraft({ value, at }: { value: string; at: string }, now: Date): Draft | null {
  let kept;
  try {
    kept = JSON.parse(value);
  } catch {
    return null;
  }
  if (!kept || typeof kept !== 'object') return null;
  const { picks, text, when, begun } = kept;
  const draft: Draft = {
    picks: {
      ...NO_PICKS,
      direction: picks?.direction === 'outside-in' ? 'outside-in' : 'inside-out',
      feelings: words(picks?.feelings, (id) => findFamily(id) ?? findFeeling(id)),
      sensations: words(picks?.sensations, findSensation),
    },
    text: { who: line(text?.who), what: line(text?.what), where: line(text?.where) },
    when: readWhen(when),
  };
  if (draft.when && begun === true) draft.begun = true;
  if (isEmpty(draft)) return null;
  // "Now" was then.
  const then = new Date(at);
  if (!draft.when && now.getTime() - then.getTime() > HOUR) {
    draft.when = { day: dayKey(then), minutes: minutesOf(then) };
    draft.begun = true;
  }
  return draft;
}

/** What was picked or written and not saved when the app last closed, or null. */
export function readDraft(now = new Date()): Draft | null {
  const kept = readUnsaved(NEW_CHECK_IN);
  return kept && parseDraft(kept, now);
}

/** Keeps the draft while it is unsaved. `onFound` gets one that a closed tab left. `onLate` gets the time it was
 * begun, when the person comes back to it more than an hour later and the app was never closed. */
export function useKeptDraft(draft: Draft, onFound: (draft: Draft) => void, onLate: (when: When) => void): void {
  const value = isEmpty(draft) ? '' : JSON.stringify({ ...draft, picks: { ...draft.picks, open: null } });
  useUnsaved(NEW_CHECK_IN, value, (kept) => {
    const found = parseDraft(kept, new Date());
    if (found) onFound(found);
  });
  const late = useRef<() => void>(() => undefined);
  late.current = () => {
    const begun = value && !draft.when ? readDraft()?.when : null;
    if (begun) onLate(begun);
  };
  useEffect(() => {
    const back = AppState.addEventListener('change', (state) => state === 'active' && late.current());
    return () => back.remove();
  }, []);
}
