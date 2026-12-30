import type { Language } from '../../i18n';
import { EMOTIONS, type Emotion, type Nuance, type Symptom } from './emotions';
import { EMOTIONS_ES } from './emotions.es';

export type { Language };

type Translation = { name: string; blurb: string };

const TRANSLATIONS: Record<Language, Record<string, Translation> | null> = {
  en: null,
  es: EMOTIONS_ES,
};

type PathEntry = { core: Emotion; nuance?: Nuance; symptom?: Symptom };

const PATHS = new Map<string, PathEntry>();
for (const core of EMOTIONS) {
  PATHS.set(core.id, { core });
  for (const nuance of core.children) {
    PATHS.set(nuance.id, { core, nuance });
    for (const symptom of nuance.symptoms) {
      PATHS.set(symptom.id, { core, nuance, symptom });
    }
  }
}

const cache = new Map<Language, Emotion[]>();

/** The emotion tree with names and blurbs in `lang`. Same shape and ids as EMOTIONS. */
export function getEmotions(lang: Language): Emotion[] {
  const table = TRANSLATIONS[lang];
  if (!table) return EMOTIONS;
  const cached = cache.get(lang);
  if (cached) return cached;
  const pick = <T extends { id: string; name: string; blurb: string }>(node: T): T => {
    const t = table[node.id];
    return t ? { ...node, name: t.name, blurb: t.blurb } : node;
  };
  const tree = EMOTIONS.map((core) => ({
    ...pick(core),
    children: core.children.map((nuance) => ({
      ...pick(nuance),
      symptoms: nuance.symptoms.map(pick),
    })),
  }));
  cache.set(lang, tree);
  return tree;
}

/** Localized name for any core, nuance or symptom id; falls back to English, then the id. */
export function labelFor(id: string, lang: Language): string {
  const localized = TRANSLATIONS[lang]?.[id]?.name;
  if (localized) return localized;
  const path = PATHS.get(id);
  if (!path) return id;
  return (path.symptom ?? path.nuance ?? path.core).name;
}

/** The English nodes on the path to `id`, or null for an unknown id. */
export function findPath(id: string): PathEntry | null {
  return PATHS.get(id) ?? null;
}
