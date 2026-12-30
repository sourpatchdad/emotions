import React from 'react';
import renderer, { act } from 'react-test-renderer';
import type { CheckIn } from '../src/domain/checkIn';
import { useSavedText } from '../src/ui/entry/useSavedText';

const made = (what: string): CheckIn => ({ id: 'a', createdAt: '2026-06-10T12:00:00.000Z', direction: 'inside-out', entries: [], who: null, what, where: 'Home' });

let words: ReturnType<typeof useSavedText>;
let page: renderer.ReactTestRenderer;
function Probe({ checkIn }: { checkIn: CheckIn }) {
  words = useSavedText(checkIn);
  return null;
}
const saved = (what: string) => act(() => page.update(<Probe checkIn={made(what)} />));

beforeEach(() => act(() => void (page = renderer.create(<Probe checkIn={made('First')} />))));

it('saves only the field that was typed in', () => {
  act(() => words.set('what', 'Mine'));
  saved('Changed elsewhere');
  expect(words.text).toEqual({ who: '', what: 'Mine', where: 'Home' });
  expect(words.changes).toEqual({ what: 'Mine' });
});

it.each([['a letter typed and taken back', ['First!', 'First']], ['a space at the end', ['First ']]])('does not count %s as an edit, and shows newer words', (_case, typed) => {
  for (const value of typed) act(() => words.set('what', value));
  expect(words.text.what).toBe(typed.at(-1));
  expect(words.changed).toBe(false);
  saved('Changed elsewhere');
  expect(words.text.what).toBe('Changed elsewhere');
  expect(words.changed).toBe(false);
});
