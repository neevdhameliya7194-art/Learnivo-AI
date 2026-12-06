/**
 * Timed mock exams built from the student's own quizzes. Everything here is local
 * and deterministic: question selection, the time limit, and scoring with optional
 * negative marking (as in GATE and many university MCQ papers). No AI involved.
 */
import { seededRandom } from './localgen';
import type { QuizQuestion } from './quiz';

export interface MockQuestion extends QuizQuestion {
  /** Quiz the question came from (for "practise this quiz" links). */
  sourceQuizId: string;
  /** Knowledge DNA topic the answer counts towards. */
  topicKey: string;
  /** Human-readable topic, e.g. "Operating Systems · Deadlocks". */
  topicLabel: string;
}

/** Marks deducted per wrong answer, as a fraction of one question's mark. */
export const NEGATIVE_MARKING = [
  { value: 0, label: 'None' },
  { value: 0.25, label: '−¼ per wrong' },
  { value: 1 / 3, label: '−⅓ per wrong' },
] as const;

export const MOCK_LIMITS = { minQuestions: 5, maxQuestions: 100, minMinutes: 5, maxMinutes: 180 } as const;
/** A mock earns the "mock exam" XP only when it is a real effort, so it can't be farmed. */
export const MOCK_XP_RULE = { minQuestions: 10, minAttemptedShare: 0.5 } as const;

/** Exam-style pacing: 1.5 minutes per MCQ, rounded up to 5 minutes, within the limits. */
export function suggestedMinutes(questionCount: number): number {
  const raw = Math.ceil((questionCount * 1.5) / 5) * 5;
  return Math.min(MOCK_LIMITS.maxMinutes, Math.max(MOCK_LIMITS.minMinutes, raw));
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return h >>> 0;
}

function shuffled<T>(items: readonly T[], rnd: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const normPrompt = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Picks `count` questions, spread evenly across topics (round-robin), with duplicate
 * prompts removed. The same pool and seed always give the same paper.
 */
export function pickMockQuestions(pool: readonly MockQuestion[], count: number, seed: string): MockQuestion[] {
  const rnd = seededRandom(hashSeed(seed));
  const seen = new Set<string>();
  const byTopic = new Map<string, MockQuestion[]>();
  for (const q of shuffled(pool, rnd)) {
    const key = normPrompt(q.prompt);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const list = byTopic.get(q.topicKey) ?? [];
    list.push(q);
    byTopic.set(q.topicKey, list);
  }
  const queues = shuffled([...byTopic.values()], rnd);
  const out: MockQuestion[] = [];
  while (out.length < count && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next && out.length < count) out.push(next);
    }
  }
  return out;
}

/** Milliseconds left, never negative. Based on the stored end time, so it survives app restarts. */
export function mockTimeLeft(endsAt: string, now: Date = new Date()): number {
  return Math.max(0, Date.parse(endsAt) - now.getTime());
}

/** "mm:ss", or "h:mm:ss" from one hour up. */
export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
}

export interface MockTopicScore {
  topicKey: string;
  label: string;
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
  /** correct / total, 0..100 */
  percent: number;
}

export interface MockScore {
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
  /** Marks after negative marking, 2 decimals; can be below zero, as in real exams. */
  marks: number;
  maxMarks: number;
  /** marks / maxMarks as a percentage, floored at 0 for display. */
  percent: number;
  /** correct / attempted, or null when nothing was attempted. */
  accuracy: number | null;
  /** Weakest topic first. */
  byTopic: MockTopicScore[];
  perQuestion: { questionId: string; chosen: number | null; correct: boolean }[];
}

/** One mark per question; each wrong answer loses `negative` marks; skipped answers score 0. */
export function scoreMock(questions: readonly MockQuestion[], answers: readonly (number | null | undefined)[], negative = 0): MockScore {
  const perQuestion = questions.map((q, i) => {
    const raw = answers[i];
    const chosen = raw === null || raw === undefined || raw < 0 || raw >= q.options.length ? null : raw;
    return { questionId: q.id, chosen, correct: chosen === q.answerIndex };
  });
  const topics = new Map<string, MockTopicScore>();
  let correct = 0;
  let wrong = 0;
  questions.forEach((q, i) => {
    const p = perQuestion[i]!;
    const t = topics.get(q.topicKey) ?? { topicKey: q.topicKey, label: q.topicLabel, correct: 0, wrong: 0, skipped: 0, total: 0, percent: 0 };
    t.total++;
    if (p.chosen === null) t.skipped++;
    else if (p.correct) {
      t.correct++;
      correct++;
    } else {
      t.wrong++;
      wrong++;
    }
    topics.set(q.topicKey, t);
  });
  const total = questions.length;
  const skipped = total - correct - wrong;
  const marks = Math.round((correct - wrong * Math.max(0, negative)) * 100) / 100;
  const byTopic = [...topics.values()]
    .map((t) => ({ ...t, percent: Math.round((t.correct / t.total) * 100) }))
    .sort((a, b) => a.percent - b.percent || b.total - a.total || a.label.localeCompare(b.label));
  return {
    correct,
    wrong,
    skipped,
    total,
    marks,
    maxMarks: total,
    percent: total ? Math.max(0, Math.round((marks / total) * 100)) : 0,
    accuracy: correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : null,
    byTopic,
    perQuestion,
  };
}

/** Whether a finished mock earns the mock-exam XP award. */
export function mockEarnsXp(score: Pick<MockScore, 'total' | 'correct' | 'wrong'>): boolean {
  return score.total >= MOCK_XP_RULE.minQuestions && score.correct + score.wrong >= score.total * MOCK_XP_RULE.minAttemptedShare;
}
