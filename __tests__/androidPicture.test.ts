import { Share } from 'react-native';

const mockDisk = new Set<string>();
jest.mock('expo-file-system', () => {
  const join = (parts: unknown[]) => parts.map((x) => (typeof x === 'string' ? x : (x as { path: string }).path)).join('/');
  class Directory {
    path: string;
    constructor(...parts: unknown[]) { this.path = join(parts); }
    get exists() { return mockDisk.has(this.path); }
    create() { mockDisk.add(this.path); }
    delete() { for (const path of [...mockDisk]) if (path === this.path || path.startsWith(`${this.path}/`)) mockDisk.delete(path); }
  }
  class File extends Directory {
    get uri() { return `file:///${this.path}`; }
    async write() { mockDisk.add(this.path); }
  }
  return { Directory, File, Paths: { cache: 'cache' } };
});
const mockShareAsync = jest.fn(async () => undefined);
jest.mock('expo-sharing', () => ({ shareAsync: (...args: unknown[]) => mockShareAsync(...(args as [])) }));

import app from '../app.json';
import i18n from '../src/i18n';
import { TO_START, contentsOf, type Contents } from '../src/features/sharing/contents';
import { atEasel } from '../src/features/sharing/easelOrders';
import { checkIn, feels } from './helpers/shared';

// Jest looks for iPhone files first, so the Android one is asked for by its name.
const { FORMATS, PictureTooLongError, makeReportFile, sendText } = jest.requireActual<typeof import('../src/features/sharing/reportFile')>('../src/features/sharing/reportFile.android.ts');

const ONE = checkIn('one', new Date(2026, 9, 21, 19, 10), { entries: [feels('joy.grateful')], what: 'Called Mom on the walk back.' });
const contentsFor = (n = 1): Contents => ({ ...contentsOf(Array.from({ length: n }, (_, i) => ({ ...ONE, id: `n${i}` })), { fields: TO_START, summary: false, lang: 'en', locale: 'en-US', t: i18n.t }), opening: null });
const make = () => makeReportFile('picture', contentsFor(), { t: i18n.t });
const pictures = () => [...mockDisk].filter((path) => path.endsWith('.png')).map((path) => `file:///${path}`);

let leave: () => void;
beforeEach(() => {
  mockDisk.clear();
  mockShareAsync.mockClear();
  leave = atEasel((order) => order?.done('cGlj'));
});
afterEach(() => leave());

it('offers a picture first and text beside it', () => expect(FORMATS).toEqual(['picture', 'text']));

it('hands over that very file, and says only that the sheet opened', async () => {
  const file = await make();
  await expect(file.send()).resolves.toBe('opened');
  expect(mockShareAsync.mock.calls).toEqual([[file.pages[0].uri, { mimeType: 'image/png' }]]);
});

it('keeps a picture that was sent until the next one is, because the other app may still be reading it', async () => {
  const first = await make();
  await first.send();
  first.release();
  expect(pictures()).toEqual([first.pages[0].uri]);
  const second = await make();
  await second.send();
  expect(pictures()).toEqual([second.pages[0].uri]);
});

it('deletes one that was never sent with the page', async () => {
  (await make()).release();
  expect(pictures()).toEqual([]);
});

it('refuses what would be too small to read', async () => {
  await expect(makeReportFile('picture', contentsFor(900), { t: i18n.t })).rejects.toBeInstanceOf(PictureTooLongError);
});

it('shares text without a file', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction } as never);
  await expect(sendText('name', 'words')).resolves.toBe('opened');
  expect(share).toHaveBeenCalledWith({ message: 'words' });
});

it('does not open the app to what other apps share, which the package could also do', () => {
  expect(JSON.stringify(app.expo.plugins)).not.toContain('expo-sharing');
});
