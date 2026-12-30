// The people and places noted in a set of check-ins. Counts only: this shows what was
// written down together and never says that one thing caused another.
import type { CheckIn } from './checkIn';

export type Kind = 'who' | 'where';
export type Mention = {
  kind: Kind;
  /** The text with capitals, accents and spacing evened out; the same for every spelling. */
  key: string;
  /** The most recent spelling. */
  name: string;
  /** Check-ins that note it. */
  count: number;
};

/** Fewer than this is a coincidence, and one hard day should not look like a pattern. */
export const LEAST = 3;
const MOST = 6;
/** Longer than this and it is a note, not a name. */
const LONGEST = 32;

/** "Sam, Mom and Lee" is three people. Places keep their "and": it is often in the name. */
const BETWEEN_PEOPLE = /\s*[,;&+/]\s*|\s+(?:and|y)\s+|\s+e\s+(?=h?i)/i;

function keyOf(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/[.!]+$/, '')
    .trim()
    .toLowerCase();
}

/** The names one check-in notes, each once. */
function namesIn(checkIn: CheckIn, kind: Kind): Map<string, string> {
  const out = new Map<string, string>();
  const text = checkIn[kind];
  if (!text) return out;
  for (const part of kind === 'who' ? text.split(BETWEEN_PEOPLE) : [text]) {
    const name = part.trim();
    const key = keyOf(name);
    if (key && name.length <= LONGEST && !out.has(key)) out.set(key, name);
  }
  return out;
}

/**
 * Who or where came up in at least LEAST of `checkIns` (newest first). When there are too
 * many to show, the ones noted most stay, and the list is always in alphabetical order so it
 * does not read as a ranking.
 */
export function mentions(checkIns: readonly CheckIn[], kind: Kind, locale?: string, { least = LEAST, most = MOST } = {}): Mention[] {
  const found = new Map<string, Mention>();
  for (const c of checkIns) {
    namesIn(c, kind).forEach((name, key) => {
      const was = found.get(key);
      if (was) was.count += 1;
      else found.set(key, { kind, key, name, count: 1 });
    });
  }
  return [...found.values()]
    .filter((m) => m.count >= least)
    .sort((a, b) => b.count - a.count)
    .slice(0, most)
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}

export function isMentioned(checkIn: CheckIn, mention: Pick<Mention, 'kind' | 'key'>): boolean {
  return namesIn(checkIn, mention.kind).has(mention.key);
}
