/**
 * Study calendar (ADR-155): minutes studied per day over the last few weeks, as week columns that
 * start on Monday. Levels use fixed thresholds (not relative to the student's best day), so a shade
 * means the same amount of study every week.
 */
import { addDaysToKey, keyToUtcDate, localDateKey } from './dates';

export type ActivityLevel = 0 | 1 | 2 | 3 | 4;

export interface ActivityDay {
  day: string;
  minutes: number;
  level: ActivityLevel;
  /** After today: drawn empty, never counted. */
  future: boolean;
}

export interface ActivityGrid {
  /** Oldest week first; each week Monday → Sunday. */
  weeks: ActivityDay[][];
  activeDays: number;
  totalMinutes: number;
  /** Longest run of consecutive study days inside the grid. */
  longestRun: number;
  /** Days in the grid up to and including today. */
  daysShown: number;
}

/** 1–14 min, 15–29, 30–59, 60+. */
export const ACTIVITY_LEVELS: readonly { level: ActivityLevel; label: string }[] = [
  { level: 0, label: 'No study' },
  { level: 1, label: 'Under 15 min' },
  { level: 2, label: '15–29 min' },
  { level: 3, label: '30–59 min' },
  { level: 4, label: '1 hour or more' },
];

export function activityLevel(minutes: number): ActivityLevel {
  if (minutes <= 0) return 0;
  if (minutes < 15) return 1;
  if (minutes < 30) return 2;
  if (minutes < 60) return 3;
  return 4;
}

/** Monday of the week containing `day`. */
function mondayOf(day: string): string {
  const dow = keyToUtcDate(day).getUTCDay(); // 0 = Sunday
  return addDaysToKey(day, -((dow + 6) % 7));
}

export function activityGrid(sessions: readonly { at: string; minutes: number }[], today: string, weeks = 12, timeZone?: string): ActivityGrid {
  const perDay = new Map<string, number>();
  for (const s of sessions) {
    if (!(s.minutes > 0)) continue;
    const day = localDateKey(new Date(s.at), timeZone);
    perDay.set(day, (perDay.get(day) ?? 0) + s.minutes);
  }
  const start = addDaysToKey(mondayOf(today), -7 * (Math.max(1, weeks) - 1));
  const out: ActivityDay[][] = [];
  let activeDays = 0;
  let totalMinutes = 0;
  let run = 0;
  let longestRun = 0;
  let daysShown = 0;
  for (let w = 0; w < Math.max(1, weeks); w++) {
    const col: ActivityDay[] = [];
    for (let d = 0; d < 7; d++) {
      const day = addDaysToKey(start, w * 7 + d);
      const future = day > today;
      const minutes = future ? 0 : Math.round(perDay.get(day) ?? 0);
      col.push({ day, minutes, level: activityLevel(minutes), future });
      if (future) continue;
      daysShown++;
      totalMinutes += minutes;
      if (minutes > 0) {
        activeDays++;
        run++;
        longestRun = Math.max(longestRun, run);
      } else run = 0;
    }
    out.push(col);
  }
  return { weeks: out, activeDays, totalMinutes, longestRun, daysShown };
}
