import React from 'react';
import { act } from 'react-test-renderer';
import type { CheckIn } from '../src/domain/checkIn';
import { dayKey } from '../src/domain/dates';
import { EntrySheet } from '../src/features/journal/EntrySheet';
import JournalScreen, { byDay, byMonth } from '../src/features/journal/JournalScreen';
import i18n from '../src/i18n';
import { ContextFields } from '../src/ui/entry/ContextFields';
import { BodyIcon, PersonIcon, PlaceIcon } from '../src/ui/Icons';
import { SearchField } from '../src/ui/SearchField';
import { StorageUnreadableError } from '../src/storage/store';
import { light } from '../src/theme';
import { memoryStore } from './helpers/memoryStore';
import { made, show } from './helpers/screen';

const mockConfirm = jest.fn((_: unknown, yes: () => void) => yes());
jest.mock('../src/ui/dialog', () => ({ confirmDestructive: (text: unknown, yes: () => void) => mockConfirm(text, yes) }));
jest.mock('../src/features/sharing/ShareSheet', () => ({ ShareSheet: () => null }));

// Things land at once here. How they move on the way is in unfold.test.tsx.
jest.mock('../src/ui/useReduceMotion', () => ({ useReduceMotion: () => true }));

const t = (key: string, options = {}) => i18n.t(key, options) as string;
const today = new Date();
const ago = (days: number, hour = 9) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - days, hour);
const entries = [{ coreId: 'fear', nuanceId: 'fear.anxious', symptomId: null }];
const some: CheckIn[] = [
  made('a', ago(1, 20), { what: 'Called Mom', who: 'Mom' }),
  made('b', ago(1, 8), { entries, who: 'Sam' }),
  made('c', ago(40), { entries: [{ coreId: null, nuanceId: null, symptomId: 'body.tight-chest' }] }),
];

type Page = Awaited<ReturnType<typeof show>>;
let page: Page;
beforeEach(async () => {
  mockConfirm.mockClear();
  await i18n.changeLanguage('en');
});
afterEach(() => page.close());

describe('the journal', () => {
  it('has a sign for what else was saved, only when it was, and still says the words', async () => {
    const body = { coreId: null, nuanceId: null, symptomId: 'body.tight-chest' };
    const signs = () => [BodyIcon, PersonIcon, PlaceIcon].map((Sign) => page.root.findAllByType(Sign).length);
    page = await show(<JournalScreen />, [made('x', ago(1), { entries: [...entries, body], where: 'Work' })]);
    expect(signs()).toEqual([1, 0, 1]);
    expect(page.has(/^Anxious, .*Tight chest, Work$/)).toBe(true);
    await page.close();
    page = await show(<JournalScreen />, [made('y', ago(1), { entries, what: 'Quiet' })]);
    expect(signs()).toEqual([0, 0, 0]);
  });

  it('lists every check-in with its day, with or without a note', async () => {
    page = await show(<JournalScreen />, some);
    expect(page.texts()).toEqual(expect.arrayContaining([String(ago(1).getDate()), 'Grateful', 'Called Mom', 'Anxious', 'Tight chest']));
    expect(page.has(/^Grateful, Yesterday, .*Called Mom/)).toBe(true);
    // Two days alike in different months are told apart.
    expect(page.texts()).toContain(new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(ago(40)));
    await page.press(/Called Mom/);
    expect(page.shell.openCheckIn).toHaveBeenCalledWith('a');
  });

  it('tells an empty journal from a search that finds nothing', async () => {
    page = await show(<JournalScreen />);
    expect(page.texts()).toContain(t('journal.empty'));
    await page.close();
    page = await show(<JournalScreen />, some);
    act(() => page.root.findByType(SearchField).props.onChange('zebra'));
    expect(page.texts()).toContain(t('journal.none'));
    expect(page.texts()).not.toContain(t('journal.empty'));
  });

  it('shows what it is narrowed to and lets go of it', async () => {
    page = await show(<JournalScreen asked={{ who: 'sam', feeling: 'fear' }} visit={1} />, some);
    expect(page.texts()).toContain('1 of 3 check-ins');
    await page.press(t('journal.remove', { name: 'Sam' }));
    await page.press(t('journal.remove', { name: 'Fear' }));
    expect(page.texts()).toContain('Called Mom');
  });

  it('takes up what another page asks for, each time it asks', async () => {
    page = await show(<JournalScreen />, some);
    await page.update(<JournalScreen asked={{ feeling: 'fear.anxious' }} visit={1} />);
    expect(page.texts()).not.toContain('Called Mom');
    await page.press(t('journal.remove', { name: 'Anxious' }));
    await page.update(<JournalScreen asked={{ feeling: 'fear.anxious' }} visit={2} />);
    expect(page.texts()).not.toContain('Called Mom');
  });

  it('narrows to a day of the calendar and adds a check-in to it', async () => {
    page = await show(<JournalScreen />, [made('now', today, { what: 'Just now' }), ...some]);
    await page.press(t('journal.calendar'));
    await page.press(new RegExp(`${today.getDate()}, 1 check-in$`));
    expect(page.texts()).toContain('Just now');
    expect(page.texts()).not.toContain('Called Mom');
    await page.press(t('journal.addToDay'));
    expect(page.shell.checkInOn).toHaveBeenCalledWith(dayKey(today));
  });

  it('marks only the days of what is searched for, and does not call a day empty that is not', async () => {
    page = await show(<JournalScreen asked={{ feeling: 'fear.anxious' }} />, [made('now', today), ...some]);
    await page.press(t('journal.calendar'));
    expect(page.has(new RegExp(`${today.getDate()}, ${t('journal.dayEmpty')}$`))).toBe(true);
    await page.update(<JournalScreen asked={{ feeling: 'fear.anxious', from: dayKey(today), to: dayKey(today) }} visit={1} />);
    expect(page.texts()).toContain(t('journal.none'));
    expect(page.texts()).not.toContain(t('journal.dayNone'));
  });

  it('shares what is on screen', async () => {
    page = await show(<JournalScreen asked={{ who: 'sam' }} />, some);
    await page.press(t('journal.share'));
    expect(page.shell.share).toHaveBeenLastCalledWith(['b'], 'Sam');
    await page.press(t('journal.remove', { name: 'Sam' }));
    await page.press(t('journal.share'));
    expect(page.shell.share).toHaveBeenLastCalledWith();
    // The calendar shows one week, so that week is what goes.
    await page.press(t('journal.calendar'));
    await page.press(t('journal.previousWeek'));
    await page.press(t('journal.previousWeek'));
    await page.press(t('journal.share'));
    const [ids, what] = page.shell.share.mock.lastCall!;
    expect(ids!.length).toBeLessThan(3);
    expect(what).toMatch(/^[A-Z][a-z]+ \d+ to [A-Z][a-z]+ \d+$/);
  });

  it('leads back to the page that asked, and to the journal as it was', async () => {
    page = await show(<JournalScreen />, some);
    act(() => page.root.findByType(SearchField).props.onChange('mom'));
    await page.update(<JournalScreen asked={{ feeling: 'fear.anxious' }} from="patterns" visit={1} />);
    expect(page.texts()).toContain('1 of 3 check-ins');
    await page.press(t('journal.backToPatterns'));
    expect(page.shell.openPatterns).toHaveBeenCalledTimes(1);
    expect(page.root.findByType(SearchField).props.value).toBe('mom');
    expect(page.has(t('journal.backToPatterns'))).toBe(false);
  });

  it('leads back when the journal was never opened before', async () => {
    page = await show(<JournalScreen asked={{ feeling: 'fear.anxious' }} from="patterns" visit={1} />, some);
    await page.press(t('journal.backToPatterns'));
    expect(page.texts()).toContain('Called Mom');
  });

  it('shows the week of the day that was asked for, and the week it was on when led back', async () => {
    const weekShown = () => page.root.findAll((n) => n.props.onWeek && n.props.week)[0].props.week;
    page = await show(<JournalScreen />, some);
    await page.press(t('journal.calendar'));
    await page.press(t('journal.previousWeek'));
    const was = weekShown();
    expect(was < dayKey(today)).toBe(true);
    await page.update(<JournalScreen asked={{ from: '2025-02-03', to: '2025-02-03' }} from={{ checkIn: 'a' }} visit={1} />);
    await page.press(t('journal.calendar'));
    expect(weekShown()).toBe('2025-02-03');
    await page.press(t('journal.backToCheckIn'));
    expect(weekShown()).toBe(was);
    // A check-in from today asks for no day, and the calendar comes back to this week.
    await page.update(<JournalScreen asked={{}} visit={2} />);
    await page.press(t('journal.calendar'));
    expect(weekShown()).toBe(dayKey(new Date()));
  });

  it('stops at the first check-in and at this week, and opens a month by its name', async () => {
    page = await show(<JournalScreen />, some);
    await page.press(t('journal.calendar'));
    const off = (label: string) => page.root.findAll((n) => n.props.accessibilityLabel === label && n.props.accessibilityState)[0].props.accessibilityState.disabled;
    expect(off(t('journal.nextWeek'))).toBe(true);
    for (let i = 0; i < 8 && !off(t('journal.previousWeek')); i++) await page.press(t('journal.previousWeek'));
    expect(page.has(new RegExp(`${ago(40).getDate()}, 1 check-in$`))).toBe(true);
    await page.press(new RegExp(t('journal.chooseMonth')));
    await page.press(new RegExp(`^${new Intl.DateTimeFormat('en-US', { month: 'long' }).format(ago(1))}( \\d{4})?$`));
    expect(page.texts()).toContain('Called Mom');
  });

  it('passes over a check-in that is gone, for the step before it', async () => {
    page = await show(<JournalScreen />, some);
    await page.update(<JournalScreen asked={{ feeling: 'fear.anxious' }} from="patterns" visit={1} />);
    await page.update(<JournalScreen asked={{ feeling: 'joy.grateful' }} from={{ checkIn: 'gone' }} visit={2} />);
    expect(page.has(t('journal.backToCheckIn'))).toBe(false);
    await page.press(t('journal.backToPatterns'));
    expect(page.shell.openPatterns).toHaveBeenCalledTimes(1);
  });

  it('keeps a broad word broad when the feeling beside it goes', async () => {
    const pair = made('pair', ago(2), { entries: [...entries, { coreId: 'joy', nuanceId: null, symptomId: null }] });
    page = await show(<JournalScreen asked={{ feeling: 'fear.anxious', alsoFeeling: 'joy' }} />, [...some, pair]);
    expect(page.has(t('journal.remove', { name: 'Just Joy' }))).toBe(true);
    await page.press(t('journal.filter'));
    await page.press('Anxious');
    expect(page.has(t('journal.remove', { name: 'Just Joy' }))).toBe(true);
    expect(page.texts()).toContain('1 of 4 check-ins');
  });

  it('leads back one step at a time', async () => {
    page = await show(<JournalScreen />, some);
    await page.update(<JournalScreen asked={{ feeling: 'fear.anxious' }} from="patterns" visit={1} />);
    await page.update(<JournalScreen asked={{ feeling: 'joy.grateful' }} from={{ checkIn: 'a' }} visit={2} />);
    await page.press(t('journal.backToCheckIn'));
    expect(page.shell.openCheckIn).toHaveBeenLastCalledWith('a');
    await page.press(t('journal.backToPatterns'));
    expect(page.texts()).toContain('Called Mom');
  });

  it('offers no way back once every filter is off, or when nobody asked', async () => {
    page = await show(<JournalScreen />, some);
    await page.update(<JournalScreen asked={{ feeling: 'fear.anxious' }} from="patterns" visit={1} />);
    await page.press(t('journal.remove', { name: 'Anxious' }));
    expect(page.has(t('journal.backToPatterns'))).toBe(false);
    act(() => page.root.findByType(SearchField).props.onChange('mom'));
    expect(page.has(t('journal.backToPatterns'))).toBe(false);
    await page.update(<JournalScreen asked={{ who: 'sam' }} visit={2} />);
    expect(page.has(t('journal.backToPatterns'))).toBe(false);
  });

  it('marks both feelings of a pair in the filter page, and lets each go on its own', async () => {
    const both = made('pair', ago(2), { entries: [...entries, { coreId: 'joy', nuanceId: 'joy.grateful', symptomId: null }] });
    page = await show(<JournalScreen asked={{ feeling: 'fear.anxious', alsoFeeling: 'joy.grateful' }} />, [...some, both]);
    await page.press(t('journal.filter'));
    const pill = (name: string) => page.root.findAll((n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === name)[0].props;
    expect([pill('Anxious'), pill('Grateful')].map((x) => x.accessibilityState.selected)).toEqual([true, true]);
    await page.press('Anxious');
    expect([pill('Anxious'), pill('Grateful')].map((x) => x.accessibilityState.selected)).toEqual([false, true]);
    expect(page.has(t('journal.remove', { name: 'Grateful' }))).toBe(true);
    await page.press('Anxious');
    expect([pill('Anxious'), pill('Grateful')].map((x) => x.accessibilityState.selected)).toEqual([true, false]);
  });

  it('says check-ins are there when they cannot be read, and never that there are none', async () => {
    const store = memoryStore();
    jest.spyOn(store, 'list').mockRejectedValue(new StorageUnreadableError());
    page = await show(<JournalScreen />, [], store);
    expect(page.texts()).toContain(t('common.storageUnreadable'));
    expect(page.texts()).not.toContain(t('journal.empty'));
  });
});

it('leads a day with what was about the whole of it', () => {
  const days = byDay([made('late', ago(1, 20)), made('whole', ago(1, 12), { allDay: true }), made('before', ago(2))]);
  expect(days.map((d) => d.data.map((c) => c.id))).toEqual([['whole', 'late'], ['before']]);
});

it('names each month once', () => {
  const days = ['2026-05-02', '2026-05-01', '2026-04-30', '2025-04-30'].map((key) => ({ key, data: [made(key, ago(1))] }));
  expect(byMonth(days).map((m) => [m.key, m.data.map((e) => e.day)])).toEqual([
    ['2026-05', ['2026-05-02', '2026-05-01']],
    ['2026-04', ['2026-04-30']],
    ['2025-04', ['2025-04-30']],
  ]);
});

describe('a saved check-in', () => {
  const onClose = jest.fn();
  const open = async (id = 'a') => {
    page = await show(<EntrySheet id={id} edit onClose={onClose} />, some);
  };
  const write = (key: 'who' | 'what' | 'where', text: string) => act(() => page.root.findByType(ContextFields).props.onChange(key, text));
  const saved = (id = 'a') => page.store.all.get(id)!;
  beforeEach(() => onClose.mockClear());

  it('opens to be read, with nothing on it that changes by a touch', async () => {
    page = await show(<EntrySheet id="a" onClose={onClose} />, some);
    expect(page.texts()).toEqual(expect.arrayContaining(['Grateful', 'Called Mom']));
    expect(page.root.findAllByType(ContextFields)).toHaveLength(0);
    expect(page.has(t('checkIn.remove', { name: 'Grateful' }))).toBe(false);
    await page.press(t('entry.edit'));
    expect(page.root.findByType(ContextFields).props.value.what).toBe('Called Mom');
    expect(page.has(t('checkIn.remove', { name: 'Grateful' }))).toBe(true);
  });

  it('changes the note and leaves the rest alone', async () => {
    await open();
    expect(page.has(t('entry.save'))).toBe(false);
    write('what', 'Called Mom twice');
    await page.press(t('entry.save'));
    expect(saved()).toEqual({ ...some[0], what: 'Called Mom twice' });
    expect(onClose).toHaveBeenCalled();
  });

  it('leads to other check-ins with the same words, and only when there are any', async () => {
    page = await show(<EntrySheet id="b" onClose={onClose} />, [...some, made('d', ago(3), { entries })]);
    await page.press(`All 2 times you felt anxious. ${t('patterns.opens')}`);
    expect(page.shell.showInJournal).toHaveBeenCalledWith({ feeling: 'fear.anxious' }, { checkIn: 'b' });
    await page.press(t('entry.edit'));
    write('what', 'Now it is being changed');
    expect(page.has(/^All 2 times/)).toBe(false);
    await page.close();
    await open('c');
    expect(page.has(/^All \d/)).toBe(false);
  });

  it('leads from a broad word to those that kept to it, and from a sensation when nothing was named', async () => {
    const body = { coreId: null, nuanceId: null, symptomId: 'body.tight-chest' };
    const joy = { coreId: 'joy', nuanceId: null, symptomId: null };
    page = await show(<EntrySheet id="x" onClose={onClose} />, [...some, made('x', ago(3), { entries: [body, joy] }), made('y', ago(4), { entries: [joy] })]);
    expect(page.has(/tight chest/)).toBe(false);
    await page.press(/^All 2 times you felt just joy/);
    expect(page.shell.showInJournal).toHaveBeenLastCalledWith({ feeling: 'joy', broadOnly: true }, { checkIn: 'x' });
    await page.close();
    page = await show(<EntrySheet id="z" onClose={onClose} />, [made('x', ago(3), { entries: [body, joy] }), made('z', ago(4), { entries: [body] })]);
    await page.press(/^All 2 check-ins with tight chest/);
    expect(page.shell.showInJournal).toHaveBeenLastCalledWith({ sensation: 'body.tight-chest' }, { checkIn: 'z' });
  });

  it('says where it was and who was there, beside their pictures', async () => {
    page = await show(<EntrySheet id="w" onClose={onClose} />, [made('w', ago(1), { where: 'Pier 9', who: 'Sam' })]);
    expect(page.root.findAll((n) => n.props.accessibilityLabel === 'Where: Pier 9').length).toBeGreaterThan(0);
    expect(page.root.findAll((n) => n.props.accessibilityLabel === 'Who with: Sam').length).toBeGreaterThan(0);
    expect(page.texts()).not.toContain('In your body');
  });

  it('shows the latest words when it is opened again, and never writes old ones over them', async () => {
    let changed = () => {};
    const store = Object.assign(memoryStore(some), {
      watch(tell: () => void) {
        changed = tell;
        return () => undefined;
      },
    });
    page = await show(<EntrySheet id="a" edit onClose={onClose} />, some, store);
    await page.update(<EntrySheet id={null} onClose={onClose} />);
    await store.update('a', { what: 'New words' });
    await act(async () => changed());
    await page.update(<EntrySheet id="a" edit onClose={onClose} />);
    expect(page.root.findByType(ContextFields).props.value.what).toBe('New words');
    expect(page.has(t('entry.save'))).toBe(false);
    write('where', 'Home');
    await page.press(t('entry.save'));
    expect(saved()).toMatchObject({ what: 'New words', where: 'Home', who: 'Mom' });
  });

  it('adds and removes words, each on its own', async () => {
    await open();
    await page.press(t('entry.change'));
    await page.press(t('finder.sensations'));
    await page.press('Tight chest');
    await page.press(t('checkIn.remove', { name: 'Grateful' }));
    await page.press(t('entry.save'));
    expect(saved().entries).toEqual([{ coreId: null, nuanceId: null, symptomId: 'body.tight-chest' }]);
  });

  it('does not save a check-in with nothing left in it', async () => {
    await open('b');
    await page.press(t('checkIn.remove', { name: 'Anxious' }));
    expect(page.texts()).toContain(t('entry.needsSomething'));
    await page.press(t('entry.save')).catch(() => undefined);
    expect(page.root.findAll((n) => n.props.label === t('entry.save'))[0].props.disabled).toBe(true);
  });

  it('stars at once', async () => {
    await open();
    await page.press(t('entry.star'));
    expect(saved().starred).toBe(true);
    await page.press(t('entry.unstar'));
    expect(saved().starred).toBeFalsy();
  });

  it('asks before it lets go of changes, and not otherwise', async () => {
    await open();
    await page.press(t('common.close')).catch(() => undefined);
    write('what', 'Something else');
    act(() => page.root.findAll((n) => typeof n.props.onRequestClose === 'function' && n.props.visible)[0].props.onRequestClose());
    expect(mockConfirm).toHaveBeenCalledWith(expect.objectContaining({ title: t('entry.discardTitle') }), expect.any(Function));
    expect(saved().what).toBe('Called Mom');
  });

  it('deletes only after a yes', async () => {
    mockConfirm.mockImplementationOnce(() => undefined);
    await open();
    await page.press(t('entry.delete'));
    expect(page.store.all.has('a')).toBe(true);
    await page.press(t('entry.delete'));
    expect(page.store.all.has('a')).toBe(false);
  });

  it('stays open with the changes when they could not be saved', async () => {
    await open();
    jest.spyOn(page.store, 'update').mockRejectedValueOnce(new Error('disk'));
    write('what', 'Try again');
    await page.press(t('entry.save'));
    expect(page.texts()).toContain(t('entry.saveError'));
    expect(onClose).not.toHaveBeenCalled();
    await page.press(t('entry.save'));
    expect(saved().what).toBe('Try again');
  });
});

it('gives every check-in its painting, on the color of its own section', async () => {
  page = await show(<JournalScreen />, [some[0], made('note', ago(2), { entries: [], what: 'Only a note' })]);
  const paintings = page.root.findAll((n) => n.props.shape === 'edge' && typeof n.props.section === 'string');
  const sections = new Map(paintings.map((n) => [n.props.checkIn.id, n.props.section]));
  expect([...sections.keys()]).toEqual(['a', 'note']);
  expect(sections.get('note')).toBe(light.surface);
  expect(sections.get('a')).not.toBe(light.surface);
});
