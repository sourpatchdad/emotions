// What is picked on the wheel, and how one pick settles the rings around it. Shared by a new
// check-in and by changing a feeling on a saved one.
import { buildSegments, colorAt, type SegmentData } from '../../../components/EmotionWheel';
import type { EntryRecord } from '../../db/types';
import type { Direction, Ring, Selections, Stage } from '../../types';

export type Built = ReturnType<typeof buildSegments>;

export const EMPTY: Selections = { core: null, nuance: null, symptom: null };

export const ORDER: Record<Direction, Ring[]> = {
  'inside-out': ['core', 'nuance', 'symptom'],
  'outside-in': ['symptom', 'nuance', 'core'],
};

export function stageFor(direction: Direction, s: Selections): Stage {
  for (const ring of ORDER[direction]) if (s[ring] == null) return ring;
  return 'done';
}

export function segFor(built: Built, ring: Ring, s: Selections): SegmentData | null {
  const i = s[ring];
  return i == null ? null : built[ring][i] ?? null;
}

/** The id path of a finished selection. */
export function entryFrom(built: Built, s: Selections): EntryRecord | null {
  const core = segFor(built, 'core', s);
  const nuance = segFor(built, 'nuance', s);
  const symptom = segFor(built, 'symptom', s);
  if (!core || !nuance || !symptom) return null;
  return { coreId: core.id, nuanceId: nuance.id, symptomId: symptom.id };
}

/** The wheel set to a saved feeling. A feeling the wheel no longer has starts it empty. */
export function selectionsFrom(built: Built, entry: EntryRecord | null): Selections {
  if (!entry) return EMPTY;
  const core = built.core.findIndex((s) => s.id === entry.coreId);
  const nuance = built.nuance.findIndex((s) => s.id === entry.nuanceId);
  const symptom = built.symptom.findIndex((s) => s.id === entry.symptomId);
  return core < 0 || nuance < 0 || symptom < 0 ? EMPTY : { core, nuance, symptom };
}

export function colorOf(seg: SegmentData, ring: Ring, scheme: 'light' | 'dark') {
  return colorAt(seg.identityAngle, ring, true, true, false, scheme);
}

/**
 * A pick fixes its own ring and every ring it belongs to (a body signal implies its feeling
 * and core). Choices that no longer fit are cleared.
 */
export function pick(built: Built, s: Selections, ring: Ring, seg: SegmentData): Selections {
  const next: Selections = { ...s };
  if (ring === 'core') {
    next.core = seg.idx;
  } else if (ring === 'nuance') {
    next.nuance = seg.globalIdx ?? seg.idx;
    next.core = seg.parent;
  } else {
    next.symptom = seg.globalIdx ?? seg.idx;
    next.nuance = seg.parent;
    next.core = seg.coreParent ?? built.nuance[seg.parent]?.parent ?? null;
  }
  if (next.nuance != null && built.nuance[next.nuance]?.parent !== next.core) next.nuance = null;
  if (next.symptom != null && (next.nuance == null || built.symptom[next.symptom]?.parent !== next.nuance)) {
    next.symptom = null;
  }
  return next;
}

/** Takes back `ring` and every ring chosen after it. */
export function clearFrom(direction: Direction, s: Selections, ring: Ring): Selections {
  const order = ORDER[direction];
  const next = { ...s };
  for (const r of order.slice(order.indexOf(ring))) next[r] = null;
  return next;
}

/** The words a screen reader hears on the wheel. */
export function wheelA11y(
  t: (key: string, vars?: Record<string, unknown>) => string,
  built: Built,
  direction: Direction,
) {
  return {
    label: t('a11y.wheel'),
    hint: t('a11y.wheelHint'),
    value: (ring: Ring, name: string, item: SegmentData) => {
      // Different feelings can share the same body signal.
      if (direction === 'outside-in' && ring === 'symptom') {
        const nuance = built.nuance[item.parent];
        return t('a11y.bodyChoice', {
          ring: t('ring.symptom'),
          name,
          nuance: nuance.name,
          core: built.core[nuance.parent].name,
        });
      }
      return t('a11y.wheelValue', { ring: t(`ring.${ring}`), name });
    },
  };
}
