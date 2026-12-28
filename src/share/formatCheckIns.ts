import type { CheckIn } from '../db/types';

export type ShareLang = 'en' | 'es';

export type FormatCheckInsOptions = {
  /** Already formatted range for the heading, e.g. "March 3" or "March 2 to 8". */
  rangeLabel: string;
  lang: ShareLang;
  t: (key: string, vars?: Record<string, unknown>) => string;
  labelFor: (id: string, lang: ShareLang) => string;
  /** BCP 47 locale for dates and times, e.g. "es-MX". */
  locale: string;
  /** IANA time zone; defaults to the device zone. */
  timeZone?: string;
  /** Weekly shares need an exact date even when only one day has entries. */
  includeDayHeadings?: boolean;
};

const SEPARATOR = ' · ';

/**
 * Plain text for the OS share sheet: a heading, then each check-in oldest first with its local
 * time, one line per feeling (core · nuance · body signal), and any context the person wrote.
 * When the check-ins span more than one local day, each day gets its own heading line.
 */
export function formatCheckInsForShare(checkIns: CheckIn[], opts: FormatCheckInsOptions): string {
  const { t, labelFor, lang, locale, timeZone } = opts;
  const lines: string[] = [t('share.heading', { range: opts.rangeLabel })];

  if (checkIns.length === 0) {
    lines.push('', t('share.none'));
    return lines.join('\n');
  }

  const timeFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone });
  const dayFormat = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone,
  });
  const dayKeyFormat = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  });

  const sorted = [...checkIns].sort((a, b) =>
    a.createdAt === b.createdAt ? (a.id < b.id ? -1 : 1) : a.createdAt < b.createdAt ? -1 : 1,
  );
  const dayKeys = sorted.map((c) => dayKeyFormat.format(new Date(c.createdAt)));
  const showDays = opts.includeDayHeadings || new Set(dayKeys).size > 1;

  let currentDay: string | null = null;
  sorted.forEach((checkIn, i) => {
    const date = new Date(checkIn.createdAt);
    lines.push('');
    if (showDays && dayKeys[i] !== currentDay) {
      currentDay = dayKeys[i];
      lines.push(capitalize(dayFormat.format(date), locale), '');
    }
    lines.push(timeFormat.format(date));
    for (const entry of checkIn.entries) {
      lines.push(
        [entry.coreId, entry.nuanceId, entry.symptomId].map((id) => labelFor(id, lang)).join(SEPARATOR),
      );
    }
    if (checkIn.who) lines.push(t('share.with', { who: checkIn.who }));
    if (checkIn.what) lines.push(t('share.what', { what: checkIn.what }));
    if (checkIn.where) lines.push(t('share.where', { where: checkIn.where }));
  });

  return lines.join('\n');
}

/** Spanish weekday names come back lowercase ("martes, 3 de marzo"); a line should start capitalized. */
function capitalize(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}
