/**
 * Before and after: how a student's score on a quiz changed between the first try and the latest.
 * This is the "pre/post" measure in the product spec §10. It is a rough signal, not proof of learning:
 * the questions are the same both times, so part of any rise is remembering them.
 */

export interface AttemptPoint {
  quizId: string;
  /** 0–100. */
  percent: number;
  /** ISO time of the attempt. */
  at: string;
}

export type GainSize = 'lower' | 'same' | 'small' | 'moderate' | 'large';

export interface QuizGain {
  quizId: string;
  attempts: number;
  first: number;
  latest: number;
  best: number;
  /** latest − first, in percentage points. */
  change: number;
  /**
   * Normalised gain (Hake): the share of the marks missed the first time that were won back,
   * from 0 to 1. Null when the first score was already 100% or the score fell.
   */
  gain: number | null;
  size: GainSize;
  /** Whole days between the first and the latest attempt. */
  days: number;
}

const clampPercent = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));

export function gainSize(first: number, latest: number): GainSize {
  if (latest < first) return 'lower';
  if (latest === first) return 'same';
  const g = first >= 100 ? 0 : (latest - first) / (100 - first);
  return g >= 0.7 ? 'large' : g >= 0.3 ? 'moderate' : 'small';
}

export const GAIN_LABEL: Record<GainSize, string> = { lower: 'Lower than the first try', same: 'No change', small: 'A little higher', moderate: 'Clearly higher', large: 'Much higher' };

/** One row per quiz that has been attempted at least twice, most recently retaken first. */
export function quizGains(attempts: AttemptPoint[]): QuizGain[] {
  const byQuiz = new Map<string, AttemptPoint[]>();
  for (const a of attempts) {
    if (!a.quizId || Number.isNaN(Date.parse(a.at))) continue;
    const list = byQuiz.get(a.quizId) ?? [];
    list.push(a);
    byQuiz.set(a.quizId, list);
  }
  const rows: (QuizGain & { latestAt: number })[] = [];
  for (const [quizId, list] of byQuiz) {
    if (list.length < 2) continue;
    list.sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
    const first = Math.round(clampPercent(list[0]!.percent));
    const latest = Math.round(clampPercent(list[list.length - 1]!.percent));
    const best = Math.round(Math.max(...list.map((x) => clampPercent(x.percent))));
    const firstAt = Date.parse(list[0]!.at);
    const latestAt = Date.parse(list[list.length - 1]!.at);
    const gain = latest >= first && first < 100 ? Math.round(((latest - first) / (100 - first)) * 100) / 100 : null;
    rows.push({ quizId, attempts: list.length, first, latest, best, change: latest - first, gain, size: gainSize(first, latest), days: Math.floor((latestAt - firstAt) / 86_400_000), latestAt });
  }
  return rows.sort((a, b) => b.latestAt - a.latestAt).map(({ latestAt: _latestAt, ...row }) => row);
}

export interface GainSummary {
  quizzes: number;
  improved: number;
  same: number;
  lower: number;
  /** Mean of latest − first over all retaken quizzes, in percentage points (one decimal). */
  averageChange: number;
  /** Mean first and latest scores (whole percentages). */
  averageFirst: number;
  averageLatest: number;
}

export function gainSummary(gains: QuizGain[]): GainSummary {
  const n = gains.length;
  if (!n) return { quizzes: 0, improved: 0, same: 0, lower: 0, averageChange: 0, averageFirst: 0, averageLatest: 0 };
  const sum = (f: (g: QuizGain) => number) => gains.reduce((t, g) => t + f(g), 0);
  return {
    quizzes: n,
    improved: gains.filter((g) => g.change > 0).length,
    same: gains.filter((g) => g.change === 0).length,
    lower: gains.filter((g) => g.change < 0).length,
    averageChange: Math.round((sum((g) => g.change) / n) * 10) / 10,
    averageFirst: Math.round(sum((g) => g.first) / n),
    averageLatest: Math.round(sum((g) => g.latest) / n),
  };
}

/** "First try 40%, now 80% (+40 points)." for one quiz, or null when it has been taken only once. */
export function gainSentence(g: QuizGain | undefined): string | null {
  if (!g) return null;
  const sign = g.change > 0 ? `+${g.change}` : String(g.change);
  return `First try ${g.first}%, now ${g.latest}% (${sign} point${Math.abs(g.change) === 1 ? '' : 's'}).`;
}
