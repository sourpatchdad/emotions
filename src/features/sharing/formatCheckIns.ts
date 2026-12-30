import type { CheckIn } from '../../storage/types';
import { capitalize, shareDays } from './days';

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
  /** Lines under the heading that sum up what follows. */
  summary?: readonly string[];
};

const SEPARATOR = ' · ';

/**
 * Plain text for the OS share sheet: a heading, then each check-in oldest first with its local
 * time, one line per feeling (core · nuance · body signal), and any context the person wrote.
 * When the check-ins span more than one local day, each day gets its own heading line.
 */
export function formatCheckInsForShare(checkIns: CheckIn[], opts: FormatCheckInsOptions): string {
  const { t, labelFor, lang, locale, timeZone } = opts;
  // Spanish writes days, months and "del" in lower case once they are not first.
  const range = lang === 'es' ? opts.rangeLabel.charAt(0).toLocaleLowerCase(locale) + opts.rangeLabel.slice(1) : opts.rangeLabel;
  const lines: string[] = [t('share.heading', { range })];

  if (checkIns.length === 0) {
    lines.push('', t('share.none'));
    return lines.join('\n');
  }

  if (opts.summary?.length) lines.push(...opts.summary);

  const timeFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone });
  const dayFormat = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone,
  });
  const days = shareDays(checkIns, timeZone);
  const showDays = opts.includeDayHeadings || days.length > 1;

  for (const day of days) {
    if (showDays) lines.push('', capitalize(dayFormat.format(day.date), locale));
    for (const checkIn of day.checkIns) {
      lines.push('', checkIn.allDay ? t('context.allDay') : timeFormat.format(new Date(checkIn.createdAt)));
      for (const entry of checkIn.entries) {
        lines.push(
          [entry.coreId, entry.nuanceId, entry.symptomId].map((id) => labelFor(id, lang)).join(SEPARATOR),
        );
      }
      if (checkIn.who) lines.push(t('share.with', { who: checkIn.who }));
      if (checkIn.what) lines.push(t('share.what', { what: checkIn.what }));
      if (checkIn.where) lines.push(t('share.where', { where: checkIn.where }));
    }
  }

  return lines.join('\n');
}
