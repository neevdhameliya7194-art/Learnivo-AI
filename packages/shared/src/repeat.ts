/**
 * Repeating planner tasks (ADR-154). Pure calendar arithmetic on YYYY-MM-DD keys, so time zones and
 * daylight saving never shift a date.
 *
 * When a repeating task is completed, the next copy is due on the first occurrence strictly after
 * today (and at least one step after the old due date). Finishing an overdue weekly task therefore
 * never creates a pile of already-overdue copies.
 */
import { addDaysToKey, isValidDateKey } from './dates';

export type TaskRepeat = 'daily' | 'weekdays' | 'weekly' | 'monthly';

export const TASK_REPEATS: readonly { value: TaskRepeat; label: string }[] = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month' },
];

export const isTaskRepeat = (v: unknown): v is TaskRepeat => v === 'daily' || v === 'weekdays' || v === 'weekly' || v === 'monthly';

const pad = (n: number) => String(n).padStart(2, '0');
const parts = (key: string) => key.split('-').map(Number) as [number, number, number];
/** 0 = Sunday … 6 = Saturday. */
const weekday = (key: string) => {
  const [y, m, d] = parts(key);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/**
 * One step forward. Monthly keeps the original day of the month (`anchorDay`) where it exists and
 * otherwise uses the month's last day: 31 Jan → 28/29 Feb → 31 Mar.
 */
export function stepRepeat(key: string, repeat: TaskRepeat, anchorDay?: number): string {
  switch (repeat) {
    case 'daily':
      return addDaysToKey(key, 1);
    case 'weekly':
      return addDaysToKey(key, 7);
    case 'weekdays': {
      let next = addDaysToKey(key, 1);
      while (weekday(next) === 0 || weekday(next) === 6) next = addDaysToKey(next, 1);
      return next;
    }
    case 'monthly': {
      const [y, m, d] = parts(key);
      const ny = m === 12 ? y + 1 : y;
      const nm = m === 12 ? 1 : m + 1;
      const day = Math.min(anchorDay ?? d, daysInMonth(ny, nm));
      return `${ny}-${pad(nm)}-${pad(day)}`;
    }
  }
}

/** The due date of the next copy, or null for an invalid date. */
export function nextOccurrence(due: string, repeat: TaskRepeat, today: string, anchorDay?: number): string | null {
  if (!isValidDateKey(due) || !isValidDateKey(today)) return null;
  const anchor = repeat === 'monthly' ? (anchorDay ?? parts(due)[2]) : undefined;
  let next = stepRepeat(due, repeat, anchor);
  // Bounded: a daily task overdue by ten years needs about 3,650 steps.
  for (let i = 0; next <= today && i < 5000; i++) next = stepRepeat(next, repeat, anchor);
  return next;
}

export function repeatLabel(repeat: TaskRepeat | null | undefined): string | null {
  return TASK_REPEATS.find((r) => r.value === repeat)?.label ?? null;
}
