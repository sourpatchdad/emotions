import { readSetting, writeSetting } from '../../settings/store';
import type { SendResult } from './reportFile';

// A date and nothing else: which check-ins went, and to whom, is not kept.
const KEY = 'share.last';

/** The day a period of check-ins was last shared, or null. */
export function lastSharedDay(): string | null {
  const day = readSetting(KEY);
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

/**
 * "Since I last shared" counts from the last time this device said a share went through: an iPhone
 * or a browser reporting that the person picked somewhere to send it. A download is a file they
 * keep, a closed share sheet is nothing, and Android never says which it was, so none of those
 * count. Neither does sharing check-ins opened from the journal, because only a choice of period
 * is a catching up that the next one can continue from.
 */
export function rememberShare(result: SendResult, choseAPeriod: boolean, today: string): void {
  if (result === 'shared' && choseAPeriod) writeSetting(KEY, today);
}
