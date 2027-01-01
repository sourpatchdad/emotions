// One check-in shared as a picture: a square card with its own painting, set like its page in the journal.
// Like the report, this only says where everything goes, so it can be tested without a screen.
import type { Card, CardBody, Contents } from './contents';
import { BODY, BODY_TALL, lineFrom } from '../../ui/art/bodyPlaces';
import { wrap, type Mark, type Measure, type Report, type ReportFont } from './report';

const SIDE = 440;
const MARGIN = 44;
const INNER = SIDE - MARGIN * 2;
/** The painting's own shape. */
const DOME = { width: INNER, height: (INNER * 64) / 100 };

type Style = { font: ReportFont; size: number; line: number; soft?: boolean };
const SAID: Style = { font: 'regular', size: 16, line: 23 };
const SOFT: Style = { ...SAID, soft: true };
const FELT: Style = { font: 'strong', size: 16, line: 23 };
const UNDER: Style = { font: 'regular', size: 14, line: 19, soft: true };
/** A step down as more names share the card, as on the page. */
const nameStyle = (n: number): Style => (n <= 2 ? { font: 'display', size: 34, line: 42 } : n === 3 ? { font: 'display', size: 28, line: 36 } : { font: 'display', size: 23, line: 31 });

const written = (text: string, x: number, y: number, s: Style): Mark => ({ kind: 'text', x, y: y + s.line / 2 + s.size * 0.33, text, font: s.font, size: s.size, soft: !!s.soft });

/** How tall the body is until it has faded into the paper. */
const TRUNK = BODY_TALL - 10;
/** Between the body and the words, for the lines. */
const TIE = 34;

/** The body in the middle or, with words beside it, both of them in the middle. Each word is tied by a line to its place. */
function bodyLine({ labels }: CardBody, measure: Measure) {
  const width = INNER - BODY.width - TIE;
  const said = labels.map(({ at, names, under }) => ({
    at,
    lines: [...wrap(names, width, (part) => measure(part, FELT.font, FELT.size)).map((text) => ({ text, s: FELT })), ...(under ? [{ text: under, s: UNDER }] : [])],
  }));
  const tall = (lines: { s: Style }[]) => lines.reduce((sum, l) => sum + l.s.line, 0);
  const words = said.reduce((sum, l) => sum + tall(l.lines), 0);
  const height = Math.max(TRUNK, words + 10 * (said.length + 1));
  const between = (height - words) / (said.length + 1);
  const widest = Math.max(0, ...said.flatMap((l) => l.lines.map(({ text, s }) => measure(text, s.font, s.size))));
  const left = (SIDE - BODY.width - (said.length > 0 ? TIE + widest : 0)) / 2;
  const right = left + BODY.width + TIE;
  return {
    height,
    marks: (y: number): Mark[] => {
      const ties: Mark[] = [];
      const texts: Mark[] = [];
      let top = y;
      for (const { at, lines } of said) {
        top += between;
        if (at) {
          const from = lineFrom(at);
          const end = right - 7;
          ties.push({ kind: 'tie', x: left + from.x, y: y + from.y, bend: { x: Math.max(left + from.x + 6, end - 16), y: top + FELT.line / 2 }, end });
        }
        for (const { text, s } of lines) {
          texts.push(written(text, right, top, s));
          top += s.line;
        }
      }
      return [{ kind: 'body', x: left, y, width: BODY.width, height: BODY_TALL }, ...ties, ...texts];
    },
  };
}

export function layoutCard({ opening }: Contents, card: Card, measure: Measure): Report {
  type Line = { height: number; marks?: (y: number) => Mark[] };
  const lines: Line[] = [];
  const gap = (height: number) => lines.push({ height });
  const say = (text: string, s: Style, way: 'center' | 'left' = 'center') => {
    for (const line of wrap(text, INNER, (part) => measure(part, s.font, s.size))) {
      const x = way === 'left' ? MARGIN : (SIDE - measure(line, s.font, s.size)) / 2;
      lines.push({ height: s.line, marks: (y) => [written(line, x, y, s)] });
    }
  };

  if (opening) {
    say(opening, SAID);
    gap(20);
  }
  lines.push({ height: DOME.height, marks: (y) => [{ kind: 'painting', x: MARGIN, y, ...DOME }] });
  gap(18);
  // The body stands in for the feelings when it came alone, as it does in the journal.
  const names = card.feelings.length > 0 ? card.feelings : card.sensations;
  if (names.length > 0) say(names.join(', '), nameStyle(names.length));
  if (card.body) {
    gap(14);
    lines.push(bodyLine(card.body, measure));
  } else if (card.feelings.length > 0 && card.sensations.length > 0) {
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
  for (const { height: h, marks: drawn } of lines) {
    if (drawn) marks.push(...drawn(y));
    y += h;
  }
  return { width: SIDE, height, pages: [marks] };
}
