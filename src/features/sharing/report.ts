// The page behind "Share as a picture" and "Share as a PDF": where every word, dot and rule
// goes, in points. It draws nothing itself, so it can be tested without a screen.
import type { CheckIn } from '../../storage/types';
import { capitalize, shareDays } from './days';
import type { FormatCheckInsOptions } from './formatCheckIns';

export type ReportFont = 'display' | 'regular' | 'medium' | 'strong';
type Style = { font: ReportFont; size: number; line: number; soft?: boolean };

export type Mark =
  | { kind: 'text'; x: number; y: number; text: string; font: ReportFont; size: number; soft: boolean }
  | { kind: 'dot'; x: number; y: number; r: number; coreId: string }
  | { kind: 'rule'; x: number; y: number; width: number };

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
  time: { font: 'medium', size: 15, line: 22, soft: true },
  feeling: { font: 'strong', size: 17, line: 22 },
  detail: { font: 'regular', size: 15, line: 20, soft: true },
  note: { font: 'regular', size: 15, line: 20 },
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

export function layoutReport(
  checkIns: readonly CheckIn[],
  opts: FormatCheckInsOptions,
  page: Page,
  measure: Measure,
): Report {
  const { t, labelFor, lang, locale, timeZone } = opts;
  const { margin } = page;
  const inner = page.width - margin * 2;
  const timeFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone });
  const dayFormat = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', timeZone });

  const textRows = (text: string, x: number, width: number, s: Style): Row[] =>
    wrap(text, width, (part) => measure(part, s.font, s.size)).map((line) => ({
      height: s.line,
      marks: [
        // The baseline: the face centered in its line box.
        { kind: 'text', x, y: s.line / 2 + s.size * 0.33, text: line, font: s.font, size: s.size, soft: !!s.soft },
      ],
    }));

  const days = shareDays(checkIns, timeZone);
  // One day is already named at the top.
  const showDays = opts.includeDayHeadings || days.length > 1;
  const timeOf = (c: CheckIn) => (c.allDay ? t('context.allDay') : timeFormat.format(new Date(c.createdAt)));
  // Times share one column, as wide as the longest of them needs.
  const timeWidth = Math.min(
    inner * 0.3,
    Math.max(0, ...checkIns.map((c) => measure(timeOf(c), STYLE.time.font, STYLE.time.size))),
  );
  const left = margin + Math.ceil(timeWidth) + 20;
  const right = page.width - margin - left;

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
    ...textRows(t('share.title'), margin, inner, STYLE.title),
    ...textRows(capitalize(opts.rangeLabel, locale), margin, inner, STYLE.range),
  ]) {
    put(row);
  }

  if (opts.summary?.length) {
    [gap(16), ...opts.summary.flatMap((line) => textRows(line, margin, inner, STYLE.note))].forEach(put);
  }

  if (days.length === 0) [gap(24), ...textRows(t('share.none'), margin, inner, STYLE.note)].forEach(put);

  for (const day of days) {
    const heading = textRows(capitalize(dayFormat.format(day.date), locale), margin, inner, STYLE.day);
    day.checkIns.forEach((c, i) => {
      const body: Row[] = c.entries.flatMap((e, n) => {
        const [first, ...more] = textRows(labelFor(e.nuanceId, lang), left + INDENT, right - INDENT, STYLE.feeling);
        const dot: Mark = { kind: 'dot', x: left + DOT, y: STYLE.feeling.line / 2, r: DOT, coreId: e.coreId };
        return [
          ...(n > 0 ? [gap(8)] : []),
          { ...first, marks: [dot, ...first.marks] },
          ...more,
          ...textRows(
            `${labelFor(e.coreId, lang)} · ${labelFor(e.symptomId, lang)}`,
            left + INDENT,
            right - INDENT,
            STYLE.detail,
          ),
        ];
      });
      const context = [
        c.who && t('share.with', { who: c.who }),
        c.what && t('share.what', { what: c.what }),
        c.where && t('share.where', { where: c.where }),
      ].filter((line): line is string => !!line);
      if (context.length > 0) {
        body.push(gap(6), ...context.flatMap((line) => textRows(line, left + INDENT, right - INDENT, STYLE.note)));
      }
      const [time] = textRows(timeOf(c), margin, inner, STYLE.time);
      body[0] = { ...body[0], marks: [...time.marks, ...body[0].marks] };

      const opening = showDays ? [...heading, gap(10)] : [];
      const lead =
        i === 0
          ? [gap(28), ...opening]
          : [gap(12), { height: 12, marks: [{ kind: 'rule', x: left, y: 0, width: right } as Mark] }];
      // A check-in stays whole. Moved to a new page, it takes its date along.
      if (y + heightOf(lead) + heightOf(body) > bottom && y > margin) {
        newPage();
        opening.forEach(put);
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
