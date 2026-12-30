import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { dayKey } from '../../domain/dates';
import { findFamily, findFeeling, findSensation } from '../../domain/vocabulary';
import { minutesOf, type When } from '../../domain/when';
import { readSetting, writeSetting } from '../../settings/store';
import type { ContextText } from '../../ui/entry/ContextFields';
import { NO_PICKS, type Picks } from '../wheel/wheelSelection';

const KEY = 'checkin.draft';
const HOUR = 3_600_000;

export type Draft = { picks: Picks; text: ContextText; when: When | null };

const isEmpty = ({ picks, text }: Draft) =>
  picks.feelings.length + picks.sensations.length === 0 && !text.who.trim() && !text.what.trim() && !text.where.trim();

const words = (list: unknown, known: (id: string) => unknown): string[] =>
  Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string' && !!known(id)) : [];
const line = (value: unknown) => (typeof value === 'string' ? value : '');

/** What was picked or written and not saved when the app last closed, or null. */
export function readDraft(now = new Date()): Draft | null {
  let kept;
  try {
    kept = JSON.parse(readSetting(KEY) || 'null');
  } catch {
    return null;
  }
  if (!kept || typeof kept !== 'object') return null;
  const { picks, text, when, at } = kept;
  const draft: Draft = {
    picks: {
      ...NO_PICKS,
      direction: picks?.direction === 'outside-in' ? 'outside-in' : 'inside-out',
      feelings: words(picks?.feelings, (id) => findFamily(id) ?? findFeeling(id)),
      sensations: words(picks?.sensations, findSensation),
    },
    text: { who: line(text?.who), what: line(text?.what), where: line(text?.where) },
    when: when && typeof when.day === 'string' && typeof when.minutes === 'number' ? { day: when.day, minutes: when.minutes, ...(when.allDay ? { allDay: true } : {}) } : null,
  };
  if (isEmpty(draft)) return null;
  // "Now" was then.
  const then = new Date(at);
  if (!draft.when && now.getTime() - then.getTime() > HOUR) draft.when = { day: dayKey(then), minutes: minutesOf(then) };
  return draft;
}

/** Keeps the draft on this device while it is unsaved, because a phone can close the app behind another. */
export function useKeptDraft(draft: Draft): void {
  const text = isEmpty(draft) ? '' : JSON.stringify({ ...draft, picks: { ...draft.picks, open: null } });
  const last = useRef(text);
  // What this page last read or wrote. Another tab may be keeping a draft of its own, and that one stays.
  const [atStart] = useState(() => readSetting(KEY) || '');
  const mine = useRef(atStart);
  useEffect(() => {
    if (last.current === text) return;
    const keep = () => {
      if (last.current === text) return;
      last.current = text;
      const there = readSetting(KEY) || '';
      if (there && there !== mine.current) return;
      mine.current = text && JSON.stringify({ ...JSON.parse(text), at: new Date().toISOString() });
      writeSetting(KEY, mine.current);
    };
    // Saved or cleared: gone at once. Otherwise after a pause in the typing.
    if (!text) return keep();
    const timer = setTimeout(keep, 400);
    const leaving = AppState.addEventListener('change', keep);
    return () => {
      clearTimeout(timer);
      leaving.remove();
    };
  }, [text]);
}
