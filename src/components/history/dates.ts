// Calendar math for the History screen. Every day key is the person's local
// calendar day ("YYYY-MM-DD"), derived from the UTC timestamp a check-in stores.

export type Lang = 'en' | 'es';

export type MonthRef = { year: number; month: number }; // month is 0..11

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function dayKeyOfIso(iso: string): string {
  return dayKey(new Date(iso));
}

export function monthOf(d: Date): MonthRef {
  return { year: d.getFullYear(), month: d.getMonth() };
}

/** Keep the selected day in the displayed month, including shorter months. */
export function shiftMonth(key: string, delta: number): string {
  const date = keyToDate(key);
  const last = new Date(date.getFullYear(), date.getMonth() + delta + 1, 0);
  last.setDate(Math.min(date.getDate(), last.getDate()));
  return dayKey(last);
}

/** The day `delta` days away from `key`, by local calendar date. */
export function shiftDays(key: string, delta: number): string {
  const date = keyToDate(key);
  return dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta));
}

export function sameMonth(a: MonthRef, b: MonthRef): boolean {
  return a.year === b.year && a.month === b.month;
}

// Regions whose calendars start on Sunday (CLDR), among those where English
// or Spanish is spoken. Spain and most of South America start on Monday.
const SUNDAY_FIRST = new Set([
  'US', 'CA', 'MX', 'PR', 'DO', 'GT', 'HN', 'SV', 'NI', 'PA', 'CO', 'VE', 'PE', 'PY',
  'PH', 'JM', 'BZ', 'BS', 'TT', 'ZA', 'IN', 'KE',
]);

/**
 * First day of the week for the phone's region. Without a region, English
 * follows the US and Spanish follows Spain.
 */
export function weekStartFor(lang: Lang, region?: string | null): 0 | 1 {
  if (region) return SUNDAY_FIRST.has(region.toUpperCase()) ? 0 : 1;
  return lang === 'es' ? 1 : 0;
}

/**
 * Cells for a month grid: leading nulls pad the first week so day 1 falls
 * under its weekday, trailing nulls complete the last week.
 */
export function monthCells(m: MonthRef, weekStart: 0 | 1): (Date | null)[] {
  const first = new Date(m.year, m.month, 1);
  const lead = (first.getDay() - weekStart + 7) % 7;
  const days = new Date(m.year, m.month + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(new Date(m.year, m.month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** First and last local day of the week that holds `d`. */
export function weekRange(d: Date, weekStart: 0 | 1): { start: Date; end: Date } {
  const offset = (d.getDay() - weekStart + 7) % 7;
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  return { start, end };
}

/** Narrow weekday initials in display order, localized. */
export function weekdayInitials(locale: string, weekStart: 0 | 1): string[] {
  const fmt = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
  // 2024-01-07 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 7 + weekStart + i)));
}
