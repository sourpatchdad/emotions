import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { dayKey } from '../domain/dates';

/** Today's local day. Tabs stay mounted overnight, so it moves on at midnight and when the app comes back. */
export function useToday(): string {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      const now = new Date();
      setToday(dayKey(now));
      clearTimeout(timer);
      timer = setTimeout(refresh, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
    }
    refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return today;
}
