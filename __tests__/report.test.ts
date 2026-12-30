import type { CheckIn } from '../src/storage/types';
import { formatCheckInsForShare, type FormatCheckInsOptions } from '../src/features/sharing/formatCheckIns';
import { picturesToPdf } from '../src/features/sharing/pdf';
import { PICTURE, layoutReport, paperFor, wrap, type Mark, type Report } from '../src/features/sharing/report';

const joy = { coreId: 'joy', nuanceId: 'joy.excited', symptomId: 'joy.excited.racing-heart' };
const fear = { coreId: 'fear', nuanceId: 'fear.anxious', symptomId: 'fear.anxious.tight-chest' };
const checkIn = (id: string, createdAt: string, extra: Partial<CheckIn> = {}): CheckIn => ({
  id, createdAt, direction: 'inside-out', entries: [joy], who: null, what: null, where: null, ...extra,
});
const opts: FormatCheckInsOptions = {
  rangeLabel: 'March 2026',
  lang: 'en',
  locale: 'en-US',
  timeZone: 'UTC',
  t: (key, vars) => (vars ? `${key} ${Object.values(vars).join(' ')}` : key),
  labelFor: (id) => id,
};
const measure = (text: string, _font: string, size: number) => text.length * size * 0.5;
const words = (marks: Mark[]) => marks.flatMap((m) => (m.kind === 'text' ? [m.text] : []));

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

it('gives every feeling in one check-in its own dot, name and line', () => {
  const report = layoutReport(
    [checkIn('a', '2026-03-03T09:05:00.000Z', { entries: [joy, fear], what: 'word '.repeat(90) })],
    { ...opts, includeDayHeadings: true }, PICTURE, measure,
  );
  expect(report.pages).toHaveLength(1);
  const marks = report.pages[0];
  expect(marks.flatMap((m) => (m.kind === 'dot' ? [m.coreId] : []))).toEqual(['joy', 'fear']);
  expect(words(marks)).toEqual(expect.arrayContaining(['joy.excited', 'fear.anxious', 'Tuesday, March 3']));
  expectInside(report, PICTURE.margin);
});

it('splits a long month into pages without dropping a check-in or its date', () => {
  const month = Array.from({ length: 60 }, (_, i) =>
    checkIn(`c${String(i).padStart(2, '0')}`, new Date(Date.UTC(2026, 2, 1 + (i >> 2), 8 + (i % 4))).toISOString(), {
      who: `person-${i}`,
    }),
  );
  const paper = paperFor('US');
  const report = layoutReport(month, opts, paper, measure);
  expect(report.pages.length).toBeGreaterThan(3);
  expectInside(report, paper.margin);
  const text = report.pages.flatMap(words).join('\n');
  for (let i = 0; i < 60; i++) expect(text).toMatch(new RegExp(`person-${i}$`, 'm'));
  // Every page after the first opens with the date it carries on from.
  for (const page of report.pages.slice(1)) expect(words(page)[0]).toMatch(/^\w+day, March \d+$/);
  expect(words(report.pages[0]).at(-1)).toBe(`share.page 1 ${report.pages.length}`);
});

it('breaks inside a check-in only when it is longer than a page', () => {
  const paper = paperFor('ES');
  const report = layoutReport(
    [checkIn('a', '2026-03-03T09:05:00.000Z', { what: Array(100).fill('x').join('\n') })],
    opts, paper, measure,
  );
  expect(report.pages.length).toBeGreaterThan(1);
  expectInside(report, paper.margin);
});

it('puts a whole-day check-in first on its day, in the picture and in the text', () => {
  const list = [
    checkIn('a', '2026-03-03T09:05:00.000Z'),
    checkIn('b', '2026-03-03T12:00:00.000Z', { allDay: true, entries: [fear] }),
  ];
  const drawn = words(layoutReport(list, opts, PICTURE, measure).pages[0]);
  expect(drawn.indexOf('context.allDay')).toBeLessThan(drawn.findIndex((w) => w.startsWith('9:05')));
  const text = formatCheckInsForShare(list, opts);
  expect(text.indexOf('context.allDay')).toBeLessThan(text.indexOf('9:05'));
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
