/**
 * Flexible streaks: a day counts when any learning activity happened.
 * One missed day ("rest day") is forgiven per rolling 7 days, so a single break
 * never resets progress. Today being inactive does not break the streak
 * (the student still has time).
 */
import { addDaysToKey } from './dates';

export interface StreakResult {
  current: number;
  best: number;
  activeToday: boolean;
  restDaysUsed: number;
}

export function computeStreak(activeDays: Iterable<string>, todayKey: string): StreakResult {
  const set = new Set(activeDays);
  const activeToday = set.has(todayKey);
  const current = walk(set, activeToday ? todayKey : addDaysToKey(todayKey, -1));
  const best = Math.max(current.count, bestStreak(set));
  return { current: current.count, best, activeToday, restDaysUsed: current.rests };
}

function walk(set: Set<string>, startKey: string): { count: number; rests: number } {
  let count = 0;
  let rests = 0;
  let lastRestIndex = -Infinity;
  let key = startKey;
  for (let i = 0; i < 3660; i++) {
    if (set.has(key)) {
      count++;
    } else {
      const prevKey = addDaysToKey(key, -1);
      const canRest = count > 0 && set.has(prevKey) && i - lastRestIndex > 7;
      if (!canRest) break;
      rests++;
      lastRestIndex = i;
    }
    key = addDaysToKey(key, -1);
  }
  return { count, rests };
}

function bestStreak(set: Set<string>): number {
  let best = 0;
  for (const day of set) {
    // only start walks at the end of a run
    if (set.has(addDaysToKey(day, 1)) || set.has(addDaysToKey(day, 2))) continue;
    best = Math.max(best, walk(set, day).count);
  }
  return best;
}
