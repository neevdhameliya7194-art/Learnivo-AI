import { analyseMock, isNumeric, scaledMarks } from '@learnivo/shared';
import { getState } from '@/stores/db';
import { startCompMock, startCompPractice } from '@/services/compPractice';
import { completeQuiz } from '@/services/learning';
import { saveMockProgress, submitMock } from '@/services/mock';
import { addMockTime } from '@/services/mockTiming';
import { freshStore, restart } from './helpers';

beforeEach(freshStore);

describe('JEE numerical-value questions in mocks', () => {
  it('a JEE quick mock has 2 numerical questions per subject; typed answers score with +1 / −¼ / 0', async () => {
    const mock = startCompMock({ exam: 'jee', preset: 'quick', seed: 3, now: new Date('2026-12-06T10:00:00Z') });
    const numeric = mock.questions.map((q, i) => ({ q, i })).filter(({ q }) => isNumeric(q));
    expect(numeric).toHaveLength(6);
    const [a, b, c] = numeric;
    saveMockProgress(mock.id, { index: a!.i, answer: a!.q.answerValue! });
    saveMockProgress(mock.id, { index: b!.i, answer: b!.q.answerValue! + 1000 });
    saveMockProgress(mock.id, { index: 0, answer: mock.questions[0]!.answerIndex });
    await restart();
    // The typed value survives a restart as a plain number.
    expect(getState().data.mocks[mock.id]!.answers[a!.i]).toBe(a!.q.answerValue);
    const r = submitMock(mock.id, { auto: false, now: new Date('2026-12-06T10:20:00Z') });
    expect(r.score).toMatchObject({ correct: 2, wrong: 1, marks: 1.75 });
    // Stored in 1-mark units; shown on the real +4 / −1 scale: 2 × 4 − 1 = 7.
    expect(getState().data.mocks[mock.id]!.markScale).toBe(4);
    expect(scaledMarks(r.score.marks, getState().data.mocks[mock.id]!.markScale)).toBe(7);
    expect(r.score.perQuestion[c!.i]!.chosen).toBeNull();
  });

  it('NEET mocks stay multiple-choice only', () => {
    const mock = startCompMock({ exam: 'neet', preset: 'quick', seed: 3 });
    expect(mock.questions.some((q) => isNumeric(q))).toBe(false);
  });
});

describe('time per question', () => {
  it('adds up across visits, persists, and stops after submission', async () => {
    const mock = startCompMock({ exam: 'jee', preset: 'quick', seed: 5, now: new Date('2026-12-06T10:00:00Z') });
    addMockTime(mock.id, 0, 30_000);
    addMockTime(mock.id, 0, 15_000);
    addMockTime(mock.id, 2, 90_000);
    addMockTime(mock.id, 2, -5); // ignored
    addMockTime(mock.id, 99, 1000); // out of range: ignored
    await restart();
    const saved = getState().data.mocks[mock.id]!;
    expect(saved.timeSpentMs).toHaveLength(saved.questions.length);
    expect(saved.timeSpentMs![0]).toBe(45_000);
    expect(saved.timeSpentMs![2]).toBe(90_000);
    // Never more than the whole exam (45 minutes for the quick test).
    addMockTime(mock.id, 1, 10 * 60 * 60_000);
    expect(getState().data.mocks[mock.id]!.timeSpentMs![1]).toBe(45 * 60_000);
    submitMock(mock.id, { auto: false, now: new Date('2026-12-06T10:30:00Z') });
    addMockTime(mock.id, 0, 1000);
    expect(getState().data.mocks[mock.id]!.timeSpentMs![0]).toBe(45_000);
  });

  it('old mocks without times still analyse, with the time labels left out', () => {
    const mock = startCompMock({ exam: 'jee', preset: 'quick', seed: 6 });
    submitMock(mock.id, { auto: false });
    const m = getState().data.mocks[mock.id]!;
    expect(m.timeSpentMs).toBeUndefined();
    const a = analyseMock({ questions: m.questions, answers: m.answers, negative: m.negative, timeSpentMs: m.timeSpentMs, timeAllowedMs: m.minutes * 60_000, timeUsedMs: 60_000 });
    expect(a.timed).toBe(false);
    expect(a.unattempted).toBe(m.questions.length);
  });
});

describe('numerical practice sets', () => {
  it('a JEE numerical set is saved as a quiz whose typed answers score and count as evidence', () => {
    const id = startCompPractice({ exam: 'jee', chapters: ['math-sequences', 'math-pnc'], count: 5, seed: 9, type: 'numeric' });
    const quiz = getState().data.quizzes[id]!;
    expect(quiz.title).toMatch(/numerical/);
    expect(quiz.questions).toHaveLength(5);
    expect(quiz.questions.every((q) => isNumeric(q))).toBe(true);
    const answers = quiz.questions.map((q, i) => (i < 3 ? q.answerValue! : i === 3 ? q.answerValue! + 1 : null));
    const r = completeQuiz(quiz, answers, 120);
    expect(r.score).toMatchObject({ correct: 3, answered: 4, total: 5 });
    expect(r.attempt.answers[0]).toBe(quiz.questions[0]!.answerValue);
  });

  it('NEET ignores the numerical option and chapters without numerical questions explain why', () => {
    const neetId = startCompPractice({ exam: 'neet', chapters: ['bio-genetics'], count: 5, seed: 1, type: 'numeric' });
    expect(getState().data.quizzes[neetId]!.questions.some((q) => isNumeric(q))).toBe(false);
    // Organic chemistry has written MCQs but no numerical template.
    expect(() => startCompPractice({ exam: 'jee', chapters: ['chem-goc'], count: 5, type: 'numeric' })).toThrow(/numerical-value/);
    const mixedId = startCompPractice({ exam: 'jee', chapters: ['chem-goc'], count: 5, seed: 2, type: 'mixed' });
    expect(getState().data.quizzes[mixedId]!.questions.length).toBeGreaterThan(0);
  });
});
