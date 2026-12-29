// What is picked on the wheel, and how one pick settles the rings around it. Shared by a new
// check-in and by changing a feeling on a saved one.
import { buildSegments, colorAt, type FreeWheel, type SegmentData } from '../../../components/EmotionWheel';
import { MAX_ENTRIES_PER_CHECK_IN, type EntryRecord } from '../../db/types';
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

// ---- Several feelings at once, on a wheel where every ring can be tapped ----

/** One feeling on the wheel. The body signal can come later, but a check-in needs it. */
export type Picked = { nuance: number; symptom: number | null; direction: Direction };
/** `core` is a core emotion opened to look for a feeling in it. */
export type Picks = { list: Picked[]; core: number | null };

export const NO_PICKS: Picks = { list: [], core: null };

/** What a tap does. Null when the check-in already holds as many feelings as it can. */
export function tap(picks: Picks, ring: Ring, seg: SegmentData): Picks | null {
  const { list } = picks;
  const full = list.length >= MAX_ENTRIES_PER_CHECK_IN;
  const id = seg.globalIdx ?? seg.idx;
  if (ring === 'core') {
    if (picks.core === seg.idx) return { list, core: null };
    return full ? null : { list, core: seg.idx };
  }
  if (ring === 'nuance') {
    if (list.some((x) => x.nuance === id)) return { list: list.filter((x) => x.nuance !== id), core: null };
    return full ? null : { list: [...list, { nuance: id, symptom: null, direction: 'inside-out' }], core: null };
  }
  // A body signal belongs to one feeling, so it names that feeling too.
  if (list.some((x) => x.nuance === seg.parent)) {
    return {
      list: list.map((x) => (x.nuance === seg.parent ? { ...x, symptom: x.symptom === id ? null : id } : x)),
      core: null,
    };
  }
  return full ? null : { list: [...list, { nuance: seg.parent, symptom: id, direction: 'outside-in' }], core: null };
}

/**
 * What the wheel is zoomed in on: the open core's feelings, or the body signals of a feeling
 * still waiting for one. Empty shows the whole wheel.
 */
export function zoomOf(built: Built, { list, core }: Picks): Selections {
  const missing = list.find((x) => x.symptom == null);
  if (missing) return { core: built.nuance[missing.nuance].parent, nuance: missing.nuance, symptom: null };
  return { ...EMPTY, core };
}

/** Back to the whole wheel, without the feeling that was still being chosen. */
export function wholeWheel({ list }: Picks): Picks {
  return { list: list.filter((x) => x.symptom != null), core: null };
}

/** One step out: from the body signals to the core's feelings, and from there to the whole wheel. */
export function stepBack(built: Built, picks: Picks): Picks {
  const missing = picks.list.find((x) => x.symptom == null);
  return { ...wholeWheel(picks), core: missing ? built.nuance[missing.nuance].parent : null };
}

export type Choices = { ring: Ring; items: SegmentData[] };

/** What the wheel is asking for next: a body signal, a feeling in the open core, or any core. */
export function choicesFor(built: Built, { list, core }: Picks): Choices {
  const missing = list.find((x) => x.symptom == null);
  if (missing) return { ring: 'symptom', items: built.symptom.filter((s) => s.parent === missing.nuance) };
  if (core != null) return { ring: 'nuance', items: built.nuance.filter((n) => n.parent === core) };
  return { ring: 'core', items: built.core };
}

/** The finished feelings, as they are stored. */
export function entriesFrom(built: Built, { list }: Picks): EntryRecord[] {
  return list.flatMap(({ nuance, symptom }) => {
    const entry = entryFrom(built, { core: built.nuance[nuance].parent, nuance, symptom });
    return entry ? [entry] : [];
  });
}

/** How the free wheel shows its picks: they keep their color, what fits next stays near, the rest steps back. */
export function freeWheel(built: Built, picks: Picks): FreeWheel {
  const { list, core } = picks;
  const choices = choicesFor(built, picks);
  const waiting = new Set(list.filter((x) => x.symptom == null).map((x) => x.nuance));
  const picked = (ring: Ring, seg: SegmentData) => {
    if (ring === 'core') return core === seg.idx || list.some((x) => built.nuance[x.nuance].parent === seg.idx);
    if (ring === 'nuance') return list.some((x) => x.nuance === seg.globalIdx);
    return list.some((x) => x.symptom === seg.globalIdx);
  };
  return {
    choices,
    picked,
    opacity: (ring, seg) => {
      if ((list.length === 0 && core == null) || picked(ring, seg)) return 1;
      const near = ring === 'symptom' ? waiting.has(seg.parent) : ring === 'nuance' && seg.parent === core;
      return near ? 0.75 : 0.32;
    },
  };
}
