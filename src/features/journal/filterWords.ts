import type { TFunction } from 'i18next';
import { keyToDate, shiftDays } from '../../domain/dates';
import type { Filter } from '../../domain/filter';
import { findFamily, nameOf, type Language } from '../../domain/vocabulary';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst } from '../../i18n/useLang';

export type FilterWord = { key: string; label: string; without: Filter };

/** The spans of days a filter offers with one tap. */
export const SPANS = [7, 30, 90] as const;
export const spanStart = (today: string, days: number) => shiftDays(today, 1 - days);

/**
 * Each part of a filter in a few words, with the filter that is left when it goes. The search has its own field.
 * Dates say no more than they need: a span keeps the name it was chosen by, and this year goes without its number.
 */
export function filterWords(f: Filter, t: TFunction, lang: Language, locale: string, today: string, name: (kind: 'who' | 'where', key: string) => string): FilterWord[] {
  const out: FilterWord[] = [];
  const add = (key: keyof Filter, label: string) => out.push({ key, label, without: { ...f, [key]: undefined } });
  const just = (id: string) => t('checkIn.keep', { name: nameOf(id, lang) });
  if (f.feeling) {
    const label = f.broadOnly ? just(f.feeling) : nameOf(f.feeling, lang);
    out.push({ key: 'feeling', label, without: { ...f, feeling: undefined, broadOnly: undefined } });
  }
  if (f.alsoFeeling) add('alsoFeeling', findFamily(f.alsoFeeling) ? just(f.alsoFeeling) : nameOf(f.alsoFeeling, lang));
  if (f.sensation) add('sensation', nameOf(f.sensation, lang));
  if (f.who) add('who', name('who', f.who));
  if (f.where) add('where', name('where', f.where));
  if (f.part) add('part', t(`filter.${f.part}`));
  if (f.starred) add('starred', t('filter.starred'));
  if (f.from || f.to) {
    const span = f.to === today && SPANS.find((days) => f.from === spanStart(today, days));
    const thisYear = [f.from, f.to].every((d) => !d || d.slice(0, 4) === today.slice(0, 4));
    const fmt = dayFormat(locale, { month: 'short', day: 'numeric', year: thisYear ? undefined : 'numeric' });
    const [from, to] = [f.from, f.to].map((d) => d && upperFirst(fmt.format(keyToDate(d)), locale));
    const label = span ? t('filter.lastDays', { days: span }) : from && to ? (f.from === f.to ? from : t('filter.range', { from, to })) : from ? t('filter.since', { from }) : t('filter.until', { to });
    out.push({ key: 'dates', label, without: { ...f, from: undefined, to: undefined } });
  }
  return out;
}
