import { EARLIER_SIGNALS } from './earlierSignals';
import { FAMILIES, FEELINGS, type Family, type Feeling, type Words } from './feelings';
import { plain } from './search';
import { SENSATIONS, type Sensation } from './sensations';
import { BESIDE, SUGGESTIONS } from './suggestions';

export { FAMILIAR, FAMILIES, FEELINGS } from './feelings';
export type { Family, Feeling, Words } from './feelings';
export { plain, searchWords } from './search';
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

/** The sensations beside a family on the wheel, clockwise. */
export const sensationsBeside = (family: string): readonly Sensation[] => BESIDE[family].map((id) => sensationById.get(id)!);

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

const URGENT = new RegExp(
  [
    String.raw`\b(suicid\p{L}*|self[ -]?harm\p{L}*|(kill|hurt|harm|cut|hang)(t?ing)? myself|(want to|wanna) (die|be dead)|better off dead)\b`,
    String.raw`\b(end(ing)? my (own )?life|end(ing)? it all|tak(e|ing) my (own )?life|(don.?t|do not|no longer) (want to|wanna) (live|be alive|exist))\b`,
    String.raw`\b(matarme|me quiero matar|hacerme dano|lastimarme|cortarme|ahorcarme|autolesi\p{L}*|quiero morir\p{L}*|me quiero morir)\b`,
    String.raw`\b((quitarme|acabar con|terminar con) (la|mi) vida|no quiero (vivir|seguir viviendo|existir)|mejor muert[oa])\b`,
    // The same in another order or with another verb. What follows decides whether it is about something else.
    String.raw`\b(can.?t|cannot) wait to (die|be dead)(?=\s*($|[^\p{L}\s]|(and|but|so|because|i)\b))`,
    String.raw`\bme quisiera morir\b|\bme (quiero|quisiera|voy a) (hacer dano|ahorcar|quitar la vida)\b`,
    String.raw`\bme (quiero|quisiera|voy a) (lastimar|cortar)(?=\s*($|[^\p{L}\s]))`,
    String.raw`\bme (quiero|quisiera|voy a) cortar (el|la|los|las) (venas?|munecas?|brazos?|piernas?|piel|cuello|garganta)\b`,
    String.raw`(^|[^\p{L}\s]\s*|\b(?!no\s)\p{L}+\s+)me (quisiera|voy a) matar\b(?!\s+(\p{L}+(ando|iendo|yendo)|de risa|por eso)\b)`,
    '^(die|dying|morir|morirme)$',
  ].join('|'),
  'u',
);

/** Whether what someone typed may mean they are not safe. The app then says where help is, above the full lists of words. */
export const mayBeUrgent = (query: string): boolean => URGENT.test(plain(query));
