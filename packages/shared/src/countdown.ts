/**
 * Exam countdown (ADR-160): the next few exams from Exam Rescue plans and exam-type planner tasks,
 * counted in calendar days in the student's own date (no clock times, so no daylight-saving drift).
 */
import { daysBetweenKeys, isValidDateKey } from './dates';

export interface CountdownSource {
  id: string;
  title: string;
  date: string;
  kind: 'plan' | 'task';
}

export interface CountdownItem extends CountdownSource {
  daysLeft: number;
}

export const COUNTDOWN_WINDOW_DAYS = 60;

export function examCountdown(sources: readonly CountdownSource[], today: string, limit = 3): CountdownItem[] {
  const seen = new Set<string>();
  const out: CountdownItem[] = [];
  // Plans first, so a task with the same title and date is folded into its plan.
  const ordered = [...sources].sort((a, b) => a.date.localeCompare(b.date) || (a.kind === b.kind ? 0 : a.kind === 'plan' ? -1 : 1));
  for (const s of ordered) {
    if (!isValidDateKey(s.date) || !isValidDateKey(today)) continue;
    const daysLeft = daysBetweenKeys(today, s.date);
    if (daysLeft < 0 || daysLeft > COUNTDOWN_WINDOW_DAYS) continue;
    const key = `${s.title.trim().toLowerCase()}|${s.date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...s, daysLeft });
    if (out.length >= limit) break;
  }
  return out;
}

export function countdownLabel(daysLeft: number): string {
  if (daysLeft <= 0) return 'Today';
  if (daysLeft === 1) return 'Tomorrow';
  if (daysLeft < 14) return `In ${daysLeft} days`;
  const weeks = Math.floor(daysLeft / 7);
  const rest = daysLeft % 7;
  return `In ${weeks} week${weeks === 1 ? '' : 's'}${rest ? ` ${rest} day${rest === 1 ? '' : 's'}` : ''}`;
}
