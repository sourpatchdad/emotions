import { EARLIER_SIGNALS } from './earlierSignals';
import { FAMILIES, FEELINGS, type Family, type Feeling, type Words } from './feelings';
import { SENSATIONS, type Sensation } from './sensations';
import { SUGGESTIONS } from './suggestions';

export { FAMILIAR, FAMILIES, FEELINGS } from './feelings';
export type { Family, Feeling, Words } from './feelings';
export { AREAS, SENSATIONS } from './sensations';
export type { AreaId, Sensation } from './sensations';

export type Language = keyof Words;

const familyById = new Map(FAMILIES.map((f) => [f.id, f]));
const feelingById = new Map(FEELINGS.map((f) => [f.id, f]));
const sensationById = new Map(SENSATIONS.map((s) => [s.id, s]));
const sensationBefore = new Map(SENSATIONS.flatMap((s) => (s.before ?? []).map((slug) => [slug, s.id] as const)));

export const findFamily = (id: string): Family | undefined => familyById.get(id);
export const findFeeling = (id: string): Feeling | undefined => feelingById.get(id);
export const findSensation = (id: string): Sensation | undefined => sensationById.get(id);

export const feelingsIn = (family: string): readonly Feeling[] => FEELINGS.filter((f) => f.family === family);

/** The family a saved feeling or family id is shown under today, or null for one this version does not know. */
export function familyOf(id: string): Family | null {
  return familyById.get(id) ?? familyById.get(feelingById.get(id)?.family ?? id.split('.')[0]) ?? null;
}

/**
 * One id for one sensation, however old the check-in is. Earlier versions filed the same clenched
 * jaw under two feelings; both count as `body.tight-jaw` here. An earlier signal with no match
 * today keeps the last part of its own id.
 */
export function sensationKey(id: string): string {
  if (sensationById.has(id)) return id;
  const slug = id.slice(id.lastIndexOf('.') + 1);
  return sensationBefore.get(slug) ?? `body.${slug}`;
}

const earlierByKey = new Map<string, Words>();
for (const [id, name] of Object.entries(EARLIER_SIGNALS)) {
  const key = sensationKey(id);
  if (!earlierByKey.has(key)) earlierByKey.set(key, name);
}

/** The name of anything a check-in can hold. One from a newer version is read out of its id. */
export function nameOf(id: string, lang: Language): string {
  const words = (familyById.get(id) ?? feelingById.get(id) ?? sensationById.get(id))?.name;
  return (words ?? EARLIER_SIGNALS[id] ?? earlierByKey.get(id))?.[lang] ?? id.split('.').at(-1)!.replace(/-/g, ' ');
}

export function meaningOf(id: string, lang: Language): string | null {
  return (familyById.get(id) ?? feelingById.get(id) ?? sensationById.get(id))?.meaning[lang] ?? null;
}

/** Feelings to offer beside these sensations. Those that come up for more than one lead. */
export function suggestedFeelings(sensations: readonly string[]): Feeling[] {
  const score = new Map<string, number>();
  for (const s of sensations) {
    (SUGGESTIONS[sensationKey(s)] ?? []).forEach((id, i) => score.set(id, (score.get(id) ?? 0) + 10 - i));
  }
  return [...score.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .flatMap(([id]) => feelingById.get(id) ?? []);
}

/** Lowercase, without accents, so "corazon" finds "Corazón". */
export const plain = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const URGENT =
  /\b(suicid\p{L}*|self[ -]?harm\p{L}*|(kill|hurt|harm|cut|cutting) myself|want to die|end my life|matarme|hacerme dano|lastimarme|quiero morir\p{L}*|quitarme la vida)\b|^(die|dying|morir|morirme)$/u;

/** Whether what someone typed may mean they are not safe. The app then says where help is, beside what it found. */
export const mayBeUrgent = (query: string): boolean => URGENT.test(plain(query));

type Found = { feelings: Feeling[]; sensations: Sensation[] };

/**
 * Words that match what someone typed, best first: names, then other words for the same thing,
 * then the family and meanings. Every word they typed has to begin a word somewhere in the entry, so
 * "fear" finds feelings of fear and not "carefree".
 */
export function searchWords(query: string, lang: Language): Found {
  const asked = plain(query).split(/\s+/).filter(Boolean);
  if (asked.length === 0) return { feelings: [], sensations: [] };
  const rank = (item: Feeling | Sensation): number => {
    const name = plain(item.name[lang]);
    const also = plain(item.also?.[lang] ?? '');
    const family = 'family' in item ? plain(familyById.get(item.family)?.name[lang] ?? '') : '';
    const inside = (text: string) => {
      const words = text.split(/[^\p{L}\p{N}']+/u);
      return (w: string) => words.some((x) => x.startsWith(w));
    };
    if (!asked.every(inside(`${name} ${also} ${family} ${plain(item.meaning[lang])}`))) return 0;
    if (name.startsWith(asked.join(' '))) return 4;
    if (asked.every(inside(name))) return 3;
    return asked.every(inside(also)) ? 2 : 1;
  };
  const best = <T extends Feeling | Sensation>(items: readonly T[]) =>
    items
      .map((item) => ({ item, r: rank(item) }))
      .filter((x) => x.r > 0)
      .sort((a, b) => b.r - a.r)
      .map((x) => x.item);
  return { feelings: best(FEELINGS), sensations: best(SENSATIONS) };
}
