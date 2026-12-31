// One check-in shared as a picture: a square card with its own painting, set like its page in the journal.
// Like the report, this only says where everything goes, so it can be tested without a screen.
import type { Card, Contents } from './contents';
import { wrap, type Mark, type Measure, type Report, type ReportFont } from './report';

const SIDE = 440;
const MARGIN = 44;
const INNER = SIDE - MARGIN * 2;
/** The painting's own shape. */
const DOME = { width: INNER, height: (INNER * 64) / 100 };

type Style = { font: ReportFont; size: number; line: number; soft?: boolean };
const SAID: Style = { font: 'regular', size: 16, line: 23 };
const SOFT: Style = { ...SAID, soft: true };
/** A step down as more names share the card, as on the page. */
const nameStyle = (n: number): Style => (n <= 2 ? { font: 'display', size: 34, line: 42 } : n === 3 ? { font: 'display', size: 28, line: 36 } : { font: 'display', size: 23, line: 31 });

export function layoutCard({ opening }: Contents, card: Card, measure: Measure): Report {
  type Line = { height: number; mark?: (y: number) => Mark };
  const lines: Line[] = [];
  const gap = (height: number) => lines.push({ height });
  const say = (text: string, s: Style, way: 'center' | 'left' = 'center') => {
    for (const line of wrap(text, INNER, (part) => measure(part, s.font, s.size))) {
      const x = way === 'left' ? MARGIN : (SIDE - measure(line, s.font, s.size)) / 2;
      lines.push({ height: s.line, mark: (y) => ({ kind: 'text', x, y: y + s.line / 2 + s.size * 0.33, text: line, font: s.font, size: s.size, soft: !!s.soft }) });
    }
  };

  if (opening) {
    say(opening, SAID);
    gap(20);
  }
  lines.push({ height: DOME.height, mark: (y) => ({ kind: 'painting', x: MARGIN, y, ...DOME }) });
  gap(18);
  // The body stands in for the feelings when it came alone, as it does in the journal.
  const names = card.feelings.length > 0 ? card.feelings : card.sensations;
  if (names.length > 0) say(names.join(', '), nameStyle(names.length));
  if (card.feelings.length > 0 && card.sensations.length > 0) {
    gap(2);
    say(card.sensations.join(', '), SAID);
  }
  const at = [card.day, card.time].filter(Boolean).join(', ');
  if (at) {
    gap(names.length > 0 ? 4 : 0);
    say(at, SOFT);
  }
  // A person's own words are read from the left, as they were written.
  if (card.note) {
    gap(16);
    say(card.note, SAID, 'left');
  }
  if (card.around.length > 0) {
    gap(card.note ? 12 : 8);
    for (const line of card.around) say(line, SOFT, card.note ? 'left' : 'center');
  }

  const tall = lines.reduce((sum, l) => sum + l.height, 0);
  const height = Math.max(SIDE, Math.ceil(tall + MARGIN * 2));
  let y = (height - tall) / 2;
  const marks: Mark[] = [];
  for (const { height: h, mark } of lines) {
    if (mark) marks.push(mark(y));
    y += h;
  }
  return { width: SIDE, height, pages: [marks] };
}
