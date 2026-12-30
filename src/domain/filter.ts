import { feelingsOf, sensationsOf, type CheckIn } from './checkIn';
import { dayKeyOfIso } from './dates';
import { isMentioned } from './people';
import { familyOf, findFamily, nameOf, plain, sensationKey, type Language } from './vocabulary';
import { partOf, whenOf, type Part } from './when';

/** What to show from the journal. Every part that is set has to match. */
export type Filter = {
  query?: string;
  /** A feeling id, or a family id for every feeling in it. */
  feeling?: string;
  /** Another feeling in the same check-in. */
  alsoFeeling?: string;
  /** With a family id: only check-ins that kept to the broad word. */
  broadOnly?: boolean;
  sensation?: string;
  /** A person or a place, as `people.ts` keys them. */
  who?: string;
  where?: string;
  starred?: boolean;
  /** First and last local day, both included. */
  from?: string;
  to?: string;
  part?: Part | 'allDay';
};

/** Whether two filters ask for the same but for the words typed. */
export function onlyTyped(a: Filter, b: Filter): boolean {
  return ([...Object.keys(a), ...Object.keys(b)] as (keyof Filter)[]).every((key) => key === 'query' || a[key] === b[key]);
}

export const isFiltered = (f: Filter): boolean =>
  Object.values(f).some((v) => v !== undefined && v !== false && v !== '');

const words = (text: string) => plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Check-ins never change in place, so what they hold is worked out once. */
const held: Record<Language, WeakMap<CheckIn, string[]>> = { en: new WeakMap(), es: new WeakMap() };

/** Everything a search looks through: the note, who, where, and the names of what was picked. */
function heldBy(c: CheckIn, lang: Language): string[] {
  const known = held[lang].get(c);
  if (known) return known;
  const feelings = feelingsOf(c);
  const families = feelings.map((id) => familyOf(id)?.id).filter((id): id is string => !!id);
  const names = [...new Set([...feelings, ...families, ...sensationsOf(c)])].map((id) => nameOf(id, lang));
  const found = words([c.what, c.who, c.where, ...names].filter(Boolean).join(' '));
  held[lang].set(c, found);
  return found;
}

export function matches(c: CheckIn, f: Filter, lang: Language): boolean {
  if (f.starred && !c.starred) return false;
  if (f.from || f.to) {
    const day = dayKeyOfIso(c.createdAt);
    if ((f.from && day < f.from) || (f.to && day > f.to)) return false;
  }
  if (f.part) {
    const part = c.allDay ? 'allDay' : partOf(whenOf(c).minutes);
    if (part !== f.part) return false;
  }
  if (f.feeling) {
    const broad = f.broadOnly ? undefined : findFamily(f.feeling);
    if (!feelingsOf(c).some((id) => (broad ? familyOf(id)?.id === broad.id : id === f.feeling))) return false;
  }
  if (f.alsoFeeling && !feelingsOf(c).includes(f.alsoFeeling)) return false;
  if (f.sensation) {
    const key = sensationKey(f.sensation);
    if (!sensationsOf(c).some((id) => sensationKey(id) === key)) return false;
  }
  if (f.who && !isMentioned(c, { kind: 'who', key: f.who })) return false;
  if (f.where && !isMentioned(c, { kind: 'where', key: f.where })) return false;
  if (f.query) {
    // A word matches from its start, so results narrow while typing.
    const inside = heldBy(c, lang);
    if (!words(f.query).every((w) => inside.some((h) => h.startsWith(w)))) return false;
  }
  return true;
}

/** The check-ins a filter lets through, in the order they came. */
export const applyFilter = (all: readonly CheckIn[], f: Filter, lang: Language): CheckIn[] =>
  isFiltered(f) ? all.filter((c) => matches(c, f, lang)) : [...all];
