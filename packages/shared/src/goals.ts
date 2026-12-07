/**
 * Weekly study goal and mastery milestones: the two XP rewards in the schedule that depend on
 * a run of learning rather than one activity (the product spec §7: weekly goal +150, mastery
 * milestone +75). Both are deterministic and awarded once (see xp.ts event keys).
 */
import { addDaysToKey, daysBetweenKeys, keyToUtcDate } from './dates';
import type { MasteryResult } from './mastery';

export const WEEKLY_GOAL_LIMITS = { min: 30, max: 1500, step: 30 } as const;

/** Monday of the week containing `day` (YYYY-MM-DD). Weeks run Monday to Sunday. */
export function weekStartKey(day: string): string {
  const dow = keyToUtcDate(day).getUTCDay(); // 0 = Sunday
  return addDaysToKey(day, -((dow + 6) % 7));
}

export function clampWeeklyGoal(minutes: number): number {
  const { min, max, step } = WEEKLY_GOAL_LIMITS;
  if (!Number.isFinite(minutes)) return min;
  return Math.max(min, Math.min(max, Math.round(minutes / step) * step));
}

/** Five days of the daily time budget: leaves two days a week free, with no penalty. */
export function defaultWeeklyGoal(dailyMinutes: number): number {
  return clampWeeklyGoal((dailyMinutes > 0 ? dailyMinutes : 30) * 5);
}

export interface WeeklyProgress {
  weekStart: string;
  weekEnd: string;
  goal: number;
  minutes: number;
  /** 0..1 */
  fraction: number;
  met: boolean;
  /** Days left after today, including Sunday. */
  daysLeft: number;
  /** Minutes Monday..Sunday. */
  byDay: number[];
}

/** Study minutes this week (from logged sessions, by local day) against the goal. */
export function weeklyProgress(sessions: readonly { day: string; minutes: number }[], goal: number, today: string): WeeklyProgress {
  const weekStart = weekStartKey(today);
  const weekEnd = addDaysToKey(weekStart, 6);
  const byDay = [0, 0, 0, 0, 0, 0, 0];
  for (const s of sessions) {
    if (s.day < weekStart || s.day > weekEnd) continue;
    const i = daysBetweenKeys(weekStart, s.day);
    byDay[i]! += Math.max(0, s.minutes);
  }
  const minutes = byDay.reduce((a, b) => a + b, 0);
  const g = clampWeeklyGoal(goal);
  return { weekStart, weekEnd, goal: g, minutes, fraction: Math.min(1, minutes / g), met: minutes >= g, daysLeft: daysBetweenKeys(today, weekEnd), byDay };
}

export const MASTERY_MILESTONES = [
  { level: 'proficient', min: 0.7, label: 'Proficient' },
  { level: 'mastered', min: 0.85, label: 'Mastered' },
] as const;
export type MilestoneLevel = (typeof MASTERY_MILESTONES)[number]['level'];

/**
 * Milestones a topic has reached now. Only measured mastery counts: "not enough evidence"
 * never earns one, however well the few answers went.
 */
export function reachedMilestones(r: Pick<MasteryResult, 'status' | 'mastery'>): MilestoneLevel[] {
  if (r.status !== 'measured' || r.mastery === null) return [];
  return MASTERY_MILESTONES.filter((m) => r.mastery! >= m.min).map((m) => m.level);
}

/** XP event key for a milestone: once per topic and level, ever (mastery can fade and return). */
export function milestoneKey(topicKey: string, level: MilestoneLevel): string {
  return `mastery:${topicKey}:${level}`;
}

export function weeklyGoalKey(weekStart: string): string {
  return `week:${weekStart}`;
}
