/**
 * Timed mock exams built from the student's own quizzes. Everything here is local
 * and deterministic: question selection, the time limit, and scoring with optional
 * negative marking (as in GATE and many university MCQ papers). No AI involved.
 */
import { seededRandom } from './localgen';
import { isAnswerCorrect, isAnswered, type QuizQuestion } from './quiz';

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
  /** `chosen` is the option index, or the typed value for a numerical-value question. */
  perQuestion: { questionId: string; chosen: number | null; correct: boolean }[];
}

/**
 * One mark per question; each wrong answer loses `negative` marks; skipped answers score 0.
 * Numerical-value questions follow the same scheme (JEE Main also deducts for a wrong numerical
 * answer); their stored answer is the typed value, so any finite number counts as attempted.
 */
export function scoreMock(questions: readonly MockQuestion[], answers: readonly (number | null | undefined)[], negative = 0): MockScore {
  const perQuestion = questions.map((q, i) => {
    const raw = answers[i];
    const chosen = isAnswered(q, raw) ? raw : null;
    return { questionId: q.id, chosen, correct: isAnswerCorrect(q, chosen) };
  });
  const topics = new Map<string, MockTopicScore>();
  let correct = 0;
  let wrong = 0;
  questions.forEach((q, i) => {
    const p = perQuestion[i]!;
    const t = topics.get(q.topicKey) ?? { topicKey: q.topicKey, label: q.topicLabel, correct: 0, wrong: 0, skipped: 0, total: 0, percent: 0 };
    t.total++;
    // A dropped question counts as right even when skipped (the exam body gave everyone the marks).
    if (p.correct) {
      t.correct++;
      correct++;
    } else if (p.chosen === null) t.skipped++;
    else {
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

// ---------------------------------------------------------------------------------------------
// Mistake analysis after a mock (ADR: estimates from this one test, never ranks or percentiles)

/**
 * The thresholds behind the mistake labels, shown to the student in plain words:
 * - "Too quick": a wrong answer given in under half your average time per answered question
 *   (a possible careless slip). Needs at least `minTimedForPace` timed, answered questions.
 * - "Time sink": a question that took more than twice that average, right, wrong or left.
 * - "Concept gap": a chapter with accuracy below 50% over at least 2 answered questions.
 * - "Skipped": not answered.
 */
export const MOCK_ANALYSIS_RULES = { tooQuickShare: 0.5, timeSinkFactor: 2, conceptGapAccuracy: 50, conceptGapMinAttempted: 2, minTimedForPace: 3 } as const;

export interface MockGroupStats {
  key: string;
  label: string;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  /** Marks scored after negative marking (one mark per question), 2 decimals. */
  marks: number;
  maxMarks: number;
  /** maxMarks − marks: what wrong and skipped questions cost. */
  marksLost: number;
  /** correct / attempted as a percentage, or null when nothing here was attempted. */
  accuracy: number | null;
  /** Time spent on these questions, or null when times were not recorded. */
  timeMs: number | null;
}

export interface MockQuestionInsight {
  index: number;
  questionId: string;
  topicKey: string;
  topicLabel: string;
  status: 'correct' | 'wrong' | 'skipped';
  /** Time on screen, or null when not recorded (mocks taken before timing existed). */
  timeMs: number | null;
  tooQuick: boolean;
  timeSink: boolean;
}

export interface MockAnalysis {
  score: MockScore;
  attempted: number;
  unattempted: number;
  timeUsedMs: number;
  timeAllowedMs: number;
  /** timeUsedMs spread over every question. */
  avgMsPerQuestion: number | null;
  /** Average time on answered questions (the basis for "too quick" and "time sink"), or null without enough timed answers. */
  avgMsPerAnswered: number | null;
  /** Whether per-question times were recorded for this attempt. */
  timed: boolean;
  /** By subject (the part of the topic label before " · "), weakest first. */
  bySubject: MockGroupStats[];
  /** By chapter or topic (the full topic label), weakest first. */
  byChapter: MockGroupStats[];
  /** Question indexes per label. */
  tooQuick: number[];
  timeSink: number[];
  skipped: number[];
  /** Chapters below the concept-gap line. */
  conceptGaps: MockGroupStats[];
  /** Marks lost to negative marking: what leaving the wrong answers blank would have saved. */
  negativeLost: number;
  /** Up to three chapters that cost the most marks. */
  weakest: MockGroupStats[];
  perQuestion: MockQuestionInsight[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Marks for display on a paper's own scale. Scoring and analysis stay in 1-mark units (a right answer
 * is 1); a JEE Main or NEET mock shows them ×4, so +4 right and −1 wrong as on the real paper.
 * A missing, non-finite or non-positive scale means 1, so older mocks show exactly as before.
 */
export function scaledMarks(marks: number, scale?: number | null): number {
  const s = typeof scale === 'number' && Number.isFinite(scale) && scale > 0 ? scale : 1;
  return r2(marks * s);
}
const subjectOf = (label: string) => {
  const i = label.indexOf(' · ');
  return i > 0 ? label.slice(0, i) : label;
};

function groupStats(key: string, label: string, items: readonly MockQuestionInsight[], negative: number, timed: boolean): MockGroupStats {
  const correct = items.filter((x) => x.status === 'correct').length;
  const wrong = items.filter((x) => x.status === 'wrong').length;
  const total = items.length;
  const marks = r2(correct - wrong * negative);
  return {
    key,
    label,
    total,
    correct,
    wrong,
    skipped: total - correct - wrong,
    marks,
    maxMarks: total,
    marksLost: r2(total - marks),
    accuracy: correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : null,
    timeMs: timed ? items.reduce((s, x) => s + (x.timeMs ?? 0), 0) : null,
  };
}

const weakestFirst = (a: MockGroupStats, b: MockGroupStats) => b.marksLost - a.marksLost || (a.accuracy ?? 101) - (b.accuracy ?? 101) || a.label.localeCompare(b.label);

/**
 * Pure, deterministic analysis of one submitted mock. Everything is an estimate from this single
 * test: no percentiles, ranks or predictions. `timeSpentMs[i]` is the time question i was on screen
 * (summed over visits); without it the time-based labels are left out rather than guessed.
 */
export function analyseMock(input: {
  questions: readonly MockQuestion[];
  answers: readonly (number | null | undefined)[];
  negative: number;
  timeSpentMs?: readonly (number | null | undefined)[] | null;
  timeAllowedMs: number;
  timeUsedMs: number;
}): MockAnalysis {
  const { questions, answers } = input;
  const negative = Math.max(0, input.negative || 0);
  const score = scoreMock(questions, answers, negative);
  const times = input.timeSpentMs;
  const timed = !!times && times.length === questions.length && times.some((t) => typeof t === 'number' && t > 0);
  const timeOf = (i: number): number | null => {
    if (!timed) return null;
    const t = times![i];
    return typeof t === 'number' && Number.isFinite(t) && t > 0 ? t : 0;
  };

  const base = questions.map((q, i) => {
    const p = score.perQuestion[i]!;
    const status: MockQuestionInsight['status'] = p.correct ? 'correct' : p.chosen === null ? 'skipped' : 'wrong';
    return { index: i, questionId: q.id, topicKey: q.topicKey, topicLabel: q.topicLabel, status, timeMs: timeOf(i), tooQuick: false, timeSink: false };
  });

  const answeredTimes = base.filter((x) => x.status !== 'skipped' && (x.timeMs ?? 0) > 0).map((x) => x.timeMs!);
  const R = MOCK_ANALYSIS_RULES;
  const avgMsPerAnswered = timed && answeredTimes.length >= R.minTimedForPace ? answeredTimes.reduce((s, t) => s + t, 0) / answeredTimes.length : null;
  const perQuestion: MockQuestionInsight[] = base.map((x) => ({
    ...x,
    tooQuick: avgMsPerAnswered !== null && x.status === 'wrong' && x.timeMs !== null && x.timeMs > 0 && x.timeMs < avgMsPerAnswered * R.tooQuickShare,
    timeSink: avgMsPerAnswered !== null && x.timeMs !== null && x.timeMs > avgMsPerAnswered * R.timeSinkFactor,
  }));

  const group = (keyOf: (x: MockQuestionInsight) => string, labelOf: (x: MockQuestionInsight) => string) => {
    const map = new Map<string, { label: string; items: MockQuestionInsight[] }>();
    for (const x of perQuestion) {
      const k = keyOf(x);
      const g = map.get(k) ?? { label: labelOf(x), items: [] };
      g.items.push(x);
      map.set(k, g);
    }
    return [...map.entries()].map(([k, g]) => groupStats(k, g.label, g.items, negative, timed)).sort(weakestFirst);
  };
  const byChapter = group((x) => x.topicKey, (x) => x.topicLabel);
  const bySubject = group((x) => subjectOf(x.topicLabel).toLowerCase(), (x) => subjectOf(x.topicLabel));
  const attempted = score.correct + score.wrong;
  const total = questions.length;
  const timeUsedMs = Math.max(0, Math.min(input.timeUsedMs, input.timeAllowedMs > 0 ? input.timeAllowedMs : input.timeUsedMs));

  return {
    score,
    attempted,
    unattempted: total - attempted,
    timeUsedMs,
    timeAllowedMs: Math.max(0, input.timeAllowedMs),
    avgMsPerQuestion: total ? timeUsedMs / total : null,
    avgMsPerAnswered,
    timed,
    bySubject,
    byChapter,
    tooQuick: perQuestion.filter((x) => x.tooQuick).map((x) => x.index),
    timeSink: perQuestion.filter((x) => x.timeSink).map((x) => x.index),
    skipped: perQuestion.filter((x) => x.status === 'skipped').map((x) => x.index),
    conceptGaps: byChapter.filter((g) => g.correct + g.wrong >= R.conceptGapMinAttempted && (g.accuracy ?? 100) < R.conceptGapAccuracy),
    negativeLost: r2(score.wrong * negative),
    weakest: byChapter.filter((g) => g.marksLost > 0).slice(0, 3),
    perQuestion,
  };
}
