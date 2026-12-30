import type { TFunction } from 'i18next';
import { keyToDate } from '../../domain/dates';
import type { Filter } from '../../domain/filter';
import { findFamily, nameOf, type Language } from '../../domain/vocabulary';
import { upperFirst } from '../../i18n/useLang';

export type FilterWord = { key: string; label: string; without: Filter };

/** Each part of a filter in a few words, with the filter that is left when it goes. The search has its own field. */
export function filterWords(f: Filter, t: TFunction, lang: Language, locale: string, name: (kind: 'who' | 'where', key: string) => string): FilterWord[] {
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
    const fmt = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' });
    const [from, to] = [f.from, f.to].map((d) => d && upperFirst(fmt.format(keyToDate(d)), locale));
    const label = from && to ? (f.from === f.to ? from : t('filter.range', { from, to })) : from ? t('filter.since', { from }) : t('filter.until', { to });
    out.push({ key: 'dates', label, without: { ...f, from: undefined, to: undefined } });
  }
  return out;
}
