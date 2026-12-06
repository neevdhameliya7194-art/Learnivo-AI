/**
 * XP, levels and idempotent XP events.
 *
 * Every award has a deterministic `eventKey` (e.g. `quiz:<attemptId>`). Awarding
 * the same key twice is a no-op, so reconnect/sync/replay cannot duplicate XP.
 * Per-day caps per kind prevent farming.
 *
 * Level curve: total XP needed to REACH level n = 25 * n * (n - 1).
 *   L2 = 50, L5 = 500, L10 = 2 250, L21 = 10 500, L36 = 31 500, L51 = 63 750.
 */

export type XpKind =
  | 'session'
  | 'review_set'
  | 'quiz'
  | 'quiz_bonus'
  | 'daily_mission'
  | 'coding_challenge'
  | 'mock_exam'
  | 'mastery_milestone'
  | 'weekly_goal';

export const XP_RULES: Record<XpKind, { amount: number; dailyCap: number; label: string }> = {
  session: { amount: 10, dailyCap: 6, label: 'Learning session' },
  review_set: { amount: 15, dailyCap: 8, label: 'Flashcard review set' },
  quiz: { amount: 25, dailyCap: 8, label: 'Quiz completed' },
  quiz_bonus: { amount: 20, dailyCap: 8, label: 'Quiz score ≥ 90%' },
  daily_mission: { amount: 50, dailyCap: 1, label: 'Daily mission' },
  coding_challenge: { amount: 30, dailyCap: 5, label: 'Verified coding challenge' },
  mock_exam: { amount: 100, dailyCap: 2, label: 'Mock exam' },
  mastery_milestone: { amount: 75, dailyCap: 5, label: 'Mastery milestone' },
  weekly_goal: { amount: 150, dailyCap: 1, label: 'Weekly goal' },
};

export interface XpEvent {
  id: string;
  eventKey: string;
  kind: XpKind;
  amount: number;
  /** local date key (YYYY-MM-DD) used for daily caps */
  day: string;
  at: string;
}

export type AwardResult = { awarded: true; event: XpEvent } | { awarded: false; reason: 'duplicate' | 'daily_cap' };

export function tryAward(
  existing: readonly XpEvent[],
  input: { id: string; eventKey: string; kind: XpKind; day: string; at: string },
): AwardResult {
  if (existing.some((e) => e.eventKey === input.eventKey)) return { awarded: false, reason: 'duplicate' };
  const rule = XP_RULES[input.kind];
  const todayCount = existing.filter((e) => e.kind === input.kind && e.day === input.day).length;
  if (todayCount >= rule.dailyCap) return { awarded: false, reason: 'daily_cap' };
  return { awarded: true, event: { ...input, amount: rule.amount } };
}

/** Merge event lists from two devices/sources, deduplicating by eventKey. */
export function mergeXpEvents(a: readonly XpEvent[], b: readonly XpEvent[]): XpEvent[] {
  const map = new Map<string, XpEvent>();
  for (const e of [...a, ...b]) {
    const prev = map.get(e.eventKey);
    if (!prev || e.at < prev.at) map.set(e.eventKey, e);
  }
  return [...map.values()].sort((x, y) => x.at.localeCompare(y.at));
}

export function totalXp(events: readonly XpEvent[]): number {
  return events.reduce((s, e) => s + e.amount, 0);
}

export function xpToReachLevel(level: number): number {
  if (level <= 1) return 0;
  return 25 * level * (level - 1);
}

export function levelFromXp(xp: number): number {
  let level = 1;
  while (xpToReachLevel(level + 1) <= xp) level++;
  return level;
}

export function levelTitle(level: number): string {
  if (level <= 5) return 'Beginner';
  if (level <= 10) return 'Explorer';
  if (level <= 20) return 'Problem Solver';
  if (level <= 35) return 'Engineer';
  if (level <= 50) return 'Innovator';
  return 'Mastermind';
}

export function levelProgress(xp: number): { level: number; title: string; current: number; needed: number; fraction: number } {
  const level = levelFromXp(xp);
  const base = xpToReachLevel(level);
  const next = xpToReachLevel(level + 1);
  const current = xp - base;
  const needed = next - base;
  return { level, title: levelTitle(level), current, needed, fraction: needed > 0 ? current / needed : 0 };
}
