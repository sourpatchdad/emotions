import type { CheckIn } from '../../src/domain/checkIn';
import { contentsOf, type Contents, type ContentsOptions, type Fields } from '../../src/features/sharing/contents';
import i18n from '../../src/i18n';

/** A made-up check-in at a local time. */
export const checkIn = (id: string, at: Date, more: Partial<CheckIn> = {}): CheckIn => ({
  id, createdAt: at.toISOString(), direction: 'inside-out', entries: [], who: null, what: null, where: null, ...more,
});

export const feels = (nuanceId: string) => ({ coreId: nuanceId.split('.')[0], nuanceId, symptomId: null });
export const broad = (coreId: string) => ({ coreId, nuanceId: null, symptomId: null });
export const senses = (symptomId: string) => ({ coreId: null, nuanceId: null, symptomId });

/** One of every kind of entry, over two days. */
export const SAMPLE: CheckIn[] = [
  checkIn('body', new Date(2026, 2, 4, 8, 0), { entries: [senses('body.tight-chest')], direction: 'outside-in' }),
  checkIn('full', new Date(2026, 2, 3, 9, 5), {
    entries: [feels('fear.worried'), broad('joy'), senses('body.racing-heart')], who: 'Sam', what: 'Long meeting', where: 'Office',
  }),
  checkIn('note', new Date(2026, 2, 3, 12, 0), { what: 'Slow day', allDay: true }),
];

/** What each switch lets through, in SAMPLE. */
export const SHOWS: Record<keyof Fields, RegExp> = {
  dates: /March|2026/,
  times: /9:05|8:00|All day/,
  feelings: /Worried|Joy/,
  sensations: /Tight chest|Racing heart/,
  notes: /Long meeting|Slow day/,
  people: /Sam/,
  places: /Office/,
};

export const written = (list: readonly CheckIn[], more: Partial<ContentsOptions> = {}): Contents =>
  contentsOf(list, { fields: EVERYTHING, summary: false, lang: 'en', locale: 'en-US', t: i18n.t, ...more });

export const EVERYTHING: Fields = { dates: true, times: true, feelings: true, sensations: true, notes: true, people: true, places: true };
export const without = (...off: (keyof Fields)[]): Fields => ({ ...EVERYTHING, ...Object.fromEntries(off.map((f) => [f, false])) });
