import type { CheckIn } from '../../storage/types';

/** Longer than this and it is a note, not a name to tap again. */
const LONGEST = 32;

export type RecentContext = { who: string[]; where: string[] };

function same(text: string): string {
  return text.trim().toLocaleLowerCase();
}

/**
 * The people and places written most recently, for one-tap reuse. `checkIns` is newest
 * first. Spellings that differ only in capitals count as one, and the newest spelling wins.
 */
export function recentContext(checkIns: readonly CheckIn[], limit = 4): RecentContext {
  const pick = (field: 'who' | 'where') => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const c of checkIns) {
      const text = c[field]?.trim();
      if (!text || text.length > LONGEST || seen.has(same(text))) continue;
      seen.add(same(text));
      out.push(text);
      if (out.length === limit) break;
    }
    return out;
  };
  return { who: pick('who'), where: pick('where') };
}

export function sameText(a: string, b: string): boolean {
  return same(a) === same(b);
}
