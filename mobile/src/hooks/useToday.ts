import { localDateKey } from '@learnivo/shared';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useDb } from '@/stores/db';

/**
 * Today's date key (YYYY-MM-DD) in the student's time zone, updated when the date changes: checked
 * every minute and whenever the app comes back to the foreground. Tabs stay mounted for days on a
 * phone, and with the React Compiler a plain todayKey() call in a component is computed only once.
 */
export function useToday(): string {
  const timeZone = useDb((s) => s.profile.timeZone);
  const [state, setState] = useState(() => ({ timeZone, key: localDateKey(new Date(), timeZone) }));
  useEffect(() => {
    // Returning the same object when nothing changed lets React skip the render.
    const check = () =>
      setState((prev) => {
        const key = localDateKey(new Date(), timeZone);
        return prev.key === key && prev.timeZone === timeZone ? prev : { timeZone, key };
      });
    const timer = setInterval(check, 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [timeZone]);
  // Right after a time-zone change, before the next check.
  return state.timeZone === timeZone ? state.key : localDateKey(new Date(), timeZone);
}
