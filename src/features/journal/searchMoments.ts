import type { CheckIn } from '../../storage/types';

/** Capitals and accents evened out, so "mama" finds "Mamá". */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const words = (text: string) => plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * The check-ins that hold every word typed, in what was written, who, where, or the names of the
 * feelings and body signals. A word matches from its start, so results narrow while typing.
 */
export function searchCheckIns(
  checkIns: readonly CheckIn[],
  query: string,
  nameOf: (id: string) => string,
): CheckIn[] {
  const wanted = words(query);
  if (wanted.length === 0) return [];
  return checkIns.filter((c) => {
    const names = c.entries.flatMap((e) => [e.coreId, e.nuanceId, e.symptomId].map(nameOf));
    const held = words([c.what, c.who, c.where, ...names].filter(Boolean).join(' '));
    return wanted.every((w) => held.some((h) => h.startsWith(w)));
  });
}
