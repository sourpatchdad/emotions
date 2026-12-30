import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { dayKey } from '../domain/dates';

/** What `read` says of the time. Tabs stay mounted for days, so it is read again at `next` and when the app comes back. */
function useClock(read: (now: Date) => string, next: (now: Date) => Date): string {
  const [said, setSaid] = useState(() => read(new Date()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      const now = new Date();
      setSaid(read(now));
      clearTimeout(timer);
      timer = setTimeout(refresh, next(now).getTime() - now.getTime());
    }
    refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [read, next]);
  return said;
}

const midnight = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
/** Today's local day. */
export const useToday = (): string => useClock(dayKey, midnight);

const hourKey = (now: Date) => `${dayKey(now)} ${now.getHours()}`;
const nextHour = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1);
/** Today's local day and the hour, for what follows the time of day. Each part of the day begins on an hour. */
export const useHour = (): string => useClock(hourKey, nextHour);
