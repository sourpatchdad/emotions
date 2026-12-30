import type { CheckIn } from '../src/domain/checkIn';
import { FIELDS } from '../src/features/sharing/contents';
import { picturesToPdf } from '../src/features/sharing/pdf';
import { PICTURE, layoutReport, paperFor, wordsOn, wrap, type Mark, type Page, type Report } from '../src/features/sharing/report';
import { feelingColor } from '../src/features/wheel/wheelColors';
import i18n from '../src/i18n';
import { SAMPLE, SHOWS, broad, checkIn, feels, without, written } from './helpers/shared';

const measure = (text: string, _font: string, size: number) => text.length * size * 0.5;
const words = (marks: Mark[]) => marks.flatMap((m) => (m.kind === 'text' ? [m.text] : []));
const lay = (list: readonly CheckIn[], page: Page, more: Parameters<typeof written>[1] = {}) =>
  layoutReport(written(list, more), i18n.t, page, measure);

function expectInside(report: Report, margin: number) {
  for (const m of report.pages.flat()) {
    expect(m.x).toBeGreaterThanOrEqual(margin);
    expect(m.y).toBeLessThanOrEqual(report.height - margin);
    if (m.kind === 'text') expect(m.x + measure(m.text, m.font, m.size)).toBeLessThanOrEqual(report.width - margin + 0.01);
  }
}

it('wraps at words, keeps typed line breaks and splits a word too long for a line', () => {
  expect(wrap('one two three\nfour', 7, (s) => s.length)).toEqual(['one two', 'three', 'four']);
  expect(wrap('abcdefghij', 4, (s) => s.length)).toEqual(['abcd', 'efgh', 'ij']);
});

it('gives every feeling its own dot and name, and the body none', () => {
  const [full] = SAMPLE.filter((c) => c.id === 'full');
  const report = lay([{ ...full, what: 'word '.repeat(90) }], PICTURE);
  expect(report.pages).toHaveLength(1);
  const dots = report.pages[0].flatMap((m) => (m.kind === 'dot' ? [m.color] : []));
  expect(dots).toEqual([feelingColor('fear'), feelingColor('joy')]);
  expect(words(report.pages[0])).toEqual(expect.arrayContaining(['Worried', 'Joy', 'Body: Racing heart', 'Tuesday, March 3, 2026']));
  expectInside(report, PICTURE.margin);
});

it.each([['picture', PICTURE], ['PDF', paperFor('US')]] as const)('leaves out what is switched off in a %s, and only that', (_kind, page) => {
  for (const field of FIELDS) {
    const said = lay(SAMPLE, page, { fields: without(field), summary: true }).pages.map(wordsOn).join('\n');
    for (const other of FIELDS) {
      if (other === field) expect(said).not.toMatch(SHOWS[other]);
      else expect(said).toMatch(SHOWS[other]);
    }
  }
});

it('uses the room of the times when they are left out', () => {
  const start = (off: boolean) => Math.min(...lay(SAMPLE, PICTURE, { fields: off ? without('times') : without() }).pages[0].flatMap((m) => (m.kind === 'dot' ? [m.x] : [])));
  expect(start(true)).toBeLessThan(start(false));
});

it('puts what the person wrote and the summary at the top', () => {
  const contents = { ...written(SAMPLE, { summary: true }), opening: 'For Tuesday' };
  const said = words(layoutReport(contents, i18n.t, PICTURE, measure).pages[0]);
  expect(said.slice(2, 4)).toEqual(['For Tuesday', '3 check-ins']);
});

it('splits a long month into pages without dropping a check-in or its date', () => {
  const month = Array.from({ length: 60 }, (_, i) =>
    checkIn(`c${String(i).padStart(2, '0')}`, new Date(2026, 2, 1 + (i >> 2), 8 + (i % 4)), { entries: [broad('joy')], who: `person-${i}`, what: 'one\ntwo\nthree' }),
  );
  const paper = paperFor('US');
  const report = lay(month, paper);
  expect(report.pages.length).toBeGreaterThan(3);
  expectInside(report, paper.margin);
  const text = report.pages.flatMap(words).join('\n');
  for (let i = 0; i < 60; i++) expect(text).toMatch(new RegExp(`person-${i}$`, 'm'));
  // Every page after the first opens with the date it carries on from.
  for (const page of report.pages.slice(1)) expect(words(page)[0]).toMatch(/^\w+day, March \d+$/);
  expect(words(report.pages[0]).at(-1)).toBe(`Page 1 of ${report.pages.length}`);
});

it('breaks inside a check-in only when it is longer than a page', () => {
  const paper = paperFor('ES');
  const report = lay([checkIn('a', new Date(2026, 2, 3), { entries: [feels('joy.excited')], what: Array(100).fill('x').join('\n') })], paper);
  expect(report.pages.length).toBeGreaterThan(1);
  expectInside(report, paper.margin);
});

it('writes a PDF whose table points at each object', () => {
  const page = { jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), pixelWidth: 10, pixelHeight: 20 };
  const pdf = Array.from(picturesToPdf([page, page], 612, 792), (b) => String.fromCharCode(b)).join('');
  expect(pdf.startsWith('%PDF-1.4')).toBe(true);
  const start = Number(/startxref\n(\d+)/.exec(pdf)![1]);
  expect(pdf.slice(start, start + 4)).toBe('xref');
  const offsets = [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
  expect(offsets).toHaveLength(8);
  offsets.forEach((offset, i) => expect(pdf.slice(offset)).toMatch(new RegExp(`^${i + 1} 0 obj`)));
});
