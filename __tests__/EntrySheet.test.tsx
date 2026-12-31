import { act } from 'react-test-renderer';
import React from 'react';
import { TextInput } from 'react-native';
import { nameOf } from '../src/domain/vocabulary';
import { EntrySheet } from '../src/features/journal/EntrySheet';
import { ShareSheet } from '../src/features/sharing/ShareSheet';
import { FIELDS } from '../src/features/sharing/contents';
import i18n from '../src/i18n';
import { made, show } from './helpers/screen';
import { memoryStore } from './helpers/memoryStore';

jest.mock('../src/settings/store', () => {
  const kept = new Map<string, string>();
  return { kept, readSetting: (key: string) => kept.get(key) ?? null, writeSetting: (key: string, value: string) => !!kept.set(key, value) };
});
const mockMake = jest.fn();
const mockSendText = jest.fn();
jest.mock('../src/features/sharing/reportFile', () => ({
  FORMATS: ['picture', 'pdf', 'text'],
  PictureTooLongError: class extends Error {},
  opensShareSheet: () => true,
  makeReportFile: (...args: unknown[]) => mockMake(...args),
  sendText: (...args: unknown[]) => mockSendText(...args),
}));

const AT = new Date(2026, 5, 10, 9, 5);
const PRIVATE = made('a', AT, { who: 'Rosa', where: 'Clinic', what: 'Private words' });
const onClose = jest.fn();
let page: Awaited<ReturnType<typeof show>>;
let store: ReturnType<typeof memoryStore>;
let listeners: Set<() => void>;

/** Another tab saves something. */
const elsewhere = (work: () => Promise<unknown>) =>
  act(async () => {
    await work();
    listeners.forEach((heard) => heard());
    await jest.advanceTimersByTimeAsync(0);
  });
const wait = () => act(async () => void (await jest.advanceTimersByTimeAsync(400)));
const type = (was: string, next: string) =>
  act(async () => page.root.findAllByType(TextInput).find((n) => n.props.value === was)!.props.onChangeText(next));
const said = () => page.texts().join('\n');
const press = async (label: string | RegExp) => {
  await page.press(label);
  await wait();
};
const close = () => page.update(<EntrySheet id={null} onClose={onClose} />);

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 5, 12) });
  await i18n.changeLanguage('en');
  jest.requireMock<{ kept: Map<string, string> }>('../src/settings/store').kept.clear();
  jest.clearAllMocks();
  mockSendText.mockResolvedValue('cancelled');
  mockMake.mockImplementation(async () => ({ pages: [{ uri: 'blob:1', words: 'page' }], ratio: 1, send: jest.fn(async () => 'cancelled'), release: jest.fn() }));
  listeners = new Set();
  store = Object.assign(memoryStore([PRIVATE]), { watch: (heard: () => void) => (listeners.add(heard), () => void listeners.delete(heard)) });
  page = await show(<EntrySheet id="a" edit onClose={onClose} />, [], store);
});
afterEach(async () => {
  await page.close();
  jest.useRealTimers();
});

describe('sharing with changes that are not saved', () => {
  beforeEach(async () => {
    await type('Private words', '');
    // Both are offered as bubbles. A tap takes one back.
    await page.press('Clinic');
    await page.press('Rosa');
  });
  const PERSONAL = /Private words|Rosa|Clinic/;

  it('asks first, and shares nothing when the answer is no', async () => {
    await press('Share this check-in');
    expect(said()).toContain('Your changes are not saved yet.');
    expect(page.has('Share')).toBe(false);
    await press("Don't share");
    expect(page.has('Save and share')).toBe(false);
    expect(page.has('Save changes')).toBe(true);
    expect(store.all.get('a')).toEqual(PRIVATE);
  });

  it.each(['Save and share', 'Share without saving'])('never shows or sends what was taken out: %s', async (answer) => {
    await press('Share this check-in');
    await press(answer);
    expect(store.all.get('a')!.what).toBe(answer === 'Save and share' ? null : 'Private words');
    const boxFor = (f: string) => page.root.findAll((n) => n.props.accessibilityRole === 'checkbox' && n.props.accessibilityLabel === i18n.t(`shareSheet.fields.${f}`))[0];
    // What was taken out is not even offered. Everything that is, goes on.
    const offered = FIELDS.filter(boxFor);
    expect(offered).toEqual(['dates', 'times', 'feelings']);
    for (const f of offered) {
      const box = boxFor(f);
      if (!box.props.accessibilityState.checked) await act(async () => box.props.onPress());
    }
    for (const format of ['Picture', 'PDF', 'Text']) {
      await press(format);
      await press('Share');
    }
    expect(mockMake.mock.calls.map(([format]) => format)).toEqual(expect.arrayContaining(['picture', 'pdf']));
    expect(JSON.stringify(mockMake.mock.calls)).not.toMatch(PERSONAL);
    expect(JSON.stringify(mockMake.mock.calls)).toContain('Grateful');
    expect(mockSendText).toHaveBeenCalledTimes(1);
    expect(mockSendText.mock.calls[0][1]).not.toMatch(PERSONAL);
    expect(mockSendText.mock.calls[0][1]).toContain('Grateful');
  });

  it('keeps the changes on the page after sharing them without saving', async () => {
    await press('Share this check-in');
    await press('Share without saving');
    expect(said()).toContain('with changes you have not saved');
    await act(async () => page.root.findByType(ShareSheet).props.onClose());
    expect(page.has('Save changes')).toBe(true);
    expect(store.all.get('a')).toEqual(PRIVATE);
  });

  it('shares nothing when saving fails', async () => {
    store.update = async () => Promise.reject(new Error('full'));
    await press('Share this check-in');
    await press('Save and share');
    expect(said()).toContain("Couldn't save your changes.");
    expect(page.has('Share')).toBe(false);
  });

  it('cannot be shared once nothing is left', async () => {
    await page.press('Remove Grateful');
    const share = page.root.findAll((n) => n.props.accessibilityLabel === 'Share this check-in' && n.props.accessibilityRole)[0];
    expect(share.props.disabled).toBe(true);
  });
});

it('opens sharing at once when nothing was changed, without the personal parts', async () => {
  await press('Share this check-in');
  const on = FIELDS.filter((f) => page.root.findAll((n) => n.props.accessibilityLabel === i18n.t(`shareSheet.fields.${f}`) && n.props.accessibilityState?.checked === true).length > 0);
  expect(on).toEqual(['dates', 'feelings']);
  expect(JSON.stringify(mockMake.mock.calls)).not.toMatch(/Private words|Rosa|Clinic|9:05/);
  // Not even in what the painting is drawn from.
  expect(JSON.stringify(mockMake.mock.calls)).not.toContain(AT.toISOString());
});

describe('saved in another tab while this one has changes', () => {
  it('shows both notes and saves nothing until one is chosen', async () => {
    await type('Private words', 'Mine');
    await elsewhere(() => store.update('a', { what: 'Theirs' }));
    expect(said()).toContain('Changed in two places');
    expect(said()).toContain('Theirs');
    expect(page.root.findAll((n) => n.props.accessibilityLabel === 'Save changes' && n.props.disabled === true).length).toBeGreaterThan(0);
    await page.press('Note: Keep both');
    await page.press('Save changes');
    expect(store.all.get('a')!.what).toBe('Theirs\n\nMine');
    expect(onClose).toHaveBeenCalled();
  });

  it('does not write over a newer note this tab never heard about', async () => {
    await type('Private words', 'Mine');
    await store.update('a', { what: 'Theirs' }); // No word of it gets here.
    await page.press('Save changes');
    expect(store.all.get('a')!.what).toBe('Theirs');
    expect(onClose).not.toHaveBeenCalled();
    expect(said()).toContain('Changed in two places');
    await page.press('Note: Keep yours');
    await page.press('Save changes');
    expect(store.all.get('a')!.what).toBe('Mine');
  });

  it('keeps words on the page when their check-in is deleted, and can save them again', async () => {
    await type('Private words', 'Still typing');
    await elsewhere(() => store.remove('a'));
    expect(said()).toContain('This check-in was deleted somewhere else.');
    expect(page.has('Share this check-in')).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
    expect(jest.requireMock<{ kept: Map<string, string> }>('../src/settings/store').kept.get('unsaved.a')).toBeFalsy();
    await page.press('Save it again');
    expect(store.all.get('a')).toEqual({ ...PRIVATE, what: 'Still typing' });
  });

  it('closes when its check-in is deleted and nothing was changed', async () => {
    await elsewhere(() => store.remove('a'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

it('closes after deleting, even over unsaved changes, and keeps none of them', async () => {
  const { Alert } = jest.requireActual<typeof import('react-native')>('react-native');
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _body, buttons) => buttons?.at(-1)?.onPress?.());
  await type('Private words', 'Half');
  await wait();
  await page.press('Delete this check-in');
  await wait();
  expect(store.all.size).toBe(0);
  expect(onClose).toHaveBeenCalled();
  expect(said()).not.toContain('deleted somewhere else');
});

it('finds a draft again each time the page opens, not only the first', async () => {
  await close();
  const { kept } = jest.requireMock<{ kept: Map<string, string> }>('../src/settings/store');
  kept.set('unsaved.a', JSON.stringify({ at: '2026-06-11', value: JSON.stringify({ what: { value: 'Left by a closed tab', over: 'Private words' } }) }));
  await page.update(<EntrySheet id="a" onClose={onClose} />);
  expect(page.root.findAllByType(TextInput).some((n) => n.props.value === 'Left by a closed tab')).toBe(true);
  expect(said()).toContain('You made these changes earlier.');
});


describe('what another tab did and this one has not heard of', () => {
  /** Changes what is stored without telling this page. */
  const unheard = (over: Partial<typeof PRIVATE>) => store.all.set('a', { ...store.all.get('a')!, ...over });

  it('keeps the unsaved words when the deleted check-in was already put back', async () => {
    await type('Private words', 'My unsaved words');
    await elsewhere(() => store.remove('a'));
    store.all.set('a', { ...PRIVATE, what: 'Put back by the other tab' });
    await press('Save it again');
    expect(onClose).not.toHaveBeenCalled();
    expect(store.all.get('a')!.what).toBe('Put back by the other tab');
    expect(said()).toContain('Changed in two places');
    await press(/Keep yours/);
    await press('Save changes');
    expect(store.all.get('a')!.what).toBe('My unsaved words');
  });

  it('says so when both changes fit together, and saves them on the next press', async () => {
    await press('Remove Grateful');
    const body = { coreId: null, nuanceId: null, symptomId: 'body.tight-chest' };
    unheard({ entries: [...PRIVATE.entries, body] });
    await press('Save changes');
    expect(said()).toContain(i18n.t('entry.joined'));
    expect(store.all.get('a')!.entries).toHaveLength(2);
    await press('Save changes');
    expect(store.all.get('a')!.entries).toEqual([body]);
  });

  it('says that both are here only while they are', async () => {
    const joined = i18n.t('entry.joined');
    unheard({ what: 'Theirs' });
    await type('Private words', 'Mine');
    await press('Save changes');
    await press(/Keep yours/);
    expect(said()).not.toContain(joined);
    // Another field changes elsewhere, and this time they fit together.
    unheard({ what: 'Theirs again' });
    await press('Save changes');
    await press(/Keep yours/);
    await press('Save changes');
    expect(store.all.get('a')!.what).toBe('Mine');
  });

  it('says that it was deleted, and asks about sharing, before that both are here', async () => {
    await press('Remove Grateful');
    unheard({ entries: [...PRIVATE.entries, { coreId: null, nuanceId: null, symptomId: 'body.tight-chest' }] });
    await press('Save changes');
    await press('Share this check-in');
    expect(said()).toContain(i18n.t('entry.shareAsk'));
    await press("Don't share");
    await elsewhere(() => store.remove('a'));
    expect(said()).toContain(i18n.t('entry.gone'));
  });

  it('has nothing left to say when the other tab put back the same words', async () => {
    await type('Private words', 'Same words');
    await elsewhere(() => store.remove('a'));
    store.all.set('a', { ...PRIVATE, what: 'Same words' });
    await press('Save it again');
    expect(page.has('Save changes')).toBe(false);
    await type('Same words', 'Something new');
    expect(said()).not.toContain(i18n.t('entry.joined'));
  });

  it('shows what is newer when nothing would be left of the check-in', async () => {
    await press('Remove Grateful');
    unheard({ what: null });
    await press('Save changes');
    expect(said()).toContain(i18n.t('entry.needsSomething'));
    expect(store.all.get('a')!.entries).toHaveLength(1);
  });
});

it('begins afresh when the same check-in is opened again', async () => {
  await press('Share this check-in');
  await elsewhere(() => store.remove('a'));
  await close();
  await elsewhere(() => store.restore([{ ...PRIVATE, what: 'Without the rest', who: null }]));
  await page.update(<EntrySheet id="a" onClose={onClose} />);
  await wait();
  expect(page.root.findAllByType(ShareSheet).some((n) => n.props.visible)).toBe(false);
});

it('lets no word go while a save is running', async () => {
  await type('Private words', 'Slow save');
  let finish = () => {};
  const update = store.update;
  store.update = (...args) => new Promise<void>((ok) => (finish = ok)).then(() => update(...args));
  await press('Save changes');
  const pill = page.root.findAll((n) => n.props.accessibilityLabel === 'Remove Grateful' && 'disabled' in n.props)[0];
  expect(pill.props.disabled).toBe(true);
  await act(async () => finish());
});

it('names every sensation of a check-in on its own page, however many were felt all over', async () => {
  const over = ['body.numb', 'body.trembling', 'body.chills', 'body.sweating'];
  const entries = [{ coreId: 'joy', nuanceId: 'joy.excited', symptomId: null }, ...over.map((symptomId) => ({ coreId: null, nuanceId: null, symptomId }))];
  await page.close();
  page = await show(<EntrySheet id="b" onClose={onClose} />, [], memoryStore([made('b', AT, { entries })]));
  for (const id of over) expect(said()).toContain(nameOf(id, 'en'));
  expect(said()).not.toMatch(/more/);
});
