import React from 'react';
import { act } from 'react-test-renderer';
import { MAX_NOTE, feelingsOf, sensationsOf } from '../src/domain/checkIn';
import CheckInScreen from '../src/features/checkin/CheckInScreen';
import { NoteSheet } from '../src/features/checkin/NoteSheet';
import { WordFinder } from '../src/features/checkin/WordFinder';
import EmotionWheel from '../src/features/wheel/EmotionWheel';
import { wheelWords, type Ring } from '../src/features/wheel/wheelGeometry';
import i18n from '../src/i18n';
import { SearchField } from '../src/ui/SearchField';
import { StorageBlockedError } from '../src/storage/store';
import { memoryStore } from './helpers/memoryStore';
import { made, show } from './helpers/screen';

jest.mock('../src/features/wheel/EmotionWheel', () => ({ __esModule: true, default: () => null }));
const mockConfirm = jest.fn((_: unknown, yes: () => void) => yes());
jest.mock('../src/ui/dialog', () => ({ confirmDestructive: (text: unknown, yes: () => void) => mockConfirm(text, yes) }));
jest.mock('../src/features/sharing/ShareSheet', () => ({ ShareSheet: () => null }));

type Page = Awaited<ReturnType<typeof show>>;
let page: Page;
const wheel = () => page.root.findByType(EmotionWheel).props;
const pick = (ring: Ring, id: string) => act(async () => wheel().onPick(ring, id));
const all = () => [...page.store.all.values()];
const t = (key: string, options = {}) => i18n.t(key, options) as string;
const note = () => page.root.findAllByType(NoteSheet).find((n) => n.props.visible)!.props;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  page = await show(<CheckInScreen />);
});
afterEach(() => page.close());

it('shows on the page of a note what is on the wheel, and how the body felt', async () => {
  await pick('feeling', 'low.drained');
  await pick('body', 'body.tight-chest');
  await page.press(t('checkIn.addNote'));
  const sheet = page.root.findAllByType(NoteSheet).find((n) => n.props.visible)!;
  const said = sheet.findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string').map((n) => n.props.children);
  expect(said).toEqual(expect.arrayContaining(['Drained', 'Tight chest']));
  expect(note().entries).toHaveLength(2);
});

it('says what is missing when only a person or a place is filled in', async () => {
  await pick('feeling', 'joy.grateful');
  await page.press(t('checkIn.addNote'));
  await pick('feeling', 'joy.grateful');
  await act(async () => note().onText('who', 'Sam'));
  const said = () => page.texts();
  expect(said()).toContain(t('entry.needsSomething'));
  await act(async () => note().onText('what', 'We talked.'));
  expect(said()).not.toContain(t('entry.needsSomething'));
});

describe('saving at once', () => {
  it('saves a feeling with two taps and says where it went', async () => {
    await pick('feeling', 'joy.grateful');
    await page.press(t('checkIn.save'));
    expect(all()).toHaveLength(1);
    expect(all()[0]).toMatchObject({ entries: [{ coreId: 'joy', nuanceId: 'joy.grateful', symptomId: null }], what: null, who: null, where: null });
    expect(page.texts()).toContain(t('common.savedOnDevice'));
    expect(wheel().picked.size).toBe(0);
  });

  it('saves once when two presses arrive together', async () => {
    await pick('feeling', 'joy.grateful');
    const button = page.root.findAll((n) => n.props.label === t('checkIn.save') && n.props.onPress)[0].props;
    await act(async () => {
      button.onPress();
      button.onPress();
    });
    expect(all()).toHaveLength(1);
  });

  it('opens the page of what was just saved to add a note, and offers nothing else', async () => {
    await pick('feeling', 'joy.grateful');
    await page.press(t('checkIn.save'));
    await page.press(t('checkIn.addNote'));
    expect(page.shell.openCheckIn).toHaveBeenCalledWith(all()[0].id, { edit: true });
    expect(page.has('See in Journal')).toBe(false);
  });

  it('keeps the draft and says so when a save fails', async () => {
    await page.close();
    const store = memoryStore();
    page = await show(<CheckInScreen />, [], store);
    jest.spyOn(store, 'save').mockRejectedValueOnce(new Error('disk'));
    await pick('feeling', 'joy.grateful');
    await page.press(t('checkIn.save'));
    expect(page.texts()).toContain(t('checkIn.saveFailed'));
    expect(page.texts()).not.toContain(t('common.savedOnDevice'));
    expect([...wheel().picked]).toEqual(['joy.grateful']);
    await page.press(t('checkIn.save'));
    expect(all()).toHaveLength(1);
  });

  it('says before anything is picked that storage is blocked', async () => {
    await page.close();
    const store = memoryStore();
    jest.spyOn(store, 'list').mockRejectedValue(new StorageBlockedError());
    page = await show(<CheckInScreen />, [], store);
    expect(page.texts()).toContain(t('common.storageBlockedDevice'));
  });
});

describe('what a check-in can hold', () => {
  const save = () => page.press(t('checkIn.save'));

  it('takes only the broad word', async () => {
    await pick('family', 'joy');
    expect(wheel().open).toBe('joy');
    await page.press(t('checkIn.keep', { name: 'Joy' }));
    await save();
    expect(all()[0].entries).toEqual([{ coreId: 'joy', nuanceId: null, symptomId: null }]);
  });

  it('takes only a sensation, and never adds a feeling to it', async () => {
    await pick('body', 'body.tight-chest');
    expect([...wheel().picked]).toEqual(['body.tight-chest']);
    await save();
    expect(all()[0]).toMatchObject({ direction: 'outside-in', entries: [{ coreId: null, nuanceId: null, symptomId: 'body.tight-chest' }] });
  });

  it('takes several of both, each on its own', async () => {
    await pick('feeling', 'joy.grateful');
    await pick('feeling', 'sadness.lonely');
    await pick('body', 'body.tight-chest');
    await pick('body', 'body.warm-chest');
    await save();
    expect(feelingsOf(all()[0])).toEqual(['joy.grateful', 'sadness.lonely']);
    expect(sensationsOf(all()[0])).toEqual(['body.tight-chest', 'body.warm-chest']);
  });

  it('takes only a note from someone who is not sure', async () => {
    await page.press(t('checkIn.unsure'));
    await page.press(t('finder.saveNote'));
    // iOS opens the second page once the first has gone.
    act(() => page.root.findByType(WordFinder).props.onGone());
    expect(note().canSave).toBe(false);
    act(() => note().onText('what', 'Something is off.'));
    await act(async () => note().onSave());
    expect(all()[0]).toMatchObject({ entries: [], what: 'Something is off.' });
  });

  it('offers no way to save nothing', () => {
    expect(page.has(t('checkIn.save'))).toBe(false);
  });

  it('holds five feelings and says so on a sixth', async () => {
    const six = wheelWords('en').feeling.slice(0, 6);
    for (const f of six) await pick('feeling', f.id);
    expect(wheel().picked.size).toBe(5);
    expect(page.texts()).toContain(t('checkIn.fullFeelings', { max: 5 }));
  });
});

it('takes a word back from its pill', async () => {
  await pick('feeling', 'joy.grateful');
  await page.press(t('checkIn.remove', { name: 'Grateful' }));
  expect(wheel().picked.size).toBe(0);
});

it('offers words beside a sensation without choosing one', async () => {
  await pick('body', 'body.tight-chest');
  await page.press(t('checkIn.seeWords'));
  expect(page.texts()).toContain(t('finder.fits'));
  expect([...wheel().picked]).toEqual(['body.tight-chest']);
  await page.press(t('finder.saveWithout'));
  expect(feelingsOf(all()[0])).toEqual([]);
});

it('keeps what was written when the note is closed', async () => {
  await pick('feeling', 'joy.grateful');
  await page.press(t('checkIn.addNote'));
  act(() => note().onText('what', 'Half a thought'));
  await act(async () => note().onClose());
  await page.press(t('checkIn.save'));
  expect(all()[0].what).toBe('Half a thought');
});

it('reads out a word while the wheel turns, and picks it from there', async () => {
  const lonely = wheelWords('en').feeling.find((s) => s.id === 'sadness.lonely')!;
  act(() => wheel().onTurn(lonely));
  expect(page.texts()).toEqual(expect.arrayContaining([lonely.name, lonely.meaning]));
  await page.press(t('checkIn.choose'));
  expect([...wheel().picked]).toEqual(['sadness.lonely']);
});

it('says what a held word means and picks nothing', () => {
  const lonely = wheelWords('en').feeling.find((s) => s.id === 'sadness.lonely')!;
  act(() => wheel().onHold(lonely));
  expect(page.texts()).toContain(lonely.meaning);
  expect(wheel().picked.size).toBe(0);
});

describe('when it was', () => {
  it('leaves the time to the store until another is chosen', async () => {
    const before = Date.now();
    await pick('feeling', 'joy.grateful');
    await page.press(t('checkIn.save'));
    expect(Date.parse(all()[0].createdAt)).toBeGreaterThanOrEqual(before);
    expect(all()[0].allDay).toBeUndefined();
  });

  it('checks in for the day the journal asked for', async () => {
    await page.update(<CheckInScreen day="2026-03-04" visit={1} />);
    expect(page.texts()).toContain(t('checkIn.titlePast'));
    await pick('feeling', 'joy.grateful');
    await page.press(t('checkIn.save'));
    expect(all()[0].createdAt).toBe(new Date(2026, 2, 4, 12).toISOString());
    expect(page.texts()).toContain(`${t('checkIn.savedTo', { date: 'Wednesday, March 4' })} ${t('common.savedOnDevice')}`);
  });
});

it('goes back to the whole wheel when the open tab is tapped again, and keeps what was picked', async () => {
  await pick('feeling', 'joy.grateful');
  await pick('family', 'fear');
  await page.update(<CheckInScreen reset={1} />);
  expect(wheel().open).toBeNull();
  expect([...wheel().picked]).toEqual(['joy.grateful']);
});

it('steps out of a family with the Android back button, only while it is on screen', async () => {
  const { BackHandler, Platform } = require('react-native');
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  const listen = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  let here = false;
  await page.update(<CheckInScreen onScreen={() => here} />);
  await pick('family', 'joy');
  const back = () => {
    let used = false;
    act(() => void (used = (listen.mock.calls.at(-1)![1] as () => boolean)()));
    return used;
  };
  expect(back()).toBe(false);
  expect(wheel().open).toBe('joy');
  here = true;
  expect(back()).toBe(true);
  expect(wheel().open).toBeNull();
  listen.mockRestore();
  os.restore();
});

it('offers feelings from recent check-ins first', async () => {
  await page.close();
  page = await show(<CheckInScreen />, [made('a', new Date(2026, 0, 1))]);
  await page.press(t('checkIn.unsure'));
  expect(page.texts()).toContain(t('finder.recent'));
});

it('works the same in Spanish', async () => {
  await act(async () => void (await i18n.changeLanguage('es')));
  await pick('feeling', 'joy.grateful');
  await page.press('Guardar registro');
  expect(page.texts()).toContain('Guardado en este dispositivo.');
});

it('keeps both of two taps that arrive before the page is drawn again', async () => {
  await act(async () => {
    const { onPick } = wheel();
    onPick('feeling', 'joy.grateful');
    onPick('feeling', 'joy.playful');
  });
  expect([...wheel().picked]).toEqual(['joy.grateful', 'joy.playful']);
  await act(async () => {
    const { onPick, onBack } = wheel();
    onPick('feeling', 'joy.proud');
    onBack();
  });
  expect([...wheel().picked]).toEqual(['joy.grateful', 'joy.playful', 'joy.proud']);
});

it('says that a save failed even while a word is being read', async () => {
  await pick('feeling', 'joy.grateful');
  act(() => wheel().onHold(wheelWords('en').feeling.find((x) => x.id === 'joy.playful')!));
  page.store.save = () => Promise.reject(new Error('full'));
  await page.press(t('checkIn.save'));
  expect(page.texts()).toContain(t('checkIn.saveFailed'));
});

describe('the next step stays in reach', () => {
  const hold = () => act(() => wheel().onHold(wheelWords('en').feeling.find((s) => s.id === 'joy.playful')!));

  it('keeps Save under the meaning of a held word once something is picked', async () => {
    await pick('feeling', 'joy.grateful');
    await hold();
    expect(page.has(t('checkIn.save'))).toBe(true);
    await page.press(t('checkIn.save'));
    expect(feelingsOf(all()[0])).toEqual(['joy.grateful']);
  });

  it('keeps the list of words in reach while a word is held or the wheel is turned', async () => {
    await hold();
    expect(page.has(t('checkIn.unsure'))).toBe(true);
    await page.close();
    page = await show(<CheckInScreen />);
    await act(async () => wheel().onTurn(wheelWords('en').family[0]));
    expect(page.has(t('checkIn.unsure'))).toBe(true);
  });
});

it('takes what was typed in the search into the note only when asked, after what is already there', async () => {
  const toNote = async (text: string) => {
    await page.press(t('checkIn.unsure'));
    await act(async () => page.root.findByType(SearchField).props.onChange(text));
    await page.press(t('finder.toNote'));
    // iOS opens a page once the one before it is gone.
    await act(async () => page.root.findByType(WordFinder).props.onGone());
  };
  await toNote('zzz it all went sideways');
  expect(note().text.what).toBe('zzz it all went sideways');
  act(() => note().onClose());
  await act(async () => wheel().onTurn(wheelWords('en').family[0]));
  expect(page.has(t('checkIn.save'))).toBe(true);
  expect(all()).toHaveLength(0);
});

it('puts them after a note that is there, and does not offer it when there is no room', async () => {
  const search = async (text: string) => {
    await page.press(t('checkIn.seeWords'));
    await act(async () => page.root.findByType(SearchField).props.onChange(text));
  };
  await pick('body', 'body.tight-chest');
  await page.press(t('checkIn.addNote'));
  act(() => note().onText('what', 'It began at lunch.'));
  act(() => note().onClose());
  await search('left out again');
  await page.press(t('finder.toNote'));
  await act(async () => page.root.findByType(WordFinder).props.onGone());
  expect(note().text.what).toBe('It began at lunch.\n\nleft out again');
  act(() => note().onText('what', 'x'.repeat(MAX_NOTE - 5)));
  act(() => note().onClose());
  await search('left out again');
  expect(page.has(t('finder.toNote'))).toBe(false);
  expect(page.has(t('checkIn.editNote'))).toBe(true);
});

it('offers no note for a sentence that may be urgent, only the help and the lists', async () => {
  await page.press(t('checkIn.unsure'));
  await act(async () => page.root.findByType(SearchField).props.onChange('I want to die'));
  expect(page.has(t('finder.toNote'))).toBe(false);
  expect(page.has(t('finder.saveNote'))).toBe(true);
  expect(page.texts()).toContain(t('common.urgentHelp'));
});

it('forgets what was typed in the search otherwise', async () => {
  await page.press(t('checkIn.unsure'));
  await act(async () => page.root.findByType(SearchField).props.onChange('something private'));
  await act(async () => page.root.findByType(WordFinder).props.onClose());
  await pick('feeling', 'joy.grateful');
  await page.press(t('checkIn.save'));
  expect(JSON.stringify(all())).not.toContain('something private');
});
