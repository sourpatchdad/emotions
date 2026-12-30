import { useState } from 'react';
import type { CheckIn, CheckInUpdate } from '../../domain/checkIn';
import type { ContextText } from './ContextFields';

const KEYS = ['who', 'what', 'where'] as const;

/**
 * The words on a saved check-in while someone edits them. Only what they typed is kept here, so words
 * changed somewhere else meanwhile show up, and are never written over by an old copy.
 */
export function useSavedText(checkIn: CheckIn | null) {
  const [edits, setEdits] = useState<Partial<ContextText>>({});
  const saved = (key: keyof ContextText) => checkIn?.[key] ?? '';
  const differ = KEYS.filter((k) => edits[k] !== undefined && edits[k].trim() !== saved(k).trim());
  const changes: CheckInUpdate = {};
  for (const k of differ) changes[k] = edits[k]?.trim() || null;
  return {
    text: { who: edits.who ?? saved('who'), what: edits.what ?? saved('what'), where: edits.where ?? saved('where') } satisfies ContextText,
    set: (key: keyof ContextText, value: string) => setEdits((was) => ({ ...was, [key]: value })),
    changed: differ.length > 0,
    /** Only the fields that were changed. */
    changes,
    clear: () => setEdits({}),
  };
}
