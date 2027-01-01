// What a person has recorded, ready to be drawn. Nothing here scores a feeling or suggests a cause.
// A feeling, a sensation, a person or a place counts once per check-in.
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { dayKeyOfIso } from '../../domain/dates';
import type { Filter } from '../../domain/filter';
import { findFamily, findSensation, nameOf, sensationKey, type Language } from '../../domain/vocabulary';
import { partOf, whenOf, type Part } from '../../domain/when';
import { feelingColor } from '../wheel/wheelColors';

export type DayPart = Part | 'allDay';
export const dayPartOf = (c: CheckIn): DayPart => (c.allDay ? 'allDay' : partOf(whenOf(c).minutes));

/** The places on the drawing of the body, from the top down. What is felt all over has none. */
export const SPOTS = ['face', 'breath', 'arms', 'chest', 'stomach', 'hands'] as const;
export type Spot = (typeof SPOTS)[number];

/** Where a mark is drawn, from the top down, and the spot a finger finds it at. A face is too small for a finger on each part of it. */
const PLACES = { brow: 'face', eyes: 'face', face: 'face', jaw: 'face', throat: 'breath', arms: 'arms', breath: 'breath', chest: 'chest', stomach: 'stomach', hands: 'hands' } as const satisfies Record<string, Spot>;
export type Place = keyof typeof PLACES;
const ORDER = Object.keys(PLACES) as Place[];
/** Those that are felt somewhere else than the group they are listed in says. */
const CLOSER: Record<string, Place> = {
  'body.furrowed-brow': 'brow',
  'body.watery-eyes': 'eyes',
  'body.heavy-eyes': 'eyes',
  'body.tight-jaw': 'jaw',
  'body.tight-throat': 'throat',
  'body.clenched-fists': 'hands',
  'body.restless-hands': 'hands',
  'body.cold-hands': 'hands',
};

export const bodyOf = (c: Pick<CheckIn, 'entries'>): string[] => [...new Set(sensationsOf(c).map(sensationKey))];

export function placeOf(sensation: string): Place | null {
  const area = findSensation(sensation)?.area;
  return CLOSER[sensation] ?? ORDER.find((s) => s === area) ?? null;
}

export function spotOf(sensation: string): Spot | null {
  const place = placeOf(sensation);
  return place && PLACES[place];
}

/** Sensations by the place they are felt at. Those felt all over are left out. */
export const byPlace = (sensations: readonly string[]): [Place, string[]][] =>
  ORDER.map((at): [Place, string[]] => [at, sensations.filter((s) => placeOf(s) === at)]).filter(([, here]) => here.length > 0);

/** From the top of the body down, so no line to a word crosses another. What is felt all over comes last. */
const topDown = (labels: Beside[]): Beside[] => {
  const height = (l: Beside) => (l.at ? ORDER.indexOf(l.at) : ORDER.length);
  return labels.sort((a, b) => height(a) - height(b));
};

const feltAt = (c: CheckIn, spot: Spot) => bodyOf(c).some((s) => spotOf(s) === spot);

/** How many check-ins hold each id, the most first. Ties go by name, so the order never changes by itself. */
export function tally(list: readonly CheckIn[], of: (c: CheckIn) => readonly string[], lang: Language): [id: string, count: number][] {
  const counts = new Map<string, number>();
  for (const c of list) for (const id of new Set(of(c))) counts.set(id, (counts.get(id) ?? 0) + 1);
  const byName = new Intl.Collator(lang).compare;
  return [...counts].sort((a, b) => b[1] - a[1] || byName(nameOf(a[0], lang), nameOf(b[0], lang)));
}

/** The feelings that colored each place on the body, and all of it for what was felt all over. With `only`, just that one. */
export type Paint = Partial<Record<Place | 'body', string[]>>;
export function paintOf(list: readonly Pick<CheckIn, 'entries'>[], only?: string | null): Paint {
  const out: Paint = {};
  for (const c of list) {
    for (const place of new Set(bodyOf(c).map((s) => placeOf(s) ?? 'body'))) {
      out[place] = [...new Set([...(out[place] ?? []), ...(only ? [only] : feelingsOf(c))])];
    }
  }
  return out;
}

/** The same with the colors of the feelings in place of their ids. */
export function inColor(paint: Paint): Paint {
  return Object.fromEntries(Object.entries(paint).map(([place, felt]) => [place, [...new Set(felt.flatMap((f) => feelingColor(f) ?? []))]]));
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
  at: Place | null;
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
  const paint: Paint = Object.fromEntries(Object.entries(paintOf(of, feeling)).filter(([place]) => !spot || PLACES[place as Place] === spot));
  const isOpen = (s: string) => !spot || spotOf(s) === spot;
  const often = tally(of, (c) => bodyOf(c).filter(isOpen), lang);
  const times = (n: number) => (feeling ? { n, of: whole.length } : undefined);

  let labels: Beside[];
  if (day) {
    // The feelings of a check-in belong to all of it, so they are named once for the day and not again at each place. The paint says which was where.
    const early = [...of].reverse();
    const felt = [...new Set(early.flatMap(bodyOf))].filter(isOpen);
    const over = felt.filter((s) => !placeOf(s));
    const feelings = [...new Set(early.flatMap(feelingsOf))];
    labels = byPlace(felt).map(([at, sensations]) => ({ key: at, at, sensations, feelings: [] }));
    if (over.length > 0) labels.push({ key: 'over', at: null, sensations: over, feelings: [] });
    // With neither, there was a note.
    if (feelings.length > 0 || (labels.length === 0 && of.length > 0)) labels.push({ key: 'felt', at: null, sensations: [], feelings });
  } else if (spot) {
    labels = often.map(([id, n]) => ({
      key: id,
      at: placeOf(id),
      sensations: [id],
      feelings: feeling ? [] : tally(of.filter((c) => bodyOf(c).includes(id)), feelingsOf, lang).map(([f]) => f),
      times: times(n),
    }));
  } else {
    labels = byPlace(often.map(([id]) => id)).map(([at, sensations]) => ({
      key: at,
      at,
      sensations,
      feelings: [],
      times: times(of.filter((c) => bodyOf(c).some((s) => placeOf(s) === at)).length),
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
    labels: topDown(labels),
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
