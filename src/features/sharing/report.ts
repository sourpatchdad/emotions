// The page behind "Share as a picture" and "Share as a PDF": where every word, dot and rule
// goes, in points. It draws nothing itself, so it can be tested without a screen.
import type { Contents, Translate } from './contents';

export type ReportFont = 'display' | 'regular' | 'medium' | 'strong';
type Style = { font: ReportFont; size: number; line: number; soft?: boolean };

export type Mark =
  | { kind: 'text'; x: number; y: number; text: string; font: ReportFont; size: number; soft: boolean }
  | { kind: 'dot'; x: number; y: number; r: number; color: string | null }
  | { kind: 'rule'; x: number; y: number; width: number }
  | { kind: 'painting'; x: number; y: number; width: number; height: number }
  | { kind: 'body'; x: number; y: number; width: number; height: number }
  /** From a place on the body, slanting to `bend`, then level to `end`. */
  | { kind: 'tie'; x: number; y: number; bend: { x: number; y: number }; end: number };

export type Report = { width: number; height: number; pages: Mark[][] };

export type Measure = (text: string, font: ReportFont, size: number) => number;

export type Page = {
  width: number;
  margin: number;
  /** Null makes one page as tall as it needs to be. */
  height: number | null;
};

const STYLE = {
  title: { font: 'display', size: 28, line: 36 },
  range: { font: 'regular', size: 17, line: 22, soft: true },
  day: { font: 'strong', size: 17, line: 24 },
  // The first line of a check-in stands beside its time, so these share one line height.
  time: { font: 'medium', size: 15, line: 22, soft: true },
  feeling: { font: 'strong', size: 17, line: 22 },
  note: { font: 'regular', size: 15, line: 22 },
  page: { font: 'regular', size: 13, line: 17, soft: true },
} satisfies Record<string, Style>;

const DOT = 5;
const INDENT = DOT * 2 + 8;
const FOOTER = 32;

/** Breaks text to `width`, keeping the line breaks a person typed. A word longer than a line is split.
 * A non-breaking space holds its two words together. */
export function wrap(text: string, width: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = '';
    for (const word of paragraph.split(/[^\S\u00a0]+/).filter(Boolean)) {
      const joined = line ? `${line} ${word}` : word;
      if (measure(joined) <= width) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const ch of word) {
        if (line && measure(line + ch) > width) {
          lines.push(line);
          line = '';
        }
        line += ch;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** One line of the page: its height, and its marks measured from its own top. */
type Row = { height: number; marks: Mark[] };

const gap = (height: number): Row => ({ height, marks: [] });

function shift(mark: Mark, y: number): Mark {
  return { ...mark, y: mark.y + y };
}

/** The words of a page, for someone who cannot see its picture. */
export const wordsOn = (marks: readonly Mark[]): string =>
  marks.flatMap((m) => (m.kind === 'text' ? [m.text] : [])).join('\n');

export function layoutReport(contents: Contents, t: Translate, page: Page, measure: Measure): Report {
  const { margin } = page;
  const inner = page.width - margin * 2;

  const textRows = (text: string, x: number, width: number, s: Style): Row[] =>
    wrap(text, width, (part) => measure(part, s.font, s.size)).map((line) => ({
      height: s.line,
      marks: [
        // The baseline: the face centered in its line box.
        { kind: 'text', x, y: s.line / 2 + s.size * 0.33, text: line, font: s.font, size: s.size, soft: !!s.soft },
      ],
    }));

  const all = contents.days.flatMap((d) => d.checkIns);
  // Times share one column, as wide as the longest of them needs. Without times there is none.
  const times = all.flatMap((c) => c.time ?? []);
  const timeWidth = Math.max(0, ...times.map((time) => measure(time, STYLE.time.font, STYLE.time.size)));
  const left = times.length > 0 ? margin + Math.ceil(Math.min(inner * 0.3, timeWidth)) + 20 : margin;
  const right = page.width - margin - left;
  // Every line starts where the feeling names do.
  const indent = all.some((c) => c.feelings.length > 0) ? INDENT : 0;

  const pages: Mark[][] = [[]];
  const bottom = page.height === null ? Infinity : page.height - margin - FOOTER;
  let y = margin;
  const newPage = () => {
    pages.push([]);
    y = margin;
  };
  const put = (row: Row) => {
    pages[pages.length - 1].push(...row.marks.map((m) => shift(m, y)));
    y += row.height;
  };
  const heightOf = (rows: Row[]) => rows.reduce((sum, r) => sum + r.height, 0);

  for (const row of [
    ...textRows(contents.title, margin, inner, STYLE.title),
    ...(contents.range ? textRows(contents.range, margin, inner, STYLE.range) : []),
  ]) {
    put(row);
  }
  for (const text of [contents.opening, contents.summary.join('\n')]) {
    if (!text) continue;
    put(gap(16));
    for (const row of textRows(text, margin, inner, STYLE.note)) {
      if (y + row.height > bottom) newPage();
      put(row);
    }
  }

  for (const day of contents.days) {
    const heading = day.heading ? [...textRows(day.heading, margin, inner, STYLE.day), gap(10)] : [];
    day.checkIns.forEach((c, i) => {
      const body: Row[] = c.feelings.flatMap((f) => {
        const [first, ...more] = textRows(f.name, left + indent, right - indent, STYLE.feeling);
        const dot: Mark = { kind: 'dot', x: left + DOT, y: STYLE.feeling.line / 2, r: DOT, color: f.color };
        return [{ ...first, marks: [dot, ...first.marks] }, ...more, gap(4)];
      });
      body.push(...c.lines.flatMap((line) => textRows(line, left + indent, right - indent, STYLE.note)));
      if (c.time) {
        const [time] = textRows(c.time, margin, inner, STYLE.time);
        body[0] = { ...body[0], marks: [...time.marks, ...body[0].marks] };
      }

      const lead =
        i === 0
          ? [gap(28), ...heading]
          : [gap(12), { height: 12, marks: [{ kind: 'rule', x: left, y: 0, width: right } as Mark] }];
      // A check-in stays whole. Moved to a new page, it takes its date along.
      if (y + heightOf(lead) + heightOf(body) > bottom && y > margin) {
        newPage();
        heading.forEach(put);
      } else {
        lead.forEach(put);
      }
      for (const row of body) {
        // Only a check-in longer than a page breaks inside.
        if (y + row.height > bottom) newPage();
        put(row);
      }
    });
  }

  const height = page.height ?? Math.ceil(y + margin);
  if (pages.length > 1) {
    pages.forEach((marks, i) => {
      const [row] = textRows(t('share.page', { page: i + 1, pages: pages.length }), margin, inner, STYLE.page);
      marks.push(...row.marks.map((m) => shift(m, height - margin - STYLE.page.line)));
    });
  }
  return { width: page.width, height, pages };
}

// Regions that print on US Letter; the rest of the world uses A4.
const LETTER = new Set(['US', 'CA', 'MX', 'PR', 'DO', 'GT', 'HN', 'SV', 'NI', 'CR', 'PA', 'CO', 'VE', 'CL', 'PH']);

export function paperFor(region?: string | null): Page {
  return !region || LETTER.has(region.toUpperCase())
    ? { width: 612, height: 792, margin: 56 }
    : { width: 595, height: 842, margin: 56 };
}

/** A picture is as wide as a phone and as tall as the check-ins need. */
export const PICTURE: Page = { width: 440, height: null, margin: 28 };
