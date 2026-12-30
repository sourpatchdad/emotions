import type { CheckIn } from '../../storage/types';

export type ShareDay = { key: string; date: Date; checkIns: CheckIn[] };

/**
 * The check-ins to share, by local day and oldest first. One about the whole day opens its day.
 */
export function shareDays(checkIns: readonly CheckIn[], timeZone?: string): ShareDay[] {
  const keyFormat = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone });
  const days = new Map<string, ShareDay>();
  const sorted = [...checkIns].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || (a.id < b.id ? -1 : 1),
  );
  for (const c of sorted) {
    const date = new Date(c.createdAt);
    const key = keyFormat.format(date);
    const day = days.get(key);
    if (day) day.checkIns.push(c);
    else days.set(key, { key, date, checkIns: [c] });
  }
  return [...days.values()].map((day) => ({
    ...day,
    checkIns: [...day.checkIns.filter((c) => c.allDay), ...day.checkIns.filter((c) => !c.allDay)],
  }));
}

/** Spanish weekday names come back lowercase ("martes, 3 de marzo"); a line should start capitalized. */
export function capitalize(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}
