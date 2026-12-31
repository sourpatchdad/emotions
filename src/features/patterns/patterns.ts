// What a person has recorded, ready to be drawn. Nothing here scores a feeling or suggests a cause.
// A feeling, a sensation, a person or a place counts once per check-in.
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { dayKeyOfIso } from '../../domain/dates';
import type { Filter } from '../../domain/filter';
import { findFamily, findSensation, nameOf, sensationKey, type Language } from '../../domain/vocabulary';
import { partOf, whenOf, type Part } from '../../domain/when';

export type DayPart = Part | 'allDay';
export const dayPartOf = (c: CheckIn): DayPart => (c.allDay ? 'allDay' : partOf(whenOf(c).minutes));

/** The places on the drawing of the body, from the top down. What is felt all over has none. */
export const SPOTS = ['face', 'breath', 'arms', 'chest', 'stomach'] as const;
export type Spot = (typeof SPOTS)[number];

export const bodyOf = (c: Pick<CheckIn, 'entries'>): string[] => [...new Set(sensationsOf(c).map(sensationKey))];

export function spotOf(sensation: string): Spot | null {
  // A long, slow breath is felt lower than a short one.
  if (sensation === 'body.slow-breathing') return 'stomach';
  const area = findSensation(sensation)?.area;
  return SPOTS.find((s) => s === area) ?? null;
}

const feltAt = (c: CheckIn, spot: Spot) => bodyOf(c).some((s) => spotOf(s) === spot);

/** How many check-ins hold each id, the most first. Ties go by name, so the order never changes by itself. */
export function tally(list: readonly CheckIn[], of: (c: CheckIn) => readonly string[], lang: Language): [id: string, count: number][] {
  const counts = new Map<string, number>();
  for (const c of list) for (const id of new Set(of(c))) counts.set(id, (counts.get(id) ?? 0) + 1);
  const byName = new Intl.Collator(lang).compare;
  return [...counts].sort((a, b) => b[1] - a[1] || byName(nameOf(a[0], lang), nameOf(b[0], lang)));
}

/** The feelings that colored each place in the body. With `only`, just that one. */
export type Paint = Partial<Record<Spot, string[]>>;
export function paintOf(list: readonly Pick<CheckIn, 'entries'>[], only?: string | null): Paint {
  const out: Paint = {};
  for (const c of list) {
    for (const spot of new Set(bodyOf(c).map(spotOf))) {
      if (spot) out[spot] = [...new Set([...(out[spot] ?? []), ...(only ? [only] : feelingsOf(c))])];
    }
  }
  return out;
}

export function byDay(list: readonly CheckIn[]): Map<string, CheckIn[]> {
  const days = new Map<string, CheckIn[]>();
  for (const c of list) {
    const key = dayKeyOfIso(c.createdAt);
    const day = days.get(key);
    if (day) day.push(c);
    else days.set(key, [c]);
  }
  return days;
}

/** What is open on the page. A day stands alone. A place in the body narrows a day or a feeling, or stands alone. */
export type Open = { feeling: string | null; day: string | null; spot: Spot | null };
export const NOTHING: Open = { feeling: null, day: null, spot: null };

/** The feelings of a day of the calendar, the first one first, or null for a day that is not part of what is open. */
export function dayFeelings(checkIns: readonly CheckIn[] | undefined, { feeling, day, spot }: Open): string[] | null {
  if (!checkIns) return null;
  if (feeling) return checkIns.some((c) => feelingsOf(c).includes(feeling) && (!spot || feltAt(c, spot))) ? [feeling] : null;
  if (!day && spot && !checkIns.some((c) => feltAt(c, spot))) return null;
  return [...new Set([...checkIns].reverse().flatMap(feelingsOf))];
}

/** Words beside the body: what was felt there, and under it the feelings it came with or how often. */
export type Beside = {
  key: string;
  at: Spot | null;
  sensations: string[];
  feelings: string[];
  /** `n` of the `of` check-ins with the feeling that is open. */
  times?: { n: number; of: number };
};

export type View = {
  /** What the body and the painting are drawn from. */
  of: CheckIn[];
  /** The check-ins to list. The whole month has no list. */
  listed: CheckIn[];
  paint: Paint;
  labels: Beside[];
  /** Up to three feelings, the most recorded first. They color the section. */
  tops: string[];
  tint: string | null;
};

/** `list` is one month or every check-in, and `onDay` those of the day that is open, all newest first. */
export function viewOf(list: readonly CheckIn[], onDay: readonly CheckIn[], open: Open, lang: Language): View {
  const { feeling, day, spot } = open;
  const whole = day ? onDay : feeling ? list.filter((c) => feelingsOf(c).includes(feeling)) : list;
  const of = spot ? whole.filter((c) => feltAt(c, spot)) : [...whole];
  const all = paintOf(of, feeling);
  const paint: Paint = !spot ? all : all[spot] ? { [spot]: all[spot] } : {};
  const isOpen = (s: string) => !spot || spotOf(s) === spot;
  const often = tally(of, (c) => bodyOf(c).filter(isOpen), lang);
  const times = (n: number) => (feeling ? { n, of: whole.length } : undefined);

  let labels: Beside[];
  if (day) {
    // Feelings that share a place in the body share a label. A check-in felt in two places is named at both.
    const groups = new Map<string, Beside>();
    for (const c of [...of].reverse()) {
      const felt = bodyOf(c).filter(isOpen);
      const over = felt.filter((s) => !spotOf(s));
      const parts: [Spot | null, string[]][] = SPOTS.map((at): [Spot, string[]] => [at, felt.filter((s) => spotOf(s) === at)]).filter(([, here]) => here.length > 0);
      if (over.length > 0 || parts.length === 0) parts.push([null, over]);
      for (const [at, sensations] of parts) {
        const key = at ?? (sensations.join() || 'none');
        const was = groups.get(key);
        groups.set(key, {
          key,
          at,
          sensations: [...new Set([...(was?.sensations ?? []), ...sensations])],
          feelings: [...new Set([...(was?.feelings ?? []), ...feelingsOf(c)])],
        });
      }
    }
    labels = [...groups.values()];
  } else if (spot) {
    labels = often.map(([id, n]) => ({
      key: id,
      at: spot,
      sensations: [id],
      feelings: feeling ? [] : tally(of.filter((c) => bodyOf(c).includes(id)), feelingsOf, lang).map(([f]) => f),
      times: times(n),
    }));
  } else {
    labels = SPOTS.filter((s) => paint[s]).map((s) => ({
      key: s,
      at: s,
      sensations: often.filter(([id]) => spotOf(id) === s).map(([id]) => id),
      feelings: [],
      times: times(of.filter((c) => feltAt(c, s)).length),
    }));
    // Felt all over, so it has no place to point to.
    const over = often.filter(([id]) => !spotOf(id));
    if (feeling) labels.push(...over.map(([id, n]): Beside => ({ key: id, at: null, sensations: [id], feelings: [], times: times(n) })));
    else if (over.length > 0) labels.push({ key: 'over', at: null, sensations: over.map(([id]) => id), feelings: [] });
  }

  const colored = day ? onDay : spot ? of : whole;
  const tops = feeling ? [feeling] : tally(colored, feelingsOf, lang).slice(0, 3).map(([id]) => id);
  return {
    of: [...colored],
    listed: day || feeling || spot ? of : [],
    paint,
    labels: labels.sort((a, b) => (a.at ? SPOTS.indexOf(a.at) : SPOTS.length) - (b.at ? SPOTS.indexOf(b.at) : SPOTS.length)),
    tops,
    tint: feeling ?? (day ? onDay.flatMap(feelingsOf).at(-1) : tally(list, feelingsOf, lang)[0]?.[0]) ?? null,
  };
}

/** The months with something saved, and this one, the oldest first. */
export function monthsOf(checkIns: readonly CheckIn[], today: string): string[] {
  return [...new Set([today.slice(0, 7), ...checkIns.map((c) => dayKeyOfIso(c.createdAt).slice(0, 7))])].sort();
}

/**
 * The journal's way to say what is open. It knows single sensations and no places in the body, so a place goes along
 * only when one sensation accounts for everything listed.
 */
export function filterOf(listed: readonly CheckIn[], month: string | null, { feeling, day, spot }: Open): Filter {
  const [year, number] = (month ?? '').split('-').map(Number);
  const dates = day ? { from: day, to: day } : month ? { from: `${month}-01`, to: `${month}-${new Date(year, number, 0).getDate()}` } : {};
  const felt = spot ? [...new Set(listed.flatMap(bodyOf).filter((s) => spotOf(s) === spot))] : [];
  return {
    ...dates,
    ...(feeling && { feeling, ...(findFamily(feeling) && { broadOnly: true }) }),
    ...(felt.length === 1 && { sensation: felt[0] }),
  };
}
