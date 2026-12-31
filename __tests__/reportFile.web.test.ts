import i18n from '../src/i18n';
import { PictureTooLongError, makeReportFile, opensShareSheet, sendText } from '../src/features/sharing/reportFile';
import { SAMPLE, broad, checkIn, without, written } from './helpers/shared';

// The web build reads the .web files wherever these are imported.
jest.mock('../src/features/sharing/reportFile', () => jest.requireActual('../src/features/sharing/reportFile.web'));

const mockPainted: unknown[] = [];
jest.mock('../src/features/sharing/drawPainting.web', () => ({ drawPainting: async (of: unknown) => (mockPainted.push(of), {}) }));

const drawn: string[] = [];
const clicks: string[] = [];
const canvas = () => ({
  width: 0,
  getContext: () => ({
    measureText: (s: string) => ({ width: s.length * 8 }),
    fillText: (s: string) => drawn.push(s),
    drawImage: () => drawn.push('[painting]'),
    scale() {}, fillRect() {}, beginPath() {}, arc() {}, fill() {},
  }),
  toBlob: (done: (b: Blob) => void) => done(new Blob(['png'])),
  toDataURL: () => 'data:image/jpeg;base64,/9j/2Q==',
});
const link = () => {
  const a = { href: '', download: '', click: () => clicks.push(a.download), remove() {} };
  return a;
};
const revoke = jest.fn();
let n = 0;

function put(name: string, value: unknown) {
  const was = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  return () => (was ? Object.defineProperty(globalThis, name, was) : void delete (globalThis as Record<string, unknown>)[name]);
}
let undo: (() => void)[] = [];
const browser = (navigator: object, touch = true) => undo.push(put('navigator', navigator), put('matchMedia', () => ({ matches: touch })));

beforeEach(() => {
  drawn.length = clicks.length = n = 0;
  revoke.mockClear();
  jest.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++n}`);
  jest.spyOn(URL, 'revokeObjectURL').mockImplementation(revoke);
  undo = [
    put('document', { fonts: { load: async () => [] }, body: { appendChild() {} }, createElement: (tag: string) => (tag === 'a' ? link() : canvas()) }),
  ];
});
afterEach(() => {
  undo.reverse().forEach((f) => f());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const many = (count: number) =>
  written(Array.from({ length: count }, (_, i) => checkIn(`c${i}`, new Date(2026, 11, 1 + (i % 25), 8, i % 60), { entries: [broad('joy')], who: 'Sam' })));
const cancel = Object.assign(new Error('closed'), { name: 'AbortError' });

it('says a month is too long for one picture, so the sheet can offer a PDF', async () => {
  await expect(makeReportFile('picture', many(400), { t: i18n.t })).rejects.toBeInstanceOf(PictureTooLongError);
});

it('shows every page of a PDF, and frees each picture', async () => {
  const file = await makeReportFile('pdf', many(60), { t: i18n.t });
  expect(file.pages.length).toBeGreaterThan(2);
  expect(file.pages.map((p) => p.words).join('\n').match(/Who: Sam/g)).toHaveLength(60);
  file.release();
  expect(revoke.mock.calls.flat()).toEqual(file.pages.map((p) => p.uri));
});

it('draws nothing that is switched off, and describes what it drew', async () => {
  const file = await makeReportFile('picture', written(SAMPLE, { fields: without('people', 'notes', 'dates') }), { t: i18n.t });
  expect(drawn.join('\n')).not.toMatch(/Sam|meeting|Slow|March|2026/);
  expect(file.pages[0].words).toBe(drawn.join('\n'));
});

it('makes one check-in a square with its painting, and says only what is on', async () => {
  mockPainted.length = 0;
  const file = await makeReportFile('picture', written([SAMPLE[1]], { fields: without('people', 'notes', 'times', 'feelings') }), { t: i18n.t });
  expect(file.ratio).toBe(1);
  expect(drawn).toEqual(['[painting]', 'Racing heart', 'Tuesday, March 3, 2026', 'Where: Office']);
  // The painting is drawn from less, too: a plain sky with the light at noon.
  expect(mockPainted).toEqual([{ id: 'full', createdAt: new Date(2026, 2, 3, 12).toISOString(), allDay: true, entries: SAMPLE[1].entries.map((e) => ({ ...e, symptomId: null })).slice(0, 0) }]);
  expect(file.pages[0].words).not.toMatch(/Sam|meeting|9:05|Worried|Joy/);

  drawn.length = 0;
  await makeReportFile('pdf', written([SAMPLE[1]]), { t: i18n.t });
  expect(drawn).not.toContain('[painting]');
});

it('grows for a long note and never cuts it', async () => {
  const note = Array.from({ length: 200 }, (_, i) => `word${i}`).join(' ');
  const file = await makeReportFile('picture', written([checkIn('long', new Date(2026, 2, 3, 9), { what: note })]), { t: i18n.t });
  expect(file.ratio).toBeLessThan(1);
  expect(drawn.join(' ')).toContain(note);
});

it('stops when the choices have changed', async () => {
  const stop = new AbortController();
  stop.abort();
  await expect(makeReportFile('pdf', many(3), { t: i18n.t, signal: stop.signal })).rejects.toThrow();
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});

it('tells a share from a closed sheet and from a download', async () => {
  const share = jest.fn();
  browser({ share, canShare: () => true });
  const file = await makeReportFile('picture', written(SAMPLE), { t: i18n.t });
  share.mockResolvedValueOnce(undefined);
  expect(await file.send()).toBe('shared');
  share.mockRejectedValueOnce(cancel);
  expect(await file.send()).toBe('cancelled');
  expect(clicks).toEqual([]);

  jest.useFakeTimers();
  browser({}, false);
  expect(opensShareSheet('pdf')).toBe(false);
  expect(await file.send()).toBe('downloaded');
  expect(clicks).toEqual(['feelings-check-ins-2026-03-03-2026-03-04.png']);
  jest.runAllTimers();
  expect(revoke).toHaveBeenCalledTimes(1);
});

it('shares text where the browser can, and downloads it where it cannot', async () => {
  const share = jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(cancel).mockRejectedValueOnce(new Error('refused'));
  browser({ share }, false);
  expect(opensShareSheet('text')).toBe(true);
  expect(await sendText('name', 'words')).toBe('shared');
  expect(share).toHaveBeenCalledWith({ text: 'words' });
  expect(await sendText('name', 'words')).toBe('cancelled');
  await expect(sendText('name', 'words')).rejects.toThrow('refused');
  jest.useFakeTimers();
  browser({}, false);
  expect(opensShareSheet('text')).toBe(false);
  expect(await sendText('name', 'words')).toBe('downloaded');
  expect(clicks).toEqual(['name.txt']);
});
