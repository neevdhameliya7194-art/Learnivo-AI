/**
 * Timed mock exams: build a paper from the student's quizzes, save answers as they go,
 * and submit once (by the student or when time runs out). Scoring is local; see
 * packages/shared/src/mock.ts for the rules.
 */
import { mockEarnsXp, pickMockQuestions, scoreMock, type MockQuestion } from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import type { MockExam, Quiz } from '@/types/models';
import { uuid } from '@/utils/ids';
import { awardXp, checkMissionReward, logSession, recordEvidence, subjectName, topicKeyFor } from './learning';

/** Every question from the chosen quizzes, tagged with its topic. */
export function questionPool(quizzes: readonly Quiz[]): MockQuestion[] {
  return quizzes.flatMap((quiz) => {
    const topicKey = topicKeyFor(quiz.subjectId, quiz.topicName ?? quiz.title);
    const subject = subjectName(quiz.subjectId);
    const topic = quiz.topicName || quiz.title;
    const topicLabel = subject && subject.toLowerCase() !== topic.toLowerCase() ? `${subject} · ${topic}` : topic;
    return quiz.questions.map((q) => ({ ...q, id: `${quiz.id}:${q.id}`, sourceQuizId: quiz.id, topicKey, topicLabel }));
  });
}

export function activeMock(): MockExam | undefined {
  return live(getState().data.mocks).find((m) => m.status === 'active');
}

export function startMock(opts: { quizzes: readonly Quiz[]; count: number; minutes: number; negative: number; now?: Date }): MockExam {
  const now = opts.now ?? new Date();
  const questions = pickMockQuestions(questionPool(opts.quizzes), opts.count, uuid());
  const subjects = [...new Set(opts.quizzes.map((q) => subjectName(q.subjectId)).filter((x): x is string => !!x))];
  const title = subjects.length === 1 ? `${subjects[0]} mock exam` : subjects.length ? `Mixed mock exam (${subjects.length} subjects)` : 'Mock exam';
  return getState().create('mocks', {
    title,
    quizIds: opts.quizzes.map((q) => q.id),
    questions,
    minutes: opts.minutes,
    negative: opts.negative,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + opts.minutes * 60_000).toISOString(),
    answers: questions.map(() => null),
    flagged: questions.map(() => false),
    status: 'active',
    submittedAt: null,
    autoSubmitted: false,
    result: null,
  });
}

/** Saves one answer or flag at once, so a crash or reload loses nothing. Ignored after submission. */
export function saveMockProgress(id: string, patch: { index: number; answer?: number | null; flagged?: boolean }) {
  const mock = getState().data.mocks[id];
  if (!mock || mock.status !== 'active') return;
  const update: Partial<MockExam> = {};
  if (patch.answer !== undefined) update.answers = mock.answers.map((a, i) => (i === patch.index ? patch.answer! : a));
  if (patch.flagged !== undefined) update.flagged = mock.flagged.map((f, i) => (i === patch.index ? patch.flagged! : f));
  getState().update('mocks', id, update);
}

/**
 * Submits once. Submitting again (double tap, timer and button together, another device)
 * returns the saved result and awards nothing twice.
 */
export function submitMock(id: string, opts: { auto: boolean; now?: Date }) {
  const s = getState();
  const mock = s.data.mocks[id];
  if (!mock) throw new Error('Mock exam not found');
  const score = scoreMock(mock.questions, mock.answers, mock.negative);
  if (mock.status === 'submitted') return { mock, score, xp: 0 };

  const now = opts.now ?? new Date();
  // When time ran out while the app was closed, the exam ended at endsAt, not when it was reopened.
  const submittedAt = new Date(Math.min(now.getTime(), Date.parse(mock.endsAt))).toISOString();
  s.update('mocks', id, {
    status: 'submitted',
    submittedAt,
    autoSubmitted: opts.auto,
    result: { correct: score.correct, wrong: score.wrong, skipped: score.skipped, marks: score.marks, percent: score.percent },
  });
  let xp = mockEarnsXp(score) ? awardXp('mock_exam', `mock:${id}`) : 0;
  // Timed, hint-free answers are good evidence; skipped questions say nothing.
  mock.questions.forEach((q, i) => {
    const p = score.perQuestion[i]!;
    if (p.chosen === null) return;
    xp += recordEvidence(q.topicKey, p.correct, 'quiz', { difficulty: q.difficulty === 'easy' ? 1 : q.difficulty === 'hard' ? 3 : 2 });
  });
  xp += logSession('mock', (Date.parse(submittedAt) - Date.parse(mock.startedAt)) / 60_000);
  xp += checkMissionReward();
  return { mock: getState().data.mocks[id]!, score, xp };
}

export function deleteMock(id: string) {
  getState().remove('mocks', id);
}

