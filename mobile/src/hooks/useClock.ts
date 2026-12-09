import { dayOfDateKey, localDateKey, minutesOfDay } from '@learnivo/shared';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useDb } from '@/stores/db';

export interface Clock {
  /** Today's date key (YYYY-MM-DD) in the student's time zone. */
  today: string;
  /** 0 = Monday … 6 = Sunday. */
  day: number;
  /** Minutes since midnight. */
  minutes: number;
}

function read(timeZone: string): Clock & { timeZone: string } {
  const now = new Date();
  const today = localDateKey(now, timeZone);
  return { timeZone, today, day: dayOfDateKey(today), minutes: minutesOfDay(now, timeZone) };
}

/**
 * The date, weekday and time of day in the student's time zone, refreshed every half minute and
 * whenever the app comes back to the foreground (see useToday for why a hook is needed).
 */
export function useClock(): Clock {
  const timeZone = useDb((s) => s.profile.timeZone);
  const [state, setState] = useState(() => read(timeZone));
  useEffect(() => {
    const check = () =>
      setState((prev) => {
        const next = read(timeZone);
        return prev.today === next.today && prev.minutes === next.minutes && prev.timeZone === next.timeZone ? prev : next;
      });
    const timer = setInterval(check, 30_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [timeZone]);
  return state.timeZone === timeZone ? state : read(timeZone);
}
