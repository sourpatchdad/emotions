import i18n from '../src/i18n';
import { dark, light } from '../src/theme';
import { PictureTooLongError, makeReportFile, opensShareSheet, sendText } from '../src/features/sharing/reportFile';
import { SAMPLE, broad, checkIn, without, written } from './helpers/shared';

// The web build reads the .web files wherever these are imported.
jest.mock('../src/features/sharing/reportFile', () => jest.requireActual('../src/features/sharing/reportFile.web'));

const mockPainted: unknown[] = [];
const mockLooks: string[] = [];
jest.mock('../src/features/sharing/drawPainting.web', () => ({
  drawPainting: async (of: unknown, _width: number, palette: { scheme: string }) => (mockPainted.push(of), mockLooks.push(palette.scheme), { painting: true }),
  drawBody: async (of: unknown, _width: number, palette: { scheme: string }) => (mockPainted.push(of), mockLooks.push(palette.scheme), { body: true }),
}));

const drawn: string[] = [];
const inks: string[] = [];
const clicks: string[] = [];
const canvas = () => ({
  width: 0,
  getContext: () => ({
    measureText: (s: string) => ({ width: s.length * 8 }),
    fillText: (s: string) => drawn.push(s),
    drawImage: (art: object) => drawn.push(`[${Object.keys(art)[0]}]`),
    set fillStyle(color: string) { inks.push(color); },
    scale() {}, fillRect() {}, beginPath() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {},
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

it('draws on dark paper when asked, and a PDF on white all the same', async () => {
  for (const [kind, scheme, p] of [['picture', 'light', light], ['picture', 'dark', dark], ['pdf', 'dark', light]] as const) {
    inks.length = mockLooks.length = 0;
    await makeReportFile(kind, written([SAMPLE[1]], { look: scheme, body: true }), { t: i18n.t });
    expect(new Set(inks)).toEqual(kind === 'pdf' ? new Set(['#ffffff', p.ink, p.inkSoft, ...inks.filter((c) => c.startsWith('#') && c !== dark.bg)]) : new Set([p.bg, p.ink, p.inkSoft]));
    expect(inks).not.toContain(scheme === 'dark' && kind === 'picture' ? light.ink : dark.ink);
    expect(mockLooks).toEqual(kind === 'pdf' ? [] : [scheme, scheme]);
  }
});

it('draws the body only when asked, in the place of its list, and nothing in it that is switched off', async () => {
  mockPainted.length = 0;
  await makeReportFile('picture', written([SAMPLE[1]], { body: true, fields: without('people', 'notes', 'places', 'times') }), { t: i18n.t });
  expect(drawn).toEqual(['[painting]', 'Worried, Joy', '[body]', 'Racing heart', 'Tuesday, March 3, 2026']);
  expect(mockPainted[1]).toEqual({ chest: [expect.stringMatching(/^#/), expect.stringMatching(/^#/)] });

  // Its colors would say which feelings were left out.
  drawn.length = mockPainted.length = 0;
  await makeReportFile('picture', written([SAMPLE[1]], { body: true, fields: without('feelings', 'people', 'notes', 'places', 'times') }), { t: i18n.t });
  expect(drawn).toEqual(['[painting]', 'Racing heart', '[body]', 'Tuesday, March 3, 2026']);
  expect(mockPainted[1]).toEqual({ chest: [] });

  drawn.length = 0;
  await makeReportFile('picture', written([SAMPLE[1]], { body: true, fields: without('sensations') }), { t: i18n.t });
  expect(drawn).not.toContain('[body]');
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
