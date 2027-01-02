// What a share says. Every format is made from this and from nothing else, so a detail that is
// switched off here cannot turn up in the picture, the PDF, the text or the name of the file.
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { dayKeyOfIso, keyToDate } from '../../domain/dates';
import { AREAS, nameOf, type Language } from '../../domain/vocabulary';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst } from '../../i18n/useLang';
import { feelingColor } from '../wheel/wheelColors';
import { byPlace, inColor, paintOf, placeOf, type Paint, type Place } from '../patterns/patterns';
import { tallyFeelings } from './select';

export const FIELDS = ['dates', 'times', 'feelings', 'sensations', 'notes', 'people', 'places'] as const;
export type Fields = Record<(typeof FIELDS)[number], boolean>;
/** What goes until the person decides. The rest is personal enough to be switched on by hand each time. */
export const TO_START: Fields = {
  dates: true, times: false, feelings: true, sensations: true, notes: false, people: false, places: false,
};

const HELD: Record<(typeof FIELDS)[number], (c: CheckIn) => boolean> = {
  dates: () => true,
  times: () => true,
  feelings: (c) => feelingsOf(c).length > 0,
  sensations: (c) => sensationsOf(c).length > 0,
  notes: (c) => !!c.what,
  people: (c) => !!c.who,
  places: (c) => !!c.where,
};

/** What these check-ins hold that is switched off. */
export const heldBack = (checkIns: readonly CheckIn[], fields: Fields) => FIELDS.filter((f) => !fields[f] && checkIns.some(HELD[f]));

/** A picture on light paper or on dark. A PDF is always on white, to be printed. */
export const LOOKS = ['light', 'dark'] as const;
export type Look = (typeof LOOKS)[number];

export type Translate = (key: string, vars?: Record<string, unknown>) => string;

export type SharedCheckIn = {
  id: string;
  time: string | null;
  feelings: { name: string; color: string | null }[];
  /** The body, the note, who and where, each with its label. */
  lines: string[];
};

/** `key` and `heading` are null when dates are left out. */
export type SharedDay = { key: string | null; heading: string | null; checkIns: SharedCheckIn[] };

/** The drawing of the body with the words beside it. */
export type CardBody = {
  /** The colors at each place. Without feelings there are none, and it is gray. */
  paint: Paint;
  /** Empty when the card is already named after them. `at` is null for what was felt all over, and `under` says so. */
  labels: { at: Place | null; names: string; under: string | null }[];
};

/** One check-in on its own, for a picture made like its page. It holds only what is switched on. */
export type Card = {
  /** What its painting is drawn from. Without feelings the sky is plain, and without times the light stands at noon. */
  painting: Pick<CheckIn, 'id' | 'createdAt' | 'allDay' | 'entries'>;
  feelings: string[];
  sensations: string[];
  /** Null unless the person asked for it, and it takes the place of the list of sensations. */
  body: CardBody | null;
  day: string | null;
  time: string | null;
  note: string | null;
  /** Who and where, each with its label. */
  around: string[];
};

export type Contents = {
  title: string;
  /** The first and last day in it, never a longer period than the check-ins cover. */
  range: string | null;
  /** What the person wrote to go first. */
  opening: string | null;
  summary: string[];
  days: SharedDay[];
  count: number;
  /** Null when there is more than one, or a summary to read first. */
  card: Card | null;
  look: Look;
};

export type ContentsOptions = { fields: Fields; summary: boolean; body?: boolean; look?: Look; lang: Language; locale: string; t: Translate };

/** Names in the summary. The check-ins under it hold the rest. */
const MOST = 5;

export function contentsOf(checkIns: readonly CheckIn[], options: ContentsOptions): Contents {
  const { fields, lang, locale, t } = options;
  const clock = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
  const names = (ids: string[]) => ids.map((id) => nameOf(id, lang)).join(', ');

  const shown = (c: CheckIn): SharedCheckIn => {
    const sensations = fields.sensations ? names(sensationsOf(c)) : '';
    return {
      id: c.id,
      time: !fields.times ? null : c.allDay ? t('context.allDay') : clock.format(new Date(c.createdAt)),
      feelings: fields.feelings ? feelingsOf(c).map((id) => ({ name: nameOf(id, lang), color: feelingColor(id) })) : [],
      lines: [
        sensations && t('share.sensations', { list: sensations }),
        fields.notes && c.what && t('share.note', { note: c.what }),
        fields.people && c.who && t('share.who', { who: c.who }),
        fields.places && c.where && t('share.where', { where: c.where }),
      ].filter((line): line is string => !!line),
    };
  };

  const byDay = new Map<string, SharedCheckIn[]>();
  const kept: CheckIn[] = [];
  for (const c of oldestFirst(checkIns)) {
    const one = shown(c);
    // A date or a time alone says nothing.
    if (one.feelings.length + one.lines.length === 0) continue;
    kept.push(c);
    const key = dayKeyOfIso(c.createdAt);
    const day = byDay.get(key);
    if (day) day.push(one);
    else byDay.set(key, [one]);
  }

  return {
    title: t('share.title'),
    opening: null,
    summary: options.summary ? summaryOf(kept, options) : [],
    count: kept.length,
    look: options.look ?? 'light',
    card: kept.length === 1 && !options.summary ? cardOf(kept[0], options) : null,
    ...(fields.dates
      ? datedDays(byDay, locale, t)
      : { range: null, days: kept.length > 0 ? [{ key: null, heading: null, checkIns: [...byDay.values()].flat() }] : [] }),
  };
}

function cardOf(c: CheckIn, { fields, body, lang, locale, t }: ContentsOptions): Card {
  const day = dayKeyOfIso(c.createdAt);
  const noon = keyToDate(day);
  noon.setHours(12);
  const long = dayFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const clock = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
  return {
    painting: {
      id: c.id,
      createdAt: fields.times ? c.createdAt : noon.toISOString(),
      allDay: !fields.times || c.allDay,
      entries: fields.feelings ? c.entries.map((e) => ({ ...e, symptomId: null })) : [],
    },
    feelings: fields.feelings ? feelingsOf(c).map((id) => nameOf(id, lang)) : [],
    sensations: fields.sensations ? sensationsOf(c).map((id) => nameOf(id, lang)) : [],
    body: body && fields.sensations && sensationsOf(c).length > 0 ? bodyFor(c, fields, lang) : null,
    day: fields.dates ? upperFirst(long.format(keyToDate(day)), locale) : null,
    time: !fields.times ? null : c.allDay ? t('context.allDay') : clock.format(new Date(c.createdAt)),
    note: (fields.notes && c.what) || null,
    around: [fields.people && c.who && t('share.who', { who: c.who }), fields.places && c.where && t('share.where', { where: c.where })].filter((line): line is string => !!line),
  };
}

/** As on the check-in's own page (`Felt`). */
function bodyFor(c: CheckIn, fields: Fields, lang: Language): CardBody {
  const paint = paintOf([c]);
  if (!fields.feelings) for (const place of Object.keys(paint) as (keyof Paint)[]) paint[place] = [];
  const felt = fields.feelings && feelingsOf(c).length > 0 ? sensationsOf(c) : [];
  const names = (ids: string[]) => ids.map((id) => nameOf(id, lang)).join(', ');
  const over = felt.filter((s) => !placeOf(s));
  const labels: CardBody['labels'] = byPlace(felt).map(([at, here]) => ({ at, names: names(here), under: null }));
  if (over.length > 0) labels.push({ at: null, names: names(over), under: AREAS.find((a) => a.id === 'body')!.name[lang] });
  return { paint: inColor(paint), labels };
}

/** One about the whole day opens its day. */
function oldestFirst(checkIns: readonly CheckIn[]): CheckIn[] {
  const place = (c: CheckIn) => `${dayKeyOfIso(c.createdAt)} ${c.allDay ? '' : c.createdAt} ${c.id}`;
  return checkIns
    .map((c) => ({ c, at: place(c) }))
    .sort((a, b) => (a.at < b.at ? -1 : 1))
    .map((x) => x.c);
}

function datedDays(byDay: Map<string, SharedCheckIn[]>, locale: string, t: Translate): Pick<Contents, 'range' | 'days'> {
  const keys = [...byDay.keys()];
  if (keys.length === 0) return { range: null, days: [] };
  const [first, last] = [keys[0], keys[keys.length - 1]];
  const one = first === last;
  const year = one || first.slice(0, 4) !== last.slice(0, 4) ? 'numeric' : undefined;
  const long = dayFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', year });
  const ends = dayFormat(locale, { month: 'long', day: 'numeric', year: 'numeric' });
  const heading = (key: string) => upperFirst(long.format(keyToDate(key)), locale);
  return {
    range: one ? heading(first) : t('share.range', { start: ends.format(keyToDate(first)), end: ends.format(keyToDate(last)) }),
    // One day is already named at the top.
    days: keys.map((key) => ({ key, heading: one ? null : heading(key), checkIns: byDay.get(key)! })),
  };
}

/** Counts of what was recorded, and nothing beyond that. */
function summaryOf(checkIns: readonly CheckIn[], { fields, lang, t }: ContentsOptions): string[] {
  if (checkIns.length === 0) return [];
  const count = t('share.count', { count: checkIns.length });
  const feelings = fields.feelings ? tallyFeelings(checkIns) : [];
  if (feelings.length === 0) return [count];
  // The space before a count does not break, so a number never starts a line.
  const list = feelings.slice(0, MOST).map((f) => `${nameOf(f.id, lang)}\u00a0(${f.count})`).join(', ');
  const more = feelings.length - MOST;
  return [count, t('share.most', { list: more > 0 ? t('share.andMore', { list, count: more }) : list })];
}

/** The name of the file, with the days it covers unless dates are left out. */
export function fileNameOf({ days }: Contents, t: Translate): string {
  const ends = [...new Set([days[0]?.key, days[days.length - 1]?.key])].filter(Boolean);
  return [t('share.fileName'), ...ends].join('-');
}
