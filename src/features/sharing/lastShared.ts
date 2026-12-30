import { readSetting, writeSetting } from '../../settings/store';

// A date and nothing else: which check-ins went, and to whom, is not kept.
const KEY = 'share.last';

/** The day a range of check-ins was last shared, or null. */
export function lastSharedDay(): string | null {
  const day = readSetting(KEY);
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

export function rememberShared(day: string): void {
  writeSetting(KEY, day);
}
