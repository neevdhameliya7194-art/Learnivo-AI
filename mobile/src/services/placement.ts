/**
 * Placement prep: offline aptitude sets (stored as ordinary quizzes), interview and viva
 * questions (answered in written-answer practice, by typing or speaking), built-in DSA problems
 * with graduated hints (self-marked; code is never run), and a roadmap that fills the planner.
 */
import {
  APTITUDE_MOCK_PRESETS,
  aptitudeCategoryName,
  aptitudeMockQuestions,
  type AptitudeMockPreset,
  aptitudeSet,
  dsaProblem,
  interviewQuestion,
  type AptitudeCategory,
  type DsaProblem,
  type Roadmap,
  JUDGE_LIMITS,
} from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import type { DsaProgress, MockExam } from '@/types/models';
import { createWritten } from './assignment';
import { awardXp, logSession, recordEvidence, todayKey, topicKeyFor } from './learning';

/** Builds an offline aptitude set and saves it as a quiz, so the normal quiz player scores it. */
export function startAptitude(opts: { categories: AptitudeCategory[]; count: number; seed?: number }): string {
  const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
  const questions = aptitudeSet({ seed, count: opts.count, categories: opts.categories }).map(({ category: _category, ...q }) => q);
  const names = opts.categories.length ? opts.categories.map(aptitudeCategoryName) : ['Mixed'];
  const title = `Aptitude · ${names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ')}`;
  return getState().create('quizzes', { title, subjectId: null, topicName: 'Aptitude', questions, origin: 'offline', sourceDocId: null }).id;
}

/**
 * Starts a timed aptitude paper (Arithmetic, Money, Reasoning sections) in the mock-exam player.
 * Only one mock can run at a time, so an unfinished one is returned instead of starting another.
 */
export function startAptitudeMock(opts: { preset: AptitudeMockPreset; negative: number; cutoff: number; seed?: number; now?: Date }): MockExam {
  const running = live(getState().data.mocks).find((m) => m.status === 'active');
  if (running) return running;
  const preset = APTITUDE_MOCK_PRESETS.find((p) => p.id === opts.preset) ?? APTITUDE_MOCK_PRESETS[0];
  const questions = aptitudeMockQuestions(opts.seed ?? Math.floor(Math.random() * 2 ** 31), preset.perSection);
  const now = opts.now ?? new Date();
  return getState().create('mocks', {
    title: `Aptitude mock · ${preset.label} (${questions.length} questions)`,
    kind: 'aptitude',
    cutoff: opts.cutoff,
    quizIds: [],
    questions,
    minutes: preset.minutes,
    negative: opts.negative,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + preset.minutes * 60_000).toISOString(),
    answers: questions.map(() => null),
    flagged: questions.map(() => false),
    status: 'active',
    submittedAt: null,
    autoSubmitted: false,
    result: null,
  });
}

/**
 * Opens an interview question as written-answer practice with its marking points, reusing the
 * unanswered copy if the student already started it.
 */
export function practiseInterview(questionId: string): string {
  const q = interviewQuestion(questionId);
  if (!q) throw new Error('Question not found');
  const existing = live(getState().data.written).find((w) => w.question === q.question && !w.result);
  if (existing) return existing.id;
  return createWritten({ question: q.question, maxMarks: q.marks, keyPointsText: q.points.join('\n') }).id;
}

export function dsaProgress(problemId: string): DsaProgress | undefined {
  return live(getState().data.dsa).find((d) => d.problemId === problemId);
}

function ensureProgress(problemId: string): DsaProgress {
  if (!dsaProblem(problemId)) throw new Error('Problem not found');
  return dsaProgress(problemId) ?? getState().create('dsa', { problemId, status: 'trying', hintsShown: 0, solvedAt: null });
}

/** Reveals the next hint (one at a time) and returns how many are now shown. */
export function showNextHint(problemId: string): number {
  const p = ensureProgress(problemId);
  const max = dsaProblem(problemId)!.hints.length;
  const hintsShown = Math.min(max, p.hintsShown + 1);
  getState().update('dsa', p.id, { hintsShown });
  return hintsShown;
}

/**
 * The student marks a problem solved. It is self-marked (Learnivo never runs code), so it earns a
 * learning-session XP once per problem, not the "verified coding challenge" reward.
 */
export function markDsaSolved(problemId: string): { xp: number } {
  const p = ensureProgress(problemId);
  if (p.status === 'solved') return { xp: 0 };
  const prob = dsaProblem(problemId)!;
  getState().update('dsa', p.id, { status: 'solved', solvedAt: new Date().toISOString() });
  let xp = awardXp('session', `dsa:${problemId}`);
  xp += recordEvidence(topicKeyFor(null, `DSA: ${prob.pattern}`), true, 'self', { difficulty: prob.difficulty === 'easy' ? 1 : prob.difficulty === 'hard' ? 3 : 2, hinted: p.hintsShown > 0 });
  xp += logSession('placement', 20);
  return { xp };
}

/** Keeps the student's draft solution with their progress on the problem. */
export function saveDsaCode(problemId: string, code: string) {
  const p = ensureProgress(problemId);
  if (p.code !== code) getState().update('dsa', p.id, { code: code.slice(0, JUDGE_LIMITS.codeChars) });
}

/**
 * The student's code passed every test on their own device. This is the one case that earns the
 * "verified coding challenge" reward, once per problem; it also counts as solved.
 */
export function markDsaVerified(problemId: string): { xp: number; first: boolean } {
  const p = ensureProgress(problemId);
  const prob = dsaProblem(problemId)!;
  const first = !p.verifiedAt;
  const now = new Date().toISOString();
  getState().update('dsa', p.id, { status: 'solved', solvedAt: p.solvedAt ?? now, verifiedAt: now });
  if (!first) return { xp: 0, first };
  let xp = awardXp('coding_challenge', `dsa:${problemId}:verified`);
  xp += recordEvidence(topicKeyFor(null, `DSA: ${prob.pattern}`), true, 'practice', { difficulty: prob.difficulty === 'easy' ? 1 : prob.difficulty === 'hard' ? 3 : 2, hinted: p.hintsShown > 0 });
  if (p.status !== 'solved') xp += logSession('placement', 20);
  return { xp, first };
}

export function reopenDsa(problemId: string) {
  const p = dsaProgress(problemId);
  if (p) getState().update('dsa', p.id, { status: 'trying', solvedAt: null });
}

/** What the code mentor is asked when the student wants their solution reviewed. */
export function mentorQuestion(p: DsaProblem): string {
  return `Practice problem "${p.title}": ${p.statement} Target: ${p.target}. Review my solution: is it correct, what is its complexity, and which edge cases (${p.edgeCases.join('; ')}) might break it? Give hints, not a full rewrite.`;
}

/** Adds each roadmap item as a planner task due at the end of its week. Skips items already added. */
export function addRoadmapToPlanner(roadmap: Roadmap): { created: number; skipped: number } {
  const s = getState();
  const existing = new Set(live(s.data.tasks).map((t) => `${t.title}|${t.due}`));
  let created = 0;
  let skipped = 0;
  for (const w of roadmap.weeks) {
    for (const item of w.items) {
      const title = `Placement · ${item.title}`.slice(0, 200);
      const due = w.end < todayKey() ? todayKey() : w.end;
      if (existing.has(`${title}|${due}`)) {
        skipped++;
        continue;
      }
      s.create('tasks', { title, subjectId: null, due, dueTime: null, estMinutes: item.minutes, priority: item.area === 'DSA' || item.area === 'Aptitude' ? 2 : 1, done: false, kind: 'task', reminderId: null });
      existing.add(`${title}|${due}`);
      created++;
    }
  }
  return { created, skipped };
}
