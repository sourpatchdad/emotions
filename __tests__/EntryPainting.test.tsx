import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { EntryPainting } from '../src/features/journal/EntryPainting';
import { made } from './helpers/screen';

const AT = new Date(2026, 5, 10, 18, 40);
/** What is drawn, without the ids React makes up for each picture. */
const drawn = (node: React.ReactElement) => {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(node);
  });
  const text = JSON.stringify(tree.toJSON());
  act(() => tree.unmount());
  return text.replace(/_r_\w+?_/g, '');
};
const paint = (id: string, over = {}, at = AT) => drawn(<EntryPainting checkIn={made(id, at, over)} width={56} shape="round" />);

it('is the same picture every time', () => {
  expect(paint('a')).toBe(paint('a'));
});

it('does not change with the words written on a check-in', () => {
  expect(paint('a', { what: 'A note.', who: 'Someone', starred: true })).toBe(paint('a'));
});

it('gives each check-in its own, and follows its feelings and its hour', () => {
  const all = [
    paint('a'),
    paint('b'),
    paint('a', { entries: [{ coreId: 'fear', nuanceId: 'fear.anxious', symptomId: null }] }),
    paint('a', { entries: [] }),
    paint('a', {}, new Date(2026, 5, 10, 8)),
    paint('a', {}, new Date(2026, 5, 10, 23)),
  ];
  expect(new Set(all).size).toBe(all.length);
});
