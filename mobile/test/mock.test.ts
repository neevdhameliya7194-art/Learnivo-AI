import { live, getState } from '@/stores/db';
import { activeMock, saveMockProgress, startMock, submitMock } from '@/services/mock';
import type { Quiz } from '@/types/models';
import { freshStore, restart } from './helpers';

beforeEach(freshStore);

function makeQuiz(title: string, n: number): Quiz {
  const s = getState();
  const subject = s.create('subjects', { name: 'Operating Systems', color: '#25E8C0' });
  return s.create('quizzes', {
    title,
    subjectId: subject.id,
    topicName: title,
    origin: 'manual',
    questions: Array.from({ length: n }, (_, i) => ({ id: `q${i}`, prompt: `${title} question ${i}?`, options: ['A', 'B', 'C', 'D'], answerIndex: i % 4, explanation: 'Because.' })),
  });
}

describe('timed mock exams', () => {
  it('builds a paper, saves answers as they go, and resumes after a restart', async () => {
    const quiz = makeQuiz('Deadlocks', 12);
    const mock = startMock({ quizzes: [quiz], count: 10, minutes: 15, negative: 0.25, now: new Date('2026-12-06T10:00:00Z') });
    expect(mock.questions).toHaveLength(10);
    expect(mock.endsAt).toBe('2026-12-06T10:15:00.000Z');
    expect(mock.questions[0]!.topicLabel).toBe('Operating Systems · Deadlocks');
    saveMockProgress(mock.id, { index: 0, answer: mock.questions[0]!.answerIndex });
    saveMockProgress(mock.id, { index: 1, flagged: true });
    await restart();
    const again = activeMock()!;
    expect(again.id).toBe(mock.id);
    expect(again.answers[0]).toBe(mock.questions[0]!.answerIndex);
    expect(again.flagged[1]).toBe(true);
  });

  it('scores with negative marking, records evidence, and awards XP exactly once', () => {
    const quiz = makeQuiz('Scheduling', 10);
    const mock = startMock({ quizzes: [quiz], count: 10, minutes: 15, negative: 0.25 });
    mock.questions.forEach((q, i) => saveMockProgress(mock.id, { index: i, answer: i < 6 ? q.answerIndex : i < 8 ? (q.answerIndex + 1) % 4 : null }));
    const first = submitMock(mock.id, { auto: false });
    expect(first.score).toMatchObject({ correct: 6, wrong: 2, skipped: 2, marks: 5.5 });
    expect(first.xp).toBeGreaterThanOrEqual(100);
    expect(first.mock.status).toBe('submitted');
    expect(live(getState().data.evidence)).toHaveLength(8);
    const second = submitMock(mock.id, { auto: true });
    expect(second.xp).toBe(0);
    expect(second.mock.autoSubmitted).toBe(false);
    expect(live(getState().data.xp).filter((x) => x.kind === 'mock_exam')).toHaveLength(1);
    expect(live(getState().data.evidence)).toHaveLength(8);
    // Answers can't change after submission.
    saveMockProgress(mock.id, { index: 9, answer: 0 });
    expect(getState().data.mocks[mock.id]!.answers[9]).toBeNull();
  });

  it('a short or mostly skipped mock earns no mock XP', () => {
    const quiz = makeQuiz('Paging', 10);
    const mock = startMock({ quizzes: [quiz], count: 10, minutes: 15, negative: 0 });
    saveMockProgress(mock.id, { index: 0, answer: 0 });
    const r = submitMock(mock.id, { auto: false });
    expect(live(getState().data.xp).filter((x) => x.kind === 'mock_exam')).toHaveLength(0);
    expect(r.score.skipped).toBe(9);
  });

  it('when time ran out while the app was closed, it ends at the deadline', () => {
    const quiz = makeQuiz('Memory', 10);
    const mock = startMock({ quizzes: [quiz], count: 10, minutes: 10, negative: 0, now: new Date('2026-12-06T10:00:00Z') });
    const r = submitMock(mock.id, { auto: true, now: new Date('2026-12-06T13:00:00Z') });
    expect(r.mock.submittedAt).toBe('2026-12-06T10:10:00.000Z');
    expect(r.mock.autoSubmitted).toBe(true);
    expect(live(getState().data.sessions).at(-1)!.minutes).toBe(10);
  });
});
