// The way down through the Moments page: what to look back by, then one choice inside the last.
// Counts only, in the wheel's own order (or from the head down), never ranked.
import type { CheckIn, EntryRecord } from '../../storage/types';
import { BODY_AREAS, areaOf, signalOf } from '../../domain/vocabulary/bodyAreas';
import { EMOTIONS } from '../../domain/vocabulary/emotions';

export type Show = 'latest' | 'starred' | 'feeling' | 'body';
export type By = 'feeling' | 'body';
/** The choices made, outermost first: core, feeling, signal; or area, signal, feeling. */
export type Steps = readonly string[];
export const DEPTH = 3;

/** `labelId` names the choice: an emotion or symptom id, or a body area. */
export type Choice = { key: string; labelId: string; coreId: string | null; count: number };

function keysOf(e: EntryRecord, by: By): string[] {
  return by === 'feeling'
    ? [e.coreId, e.nuanceId, e.symptomId]
    : [areaOf(e.symptomId) ?? '', signalOf(e.symptomId), e.nuanceId];
}

/** Whether one feeling of a check-in is on the path. */
export function fits(e: EntryRecord, by: By, steps: Steps): boolean {
  const keys = keysOf(e, by);
  return steps.every((s, i) => keys[i] === s);
}

const nuances = EMOTIONS.flatMap((c) => c.children);
const ORDER: Record<By, readonly (readonly string[])[]> = {
  feeling: [EMOTIONS.map((c) => c.id), nuances.map((n) => n.id), nuances.flatMap((n) => n.symptoms.map((s) => s.id))],
  body: [BODY_AREAS.map((a) => a.id), BODY_AREAS.flatMap((a) => [...a.signals]), nuances.map((n) => n.id)],
};

/** What can be chosen after `steps`. A check-in counts once for each choice. */
export function choicesAfter(checkIns: readonly CheckIn[], by: By, steps: Steps): Choice[] {
  const level = steps.length;
  if (level >= DEPTH) return [];
  const found = new Map<string, Choice>();
  for (const c of checkIns) {
    const own = new Map(c.entries.filter((e) => fits(e, by, steps)).map((e) => [keysOf(e, by)[level], e]));
    own.forEach((e, key) => {
      const was = found.get(key);
      if (was) was.count += 1;
      else {
        const signal = by === 'body' && level === 1;
        const area = by === 'body' && level === 0;
        found.set(key, { key, labelId: signal ? e.symptomId : key, coreId: signal || area ? null : e.coreId, count: 1 });
      }
    });
  }
  const order = ORDER[by][level];
  return [...found.values()].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

/** One line of the drop-down. `picked` is null while everything at that level is shown. */
export type Level = { choices: Choice[]; picked: string | null; /** Only one choice, so it is made already. */ only: boolean };

/** The lines to show: one for each choice made, and the next one. A choice whose check-ins are gone is let go. */
export function levelsOf(checkIns: readonly CheckIn[], by: By, steps: Steps): Level[] {
  const levels: Level[] = [];
  const path: string[] = [];
  while (path.length < DEPTH) {
    const choices = choicesAfter(checkIns, by, path);
    if (choices.length === 0) break;
    const only = choices.length === 1;
    const wanted = steps[path.length];
    const picked = only ? choices[0].key : choices.some((c) => c.key === wanted) ? wanted : null;
    levels.push({ choices, picked, only });
    if (picked == null) break;
    path.push(picked);
  }
  return levels;
}
