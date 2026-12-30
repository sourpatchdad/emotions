// What a person has recorded, counted. Nothing here compares periods, scores a feeling or
// suggests a cause. A feeling, a sensation, a person or a place counts once per check-in.
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { dayKeyOfIso, shiftDays } from '../../domain/dates';
import { applyFilter, type Filter } from '../../domain/filter';
import { LEAST, mentions, type Mention } from '../../domain/people';
import { nameOf, sensationKey, type Language } from '../../domain/vocabulary';
import { PARTS, partOf, whenOf, type Part } from '../../domain/when';

export const RANGES = ['7', '30', '90', 'all'] as const;
export type Range = (typeof RANGES)[number];

/** The first and last local day of a range that ends today. Empty for all time. */
export type Span = Pick<Filter, 'from' | 'to'>;

export function spanOf(range: Range, today: string): Span {
  return range === 'all' ? {} : { from: shiftDays(today, 1 - Number(range)), to: today };
}

export type Word = { id: string; kind: 'feeling' | 'sensation'; name: string; count: number };
type Named = Pick<Word, 'name' | 'count'>;
export type DayPart = Part | 'allDay';

/** `count` of the `total` check-ins that hold `given` also hold `other`. */
export type Pair = { given: Word; other: Word; count: number; total: number };

export type Patterns = {
  checkIns: number;
  /** Days with at least one check-in. */
  days: number;
  starred: number;
  /** Too few check-ins to say anything beyond the counts. */
  few: boolean;
  feelings: Word[];
  sensations: Word[];
  /** Two feelings in one check-in, told from the one recorded less often. */
  together: Pair[];
  /** A sensation in the same check-in as a feeling, told from the feeling. */
  inBody: Pair[];
  parts: { part: DayPart; count: number }[];
  people: Mention[];
  places: Mention[];
  /** Words with no check-in before the range. Empty when nothing was recorded before it. */
  firsts: Word[];
};

const DAY_PARTS: readonly DayPart[] = [...(Object.keys(PARTS) as Part[]), 'allDay'];

const bodyKeys = (c: CheckIn) => sensationsOf(c).map(sensationKey);

function add<K>(counts: Map<K, number>, key: K) {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

/** Counts for pairs of ids, one map inside another so an id can hold any character. */
type PairCounts = Map<string, Map<string, number>>;

function addPair(counts: PairCounts, a: string, b: string) {
  let inner = counts.get(a);
  if (!inner) counts.set(a, (inner = new Map()));
  add(inner, b);
}

/** `all` is every check-in, newest first. `today` is a local day. */
export function patternsOf(all: readonly CheckIn[], range: Range, today: string, lang: Language): Patterns {
  const span = spanOf(range, today);
  const inRange = applyFilter(all, span, lang);

  const days = new Set<string>();
  const feelingCounts = new Map<string, number>();
  const bodyCounts = new Map<string, number>();
  const partCounts = new Map<DayPart, number>();
  const feelingPairs: PairCounts = new Map();
  const bodyPairs: PairCounts = new Map();
  let starred = 0;

  for (const c of inRange) {
    const feelings = feelingsOf(c).sort();
    const body = bodyKeys(c);
    days.add(dayKeyOfIso(c.createdAt));
    add(partCounts, c.allDay ? 'allDay' : partOf(whenOf(c).minutes));
    if (c.starred) starred += 1;
    for (const id of body) add(bodyCounts, id);
    feelings.forEach((id, i) => {
      add(feelingCounts, id);
      for (const other of feelings.slice(i + 1)) addPair(feelingPairs, id, other);
      for (const other of body) addPair(bodyPairs, id, other);
    });
  }

  const byName = new Intl.Collator(lang).compare;
  const byCount = (a: Named, b: Named) => b.count - a.count || byName(a.name, b.name);
  const wordsIn = (counts: Map<string, number>, kind: Word['kind']): Map<string, Word> =>
    new Map([...counts].map(([id, count]) => [id, { id, kind, name: nameOf(id, lang), count }]));
  const feelingWords = wordsIn(feelingCounts, 'feeling');
  const bodyWords = wordsIn(bodyCounts, 'sensation');

  const pairsIn = (counts: PairCounts, others: Map<string, Word>, tell: (a: Word, b: Word) => [given: Word, other: Word]) =>
    [...counts]
      .flatMap(([a, inner]) =>
        [...inner]
          .filter(([, count]) => count >= LEAST)
          .map(([b, count]): Pair => {
            const [given, other] = tell(feelingWords.get(a)!, others.get(b)!);
            return { given, other, count, total: given.count };
          }),
      )
      .sort((x, y) => y.count - x.count || x.total - y.total || byName(x.given.name, y.given.name) || byName(x.other.name, y.other.name));

  const feelings = [...feelingWords.values()].sort(byCount);
  const sensations = [...bodyWords.values()].sort(byCount);

  const earlier = span.from ? applyFilter(all, { to: shiftDays(span.from, -1) }, lang) : [];
  const known = new Set(earlier.flatMap((c) => [...feelingsOf(c), ...bodyKeys(c)]));

  const noted = (kind: Mention['kind']) => mentions(inRange, kind, lang, { most: Infinity }).sort(byCount);

  return {
    checkIns: inRange.length,
    days: days.size,
    starred,
    few: inRange.length < LEAST,
    feelings,
    sensations,
    together: pairsIn(feelingPairs, feelingWords, (a, b) => (byCount(a, b) <= 0 ? [b, a] : [a, b])),
    inBody: pairsIn(bodyPairs, bodyWords, (feeling, sensation) => [feeling, sensation]),
    parts: DAY_PARTS.map((part) => ({ part, count: partCounts.get(part) ?? 0 })).filter((x) => x.count > 0),
    people: noted('who'),
    places: noted('where'),
    firsts: earlier.length > 0 ? [...feelings, ...sensations].filter((w) => !known.has(w.id)).sort(byCount) : [],
  };
}
