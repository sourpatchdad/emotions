import React from 'react';
import renderer, { act } from 'react-test-renderer';
import type { CheckIn } from '../src/domain/checkIn';
import { useEdits } from '../src/ui/entry/useEdits';

jest.mock('../src/settings/store', () => {
  const kept = new Map<string, string>();
  return { kept, readSetting: (key: string) => kept.get(key) ?? null, writeSetting: (key: string, value: string) => !!kept.set(key, value) };
});
const { kept: mockSettings } = jest.requireMock<{ kept: Map<string, string> }>('../src/settings/store');

const made = (what: string, over: Partial<CheckIn> = {}): CheckIn => ({
  id: 'a', createdAt: '2026-06-10T12:00:00.000Z', direction: 'inside-out', entries: [{ coreId: 'joy', nuanceId: 'joy.grateful', symptomId: null }], who: null, what, where: 'Home', ...over,
});
const LONELY = [{ coreId: 'sadness', nuanceId: 'sadness.lonely', symptomId: null }];

let edits: ReturnType<typeof useEdits>;
let page: renderer.ReactTestRenderer;
function Probe({ checkIn, on }: { checkIn: CheckIn | null; on?: boolean }) {
  edits = useEdits(checkIn, on);
  return null;
}
const open = (checkIn = made('First')) => act(() => void (page = renderer.create(<Probe checkIn={checkIn} />)));
const saved = (what: string) => act(() => page.update(<Probe checkIn={made(what)} />));
/** The app closes and opens again. */
function reopen(checkIn = made('First')) {
  act(() => jest.advanceTimersByTime(500));
  act(() => page.unmount());
  open(checkIn);
}

beforeEach(() => {
  jest.useFakeTimers();
  mockSettings.clear();
  open();
});
afterEach(() => jest.useRealTimers());

it('saves only the field that was typed in', () => {
  act(() => edits.set('what', 'Mine'));
  act(() => page.update(<Probe checkIn={made('First', { who: 'Lee' })} />));
  expect(edits.text).toEqual({ who: 'Lee', what: 'Mine', where: 'Home' });
  expect(edits.changes).toEqual({ what: 'Mine' });
});

it.each([['a letter typed and taken back', ['First!', 'First']], ['a space at the end', ['First ']]])('does not count %s as an edit, and shows newer words', (_case, typed) => {
  for (const value of typed) act(() => edits.set('what', value));
  expect(edits.text.what).toBe(typed.at(-1));
  expect(edits.changed).toBe(false);
  saved('Changed elsewhere');
  expect(edits.text.what).toBe('Changed elsewhere');
  expect(edits.changed).toBe(false);
});

it('brings back every unsaved change after the app closed, and says they are from before', () => {
  act(() => {
    edits.set('what', 'Half a change');
    edits.setWhen({ day: '2026-06-09', minutes: 600 });
    edits.setEntries(LONELY);
  });
  expect(edits.fromBefore).toBe(false);
  reopen();
  expect(edits.text.what).toBe('Half a change');
  expect(edits.fromBefore).toBe(true);
  expect(edits.changes).toEqual({ what: 'Half a change', entries: LONELY, when: { createdAt: new Date(2026, 5, 9, 10).toISOString(), allDay: false } });
});

it('keeps nothing once the change is saved, discarded or deleted with its check-in', () => {
  act(() => edits.set('what', 'Second'));
  act(() => jest.advanceTimersByTime(500));
  expect(mockSettings.get('unsaved.a')).toContain('Second');
  saved('Second');
  expect(mockSettings.get('unsaved.a')).toBe('');

  act(() => edits.set('what', 'Third'));
  act(() => jest.advanceTimersByTime(500));
  act(() => edits.clear());
  expect(mockSettings.get('unsaved.a')).toBe('');

  act(() => edits.set('what', 'Fourth'));
  act(() => jest.advanceTimersByTime(500));
  act(() => page.update(<Probe checkIn={made('Second')} on={false} />));
  expect(mockSettings.get('unsaved.a')).toBe('');
});

describe('changed here and somewhere else', () => {
  const FEAR = [{ coreId: 'fear', nuanceId: null, symptomId: null }];
  const CHEST = { coreId: null, nuanceId: null, symptomId: 'body.tight-chest' };
  const show = (checkIn: CheckIn) => act(() => page.update(<Probe checkIn={checkIn} />));
  const fields = () => edits.conflicts.map((c) => c.field);

  it('never lets a recovered draft replace a newer saved note, and keeps both until one is chosen', () => {
    act(() => edits.set('what', 'My draft'));
    reopen(made('Newer, saved elsewhere'));
    expect(edits.conflicts).toEqual([{ field: 'what', saved: 'Newer, saved elsewhere', mine: 'My draft' }]);
    expect(edits.changes).toEqual({});
    // Still both after the app closes once more.
    reopen(made('Newer, saved elsewhere'));
    expect(edits.conflicts).toEqual([{ field: 'what', saved: 'Newer, saved elsewhere', mine: 'My draft' }]);
  });

  it.each([
    ['saved', 'Theirs', {}],
    ['mine', 'Mine', { what: 'Mine' }],
    ['both', 'Theirs\n\nMine', { what: 'Theirs\n\nMine' }],
  ] as const)('is settled by keeping %s', (choice, note, changes) => {
    act(() => edits.set('what', 'Mine'));
    saved('Theirs');
    act(() => edits.choose('what', choice));
    expect(edits.text.what).toBe(note);
    expect(edits.changes).toEqual(changes);
    expect(edits.conflicts).toEqual([]);
  });

  it('asks again when it is saved somewhere else once more after a choice', () => {
    act(() => edits.set('what', 'Mine'));
    saved('Theirs');
    act(() => edits.choose('what', 'mine'));
    saved('Theirs again');
    expect(edits.conflicts).toEqual([{ field: 'what', saved: 'Theirs again', mine: 'Mine' }]);
  });

  it.each<[string, () => void, Partial<CheckIn>, string]>([
    ['a note', () => edits.set('what', 'Mine'), { what: 'Theirs' }, 'what'],
    ['a person', () => edits.set('who', 'Sam'), { who: 'Lee' }, 'who'],
    ['a place', () => edits.set('where', 'Work'), { where: null }, 'where'],
    ['the time', () => edits.setWhen({ day: '2026-06-09', minutes: 600 }), { createdAt: '2026-06-01T12:00:00.000Z' }, 'when'],
    ['the whole day', () => edits.setWhen({ day: '2026-06-09', minutes: 600 }), { allDay: true }, 'when'],
    ['the feelings', () => edits.setEntries(LONELY), { entries: FEAR }, 'feelings'],
    ['the sensations', () => edits.setEntries([...made('').entries, CHEST]), { entries: [...made('').entries, { ...CHEST, symptomId: 'body.tight-jaw' }] }, 'sensations'],
  ])('notices %s changed in both, live and after reopening', (_case, change, elsewhere, field) => {
    act(change);
    show(made('First', elsewhere));
    expect(fields()).toEqual([field]);
    reopen(made('First', elsewhere));
    expect(fields()).toEqual([field]);
    act(() => edits.choose(field as never, 'saved'));
    expect(edits.changed).toBe(false);
  });

  it('puts different fields together with no question', () => {
    act(() => edits.set('what', 'My note'));
    show(made('First', { who: 'Lee', where: 'Work', entries: LONELY }));
    expect(edits.conflicts).toEqual([]);
    expect(edits.text).toEqual({ who: 'Lee', what: 'My note', where: 'Work' });
    expect(edits.changes).toEqual({ what: 'My note' });
  });

  it('puts new feelings from one place and new sensations from another together', () => {
    act(() => edits.setEntries([...made('').entries, CHEST]));
    show(made('First', { entries: LONELY }));
    expect(edits.conflicts).toEqual([]);
    expect(edits.changes).toEqual({ entries: [...LONELY, CHEST] });
  });

  it('keeps an older check-in in the shape it has when only another word changes', () => {
    const PAIR = { coreId: 'joy', nuanceId: 'joy.excited', symptomId: 'joy.excited.racing-heart' };
    show(made('First', { entries: [PAIR] }));
    act(() => edits.setEntries([PAIR, ...LONELY]));
    expect(edits.changes.entries).toEqual([PAIR, ...LONELY]);
  });

  it('has no question when both say the same', () => {
    act(() => {
      edits.set('what', 'Same words');
      edits.setEntries(LONELY);
    });
    show(made('Same words ', { entries: LONELY }));
    expect(edits.changed).toBe(false);
    expect(edits.conflicts).toEqual([]);
    act(() => edits.set('what', 'Same words, and more'));
    expect(edits.conflicts).toEqual([]);
    expect(edits.changes).toEqual({ what: 'Same words, and more' });
  });
});

it.each(['?', '{"at":1}', '{"at":"2026-06-10","value":"{"}', '{"at":"2026-06-10","value":"{\\"what\\":3,\\"when\\":{\\"value\\":{\\"day\\":\\"x\\"}},\\"entries\\":7}"}'])('drops what it cannot read: %s', (raw) => {
  act(() => page.unmount());
  mockSettings.set('unsaved.a', raw);
  open();
  expect(edits.changed).toBe(false);
  expect(mockSettings.get('unsaved.a')).toBe('');
});

it('never carries words from one check-in to the next', () => {
  const show = (checkIn: CheckIn | null) => act(() => page.update(<Probe checkIn={checkIn} />));
  act(() => edits.set('what', 'About the first'));
  act(() => jest.advanceTimersByTime(500));
  show(null); // Deleted in another tab.
  expect(edits.changed).toBe(false);
  expect(mockSettings.get('unsaved.a')).toBe('');
  show(made('Second', { id: 'b' }));
  act(() => jest.advanceTimersByTime(500));
  expect(edits.text.what).toBe('Second');
  expect(edits.changed).toBe(false);
  expect(mockSettings.get('unsaved.b')).toBeFalsy();
});

it('does not call a change made just now an earlier one, when the kept ones no longer count', () => {
  act(() => page.unmount());
  mockSettings.set('unsaved.a', JSON.stringify({ at: '2026-06-10', value: JSON.stringify({ entries: { value: [], over: 'other' }, what: { value: 'First', over: 'First' } }) }));
  open();
  act(() => edits.set('what', 'Just now'));
  expect(edits.fromBefore).toBe(false);
});
