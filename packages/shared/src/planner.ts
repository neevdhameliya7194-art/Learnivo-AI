/**
 * Deterministic study planning.
 *
 * - planToday(): fits pending tasks + due reviews into the student's daily time budget,
 *   ordered by urgency (overdue > due soon > priority).
 * - planExam() (Exam Rescue): spreads topics across the days before an exam, reserves
 *   the final ~20% of days for revision, never exceeds the daily budget, and flags
 *   impossible schedules instead of promising a result.
 */
import { addDaysToKey, daysBetweenKeys } from './dates';

export interface PlannableTask {
  id: string;
  title: string;
  due?: string | null; // YYYY-MM-DD
  estMinutes: number;
  priority: 1 | 2 | 3; // 3 = high
  done: boolean;
}

export interface PlanBlock {
  kind: 'task' | 'review' | 'learn' | 'revise' | 'mock' | 'buffer';
  title: string;
  minutes: number;
  refId?: string;
  reason?: string;
}

export function urgencyScore(t: PlannableTask, todayKey: string): number {
  const p = t.priority * 10;
  if (!t.due) return p;
  const days = daysBetweenKeys(todayKey, t.due);
  if (days < 0) return 100 + p; // overdue
  if (days === 0) return 80 + p;
  return Math.max(0, 60 - days * 6) + p;
}

export function planToday(input: {
  todayKey: string;
  dailyMinutes: number;
  tasks: PlannableTask[];
  dueReviews: number;
}): { blocks: PlanBlock[]; usedMinutes: number; deferred: PlannableTask[] } {
  const budget = Math.max(0, Math.round(input.dailyMinutes));
  const blocks: PlanBlock[] = [];
  let used = 0;
  if (input.dueReviews > 0 && budget > 0) {
    // ~1 minute per card, at least 5, at most a third of the budget
    const m = Math.min(Math.max(5, input.dueReviews), Math.max(5, Math.floor(budget / 3)), budget);
    blocks.push({ kind: 'review', title: `Review ${input.dueReviews} due flashcard${input.dueReviews === 1 ? '' : 's'}`, minutes: m, reason: 'Spaced repetition keeps memory fresh' });
    used += m;
  }
  const pending = input.tasks
    .filter((t) => !t.done)
    .sort((a, b) => urgencyScore(b, input.todayKey) - urgencyScore(a, input.todayKey) || a.title.localeCompare(b.title));
  const deferred: PlannableTask[] = [];
  for (const t of pending) {
    const remaining = budget - used;
    const est = Math.max(5, Math.round(t.estMinutes));
    if (remaining >= est) {
      blocks.push({ kind: 'task', title: t.title, minutes: est, refId: t.id, reason: reasonFor(t, input.todayKey) });
      used += est;
    } else if (remaining >= 15 && t.due && daysBetweenKeys(input.todayKey, t.due) <= 1) {
      // urgent: start it with the time left
      blocks.push({ kind: 'task', title: `${t.title} (start)`, minutes: remaining, refId: t.id, reason: 'Due very soon — partial session' });
      used += remaining;
    } else {
      deferred.push(t);
    }
  }
  return { blocks, usedMinutes: used, deferred };
}

function reasonFor(t: PlannableTask, todayKey: string): string {
  if (!t.due) return t.priority === 3 ? 'High priority' : 'Keeps you moving';
  const d = daysBetweenKeys(todayKey, t.due);
  if (d < 0) return `Overdue by ${-d} day${d === -1 ? '' : 's'}`;
  if (d === 0) return 'Due today';
  return `Due in ${d} day${d === 1 ? '' : 's'}`;
}

export interface ExamTopicInput {
  name: string;
  priority: 1 | 2 | 3;
  /** self-rated confidence 1 (lost) .. 5 (confident) */
  confidence: 1 | 2 | 3 | 4 | 5;
  estMinutes?: number;
}

export interface ExamPlanDay {
  date: string;
  blocks: PlanBlock[];
  minutes: number;
}

export interface ExamPlanResult {
  feasible: boolean;
  daysAvailable: number;
  requiredMinutes: number;
  availableMinutes: number;
  days: ExamPlanDay[];
  droppedTopics: string[];
  warnings: string[];
}

const BASE_TOPIC_MINUTES = 90;

export function topicNeedMinutes(t: ExamTopicInput): number {
  const base = t.estMinutes ?? BASE_TOPIC_MINUTES;
  const confidenceFactor = 1 + (3 - t.confidence) * 0.25; // 1→1.5, 5→0.5
  return Math.max(15, Math.round(base * confidenceFactor));
}

export function planExam(input: {
  todayKey: string;
  examDate: string;
  dailyMinutes: number;
  topics: ExamTopicInput[];
}): ExamPlanResult {
  const warnings: string[] = [];
  const daysAvailable = daysBetweenKeys(input.todayKey, input.examDate); // study days before exam day
  const daily = Math.max(0, Math.round(input.dailyMinutes));
  if (daysAvailable <= 0) {
    return { feasible: false, daysAvailable: 0, requiredMinutes: 0, availableMinutes: 0, days: [], droppedTopics: [], warnings: ['The exam date must be after today.'] };
  }
  if (daily < 15) warnings.push('A daily budget under 15 minutes is too small for meaningful study.');

  const topics = [...input.topics]
    .filter((t) => t.name.trim())
    .sort((a, b) => b.priority - a.priority || a.confidence - b.confidence || a.name.localeCompare(b.name));
  const learnNeed = topics.map((t) => ({ t, learn: topicNeedMinutes(t), revise: Math.max(10, Math.round(topicNeedMinutes(t) * 0.3)) }));
  const requiredMinutes = learnNeed.reduce((s, x) => s + x.learn + x.revise, 0);
  const availableMinutes = daysAvailable * daily;

  // Drop lowest-priority topics until it fits (flag, never silently).
  const kept = [...learnNeed];
  const droppedTopics: string[] = [];
  let total = requiredMinutes;
  while (total > availableMinutes && kept.length > 0) {
    const last = kept.pop()!;
    droppedTopics.unshift(last.t.name);
    total -= last.learn + last.revise;
  }
  const feasible = droppedTopics.length === 0;
  if (!feasible) {
    warnings.push(`Not enough time for everything: needs about ${Math.round(requiredMinutes / 60)}h but you have ${Math.round(availableMinutes / 60)}h. Lower-priority topics were moved out — increase daily time or reduce scope.`);
  }

  const reviseDays = Math.max(1, Math.round(daysAvailable * 0.2));
  const days: ExamPlanDay[] = Array.from({ length: daysAvailable }, (_, i) => ({ date: addDaysToKey(input.todayKey, i), blocks: [], minutes: 0 }));

  // Fill learn blocks across learn days, splitting topics when a day fills up.
  const learnQueue = kept.map((x) => ({ name: x.t.name, left: x.learn }));
  const reviseQueue = kept.map((x) => ({ name: x.t.name, left: x.revise }));
  let dayIdx = 0;
  for (const item of learnQueue) {
    while (item.left > 0 && dayIdx < daysAvailable) {
      const day = days[dayIdx]!;
      const room = daily - day.minutes;
      // Learning fills days in order; it only spills into the revision window when it must.
      if (room < 10) {
        dayIdx++;
        continue;
      }
      const m = Math.min(room, item.left);
      day.blocks.push({ kind: 'learn', title: item.name, minutes: m, reason: 'Learn & practise' });
      day.minutes += m;
      item.left -= m;
      if (daily - day.minutes < 10) dayIdx++;
    }
  }
  // Revision fills from the end backwards so it lands close to the exam.
  let rIdx = daysAvailable - 1;
  for (const item of reviseQueue) {
    while (item.left > 0 && rIdx >= 0) {
      const day = days[rIdx]!;
      const room = daily - day.minutes;
      if (room < 10) {
        rIdx--;
        continue;
      }
      const m = Math.min(room, item.left);
      day.blocks.push({ kind: 'revise', title: item.name, minutes: m, reason: 'Active recall revision' });
      day.minutes += m;
      item.left -= m;
    }
  }
  // Leftover time in the final days becomes mock practice.
  for (let i = Math.max(0, daysAvailable - reviseDays); i < daysAvailable; i++) {
    const day = days[i]!;
    const room = daily - day.minutes;
    if (room >= 20 && kept.length > 0) {
      day.blocks.push({ kind: 'mock', title: 'Timed practice questions', minutes: room, reason: 'Exam-style practice' });
      day.minutes += room;
    }
  }
  return { feasible, daysAvailable, requiredMinutes, availableMinutes, days, droppedTopics, warnings };
}
