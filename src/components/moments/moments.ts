// The log behind the Moments screen: check-ins by month.
import type { CheckIn } from '../../db/types';
import { dayKeyOfIso } from '../history/dates';

/** The check-ins of one month, newest first. `key` is "YYYY-MM". */
export type MomentMonth = { key: string; data: CheckIn[] };

export function hasNote(checkIn: CheckIn): boolean {
  return !!checkIn.what?.trim();
}

/** Splits check-ins, newest first, into local months. */
export function byMonth(checkIns: readonly CheckIn[]): MomentMonth[] {
  const months: MomentMonth[] = [];
  for (const c of checkIns) {
    const key = dayKeyOfIso(c.createdAt).slice(0, 7);
    const last = months[months.length - 1];
    if (last?.key === key) last.data.push(c);
    else months.push({ key, data: [c] });
  }
  return months;
}
