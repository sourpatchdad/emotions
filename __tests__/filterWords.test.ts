import type { Filter } from '../src/domain/filter';
import { filterWords } from '../src/features/journal/filterWords';
import i18n from '../src/i18n';

const TODAY = '2026-10-22';
const dates = (f: Filter, lang: 'en' | 'es' = 'en') => {
  const [word] = filterWords(f, i18n.t, lang, lang === 'en' ? 'en-US' : 'es-US', TODAY, (_, key) => key);
  expect(word.without).toEqual({ from: undefined, to: undefined });
  return word.label;
};
beforeEach(() => i18n.changeLanguage('en'));

it('calls a span of days what it was called when it was chosen', async () => {
  expect(dates({ from: '2026-10-16', to: TODAY })).toBe('Last 7 days');
  expect(dates({ from: '2026-09-23', to: TODAY })).toBe('Last 30 days');
  expect(dates({ from: '2026-07-25', to: TODAY })).toBe('Last 90 days');
  await i18n.changeLanguage('es');
  expect(dates({ from: '2026-09-23', to: TODAY }, 'es')).toBe('Últimos 30 días');
});

it('says other dates as they are, with the year only when it is not all this year', () => {
  expect(dates({ from: '2026-09-23', to: '2026-10-21' })).toBe('Sep 23 to Oct 21');
  expect(dates({ from: '2026-10-02', to: '2026-10-02' })).toBe('Oct 2');
  expect(dates({ from: '2025-12-30', to: '2026-01-02' })).toBe('Dec 30, 2025 to Jan 2, 2026');
  expect(dates({ from: '2025-12-30' })).toBe('Since Dec 30, 2025');
  expect(dates({ to: '2026-10-21' })).toBe('Until Oct 21');
});
