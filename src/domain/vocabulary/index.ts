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

const URGENT = new RegExp(
  [
    String.raw`\b(suicid\p{L}*|self[ -]?harm\p{L}*|(kill|hurt|harm|cut|hang)(t?ing)? myself|(want to|wanna) (die|be dead)|better off dead)\b`,
    String.raw`\b(end(ing)? my (own )?life|end(ing)? it all|tak(e|ing) my (own )?life|(don.?t|do not|no longer) (want to|wanna) (live|be alive|exist))\b`,
    String.raw`\b(matarme|me quiero matar|hacerme dano|lastimarme|cortarme|ahorcarme|autolesi\p{L}*|quiero morir\p{L}*|me quiero morir)\b`,
    String.raw`\b((quitarme|acabar con|terminar con) (la|mi) vida|no quiero (vivir|seguir viviendo|existir)|mejor muert[oa])\b`,
    '^(die|dying|morir|morirme)$',
  ].join('|'),
  'u',
);

/** Whether what someone typed may mean they are not safe. The app then says where help is, beside what it found. */
export const mayBeUrgent = (query: string): boolean => URGENT.test(plain(query));

type Found = { families: Family[]; feelings: Feeling[]; sensations: Sensation[] };

const listOf = (text: string) => new Set(text.split(' '));
/** Words that say nothing about which feeling it is. */
const FILLER: Record<Language, ReadonlySet<string>> = {
  en: listOf(
    'i im ive id am is are was were be been being a an the and or but of to in on at for with it its this that these my me myself he she they we you do does did have has had feel feels feeling felt like just really very so kind sort bit little lot right now today about because some something someone get getting got all keep want wanted',
  ),
  es: listOf(
    'yo me mi mis estoy esta estan soy es son un una el la los las de del que y o en con por para siento siente tengo tiene hay muy como algo alguien lo le se te tu ahora hoy poco mas pero cuando porque he ha quiero',
  ),
};
/** Words that only sharpen another one, such as "not" in "not enough". */
const WEAK: Record<Language, ReadonlySet<string>> = {
  en: listOf('not no never too much many cant cannot dont wont without everything anything everyone nobody'),
  es: listOf('no sin nunca demasiado demasiada mucho mucha todo toda todos nadie ni puedo'),
};
const wordsIn = (text: string) => plain(text).replace(/['\u2019]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** "hurts" and "stressed" find "hurt" and "stress". */
const root = (word: string) => (word.length > 5 ? word.replace(/(ing|ed|ly|es|s)$/, '') : word.length > 4 ? word.replace(/s$/, '') : word);

/**
 * Words that match what someone typed, best first. People type sentences here, so words that say
 * nothing are passed over, and what matches the most of the rest is shown. A name counts more than
 * another word for the same thing, that more than the family, and that more than the meaning.
 */
export function searchWords(query: string, lang: Language): Found {
  const typed = [...new Set(wordsIn(query))];
  const telling = typed.filter((w) => !FILLER[lang].has(w));
  const asked = telling.length > 0 ? telling : typed;
  const strong = asked.some((w) => !WEAK[lang].has(w));
  const needed = (w: string) => !strong || !WEAK[lang].has(w);

  const scored = <T extends Family | Feeling | Sensation>(items: readonly T[]) =>
    items.map((item) => {
      const family = 'family' in item ? familyById.get(item.family) : undefined;
      const layers = [item.name[lang], item.also?.[lang] ?? '', family ? `${family.name[lang]} ${family.also[lang]}` : '', 'hue' in item ? '' : item.meaning[lang]].map(wordsIn);
      let matched = 0;
      let told = 0;
      let score = 0;
      for (const w of asked) {
        const layer = layers.findIndex((words) => words.some((x) => x.startsWith(w) || x === root(w)));
        if (layer < 0) continue;
        matched++;
        if (needed(w)) told++;
        score += 4 - layer;
      }
      return { item, matched: told > 0 ? matched : 0, score };
    });

  const all = { families: scored(FAMILIES), feelings: scored(FEELINGS), sensations: scored(SENSATIONS) };
  const most = Math.max(...Object.values(all).flatMap((list) => list.map((x) => x.matched)));
  const best = <T,>(list: { item: T; matched: number; score: number }[]) =>
    most === 0 ? [] : list.filter((x) => x.matched === most).sort((x, y) => y.score - x.score).map((x) => x.item);
  return { families: best(all.families), feelings: best(all.feelings), sensations: best(all.sensations) };
}
