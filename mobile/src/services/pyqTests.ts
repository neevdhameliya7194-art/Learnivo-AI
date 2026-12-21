/** Starts timed tests from the PYQ bank (ADR-279), marked the way the chosen exam marks them. */
import { pyqExam, pyqMockQuestion, type PyqExamId, type PyqItem } from '@learnivo/shared';
import type { MockExam } from '@/types/models';
import { getState, live } from '@/stores/db';

export function startPyqTest(exam: PyqExamId, title: string, items: readonly PyqItem[], minutes: number, now: Date = new Date()): MockExam {
  const running = live(getState().data.mocks).find((m) => m.status === 'active');
  if (running) return running;
  if (!items.length) throw new Error('No questions match these choices.');
  const { marks } = pyqExam(exam);
  const questions = items.map(pyqMockQuestion);
  return getState().create('mocks', {
    title,
    kind: 'quiz',
    cutoff: 50,
    quizIds: [],
    questions,
    minutes,
    // One mark per question in the engine, scaled for display: JEE Main +4/−1 is −0.25 here.
    negative: Math.abs(marks.wrong) / marks.right,
    markScale: marks.right,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + minutes * 60_000).toISOString(),
    answers: questions.map(() => null),
    flagged: questions.map(() => false),
    status: 'active',
    submittedAt: null,
    autoSubmitted: false,
    result: null,
  });
}
