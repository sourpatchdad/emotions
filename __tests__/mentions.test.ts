import type { CheckIn } from '../src/storage/types';
import { isMentioned, mentions } from '../src/features/journal/mentions';

const at = (who: string | null, where: string | null = null) => ({ who, where }) as CheckIn;
const names = (list: CheckIn[], kind: 'who' | 'where') => mentions(list, kind).map((m) => `${m.name} ${m.count}`);

it('needs three check-ins before a name shows', () => {
  expect(names([at('Sam'), at('Sam')], 'who')).toEqual([]);
  expect(names([at('Sam'), at('Sam'), at('Sam')], 'who')).toEqual(['Sam 3']);
});

it('counts one person under every spelling and shows the newest', () => {
  expect(names([at('Mam\u00e1'), at('mama '), at('MAMA.')], 'who')).toEqual(['Mam\u00e1 3']);
});

it('counts each person when several are noted, once per check-in', () => {
  const list = [at('Sam, Mom and Lee'), at('Mom & sam, Sam'), at('Sam y Mom'), at('Lee')];
  expect(names(list, 'who')).toEqual(['Mom 3', 'Sam 3']);
  expect(names([at('Ana e Isabel'), at('Isabel'), at('isabel')], 'who')).toEqual(['Isabel 3']);
});

it('does not split names that only contain those letters, or places', () => {
  expect(names([at('Andy'), at('Andy'), at('Andy')], 'who')).toEqual(['Andy 3']);
  const cafe = at(null, 'Bread and Butter');
  expect(names([cafe, cafe, cafe], 'where')).toEqual(['Bread and Butter 3']);
});

it('leaves out sentences', () => {
  const note = at('everyone I have ever worked with at once');
  expect(names([note, note, note], 'who')).toEqual([]);
});

it('keeps the six noted most, in alphabetical order rather than by count', () => {
  const list = ['G', 'F', 'E', 'D', 'C', 'B', 'A'].flatMap((n, i) => Array.from({ length: 3 + i }, () => at(n)));
  expect(names(list, 'who')).toEqual(['A 9', 'B 8', 'C 7', 'D 6', 'E 5', 'F 4']);
});

it('tells a person from a place with the same name', () => {
  expect(isMentioned(at('Paris'), { kind: 'who', key: 'paris' })).toBe(true);
  expect(isMentioned(at('Paris'), { kind: 'where', key: 'paris' })).toBe(false);
});
