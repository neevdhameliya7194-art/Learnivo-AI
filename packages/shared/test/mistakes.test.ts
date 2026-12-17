import { describe, expect, it } from 'vitest';
import { mistakeBook, mistakeCards, type Mistake, type MistakeQuiz } from '../src/mistakes';

const q = (id: string, answerIndex = 0) => ({ id, prompt: `Question ${id}`, options: ['a', 'b', 'c', 'd'], answerIndex, explanation: `Because ${id}` });
const os: MistakeQuiz = { id: 'os', title: 'OS quiz', questions: [q('q1'), q('q2', 1), q('q3', 2)] };
const dsa: MistakeQuiz = { id: 'dsa', title: 'DSA quiz', questions: [q('d1', 3)] };

describe('mistakeBook', () => {
  it('lists questions whose latest answer was wrong, skipping blanks', () => {
    const book = mistakeBook([os, dsa], [{ quizId: 'os', answers: [1, 1, null], at: '2026-12-01T10:00:00Z' }]);
    expect(book.map((m) => m.question.id)).toEqual(['q1']);
    expect(book[0]).toMatchObject({ quizTitle: 'OS quiz', chosen: 1, wrongTimes: 1 });
  });

  it('a later correct answer removes it; a later wrong answer brings it back', () => {
    const attempts = [
      { quizId: 'os', answers: [1, 0, 2], at: '2026-12-01T10:00:00Z' },
      { quizId: 'os', answers: [0, 0, 2], at: '2026-12-02T10:00:00Z' },
    ];
    expect(mistakeBook([os], attempts).map((m) => m.question.id)).toEqual(['q2']);
    const again = [...attempts, { quizId: 'os', answers: [3, 1, 2], at: '2026-12-03T10:00:00Z' }];
    const book = mistakeBook([os], again);
    expect(book.map((m) => m.question.id)).toEqual(['q1']);
    expect(book[0]!.wrongTimes).toBe(2);
  });

  it('orders by how often a question was missed, then by recency, regardless of attempt order in the input', () => {
    const attempts = [
      { quizId: 'dsa', answers: [0], at: '2026-12-05T10:00:00Z' },
      { quizId: 'os', answers: [1, 0, 0], at: '2026-12-01T10:00:00Z' },
      { quizId: 'os', answers: [1, 0, 0], at: '2026-12-02T10:00:00Z' },
    ];
    expect(mistakeBook([os, dsa], attempts).map((m) => m.question.id)).toEqual(['q1', 'q2', 'q3', 'd1']);
  });

  it('answers in the practice quiz count for the original questions', () => {
    const practice: MistakeQuiz = { id: 'practice', title: 'My mistakes', questions: [q('q1'), q('d1', 3)] };
    const attempts = [
      { quizId: 'os', answers: [2, 1, 2], at: '2026-12-01T10:00:00Z' },
      { quizId: 'dsa', answers: [1], at: '2026-12-01T11:00:00Z' },
      { quizId: 'practice', answers: [0, 2], at: '2026-12-02T10:00:00Z' },
    ];
    const book = mistakeBook([os, dsa, practice], attempts, 'practice');
    expect(book.map((m) => [m.question.id, m.quizTitle])).toEqual([['d1', 'DSA quiz']]);
    expect(book[0]!.wrongTimes).toBe(2);
  });

  it('uses the question ids saved with an attempt when the quiz has changed since', () => {
    const practiceNow: MistakeQuiz = { id: 'practice', title: 'My mistakes', questions: [q('q3', 2)] };
    const attempts = [
      { quizId: 'os', answers: [1, 0, 0], at: '2026-12-01T10:00:00Z' },
      // Answered when the practice quiz held q1 then q2: both right.
      { quizId: 'practice', answers: [0, 1], at: '2026-12-02T10:00:00Z', questionIds: ['q1', 'q2'] },
    ];
    expect(mistakeBook([os, practiceNow], attempts, 'practice').map((m) => m.question.id)).toEqual(['q3']);
  });

  it('ignores attempts of deleted quizzes and an empty history', () => {
    expect(mistakeBook([os], [{ quizId: 'gone', answers: [1], at: '2026-12-01T10:00:00Z' }])).toEqual([]);
    expect(mistakeBook([], [])).toEqual([]);
  });
});

describe('mistakeCards', () => {
  const m = (question: Mistake['question']): Mistake => ({ question, quizId: 'os', quizTitle: 'OS quiz', chosen: 0, lastAt: '2026-12-10T00:00:00Z', wrongTimes: 1 });
  it('puts the question on the front and the right answer with its explanation on the back', () => {
    expect(mistakeCards([m(q('q2', 1))])).toEqual([{ front: 'Question q2', back: '**b**\n\nBecause q2' }]);
  });
  it('keeps the options when they refer to each other', () => {
    const [card] = mistakeCards([m({ id: 'p', prompt: 'Which are deadlock conditions?', options: ['Mutual exclusion', 'Hold and wait', 'Both A and B', 'None of these'], answerIndex: 2, explanation: '' })]);
    expect(card!.front).toBe('Which are deadlock conditions?\n\nA. Mutual exclusion\nB. Hold and wait\nC. Both A and B\nD. None of these');
    expect(card!.back).toBe('**C. Both A and B**');
  });
  it('skips cards already made and repeated questions', () => {
    expect(mistakeCards([m(q('q1')), m(q('q1')), m(q('q3', 2))], ['Question q3'])).toHaveLength(1);
  });
});

describe('numerical-value questions in the mistake book', () => {
  const num = { id: 'n1', prompt: 'Sum of the first 10 natural numbers?', options: [], answerIndex: -1, explanation: 'n(n + 1)/2 = 55.', kind: 'numeric' as const, answerValue: 55 };
  const dec = { id: 'n2', prompt: 'Speed?', options: [], answerIndex: -1, explanation: 'd/t.', kind: 'numeric' as const, answerValue: 2.5, unit: 'm/s' };
  const mixed: MistakeQuiz = { id: 'mix', title: 'Mixed', questions: [q('q1'), num, dec] };

  it('a typed right answer is not a mistake; a typed wrong one is', () => {
    const book = mistakeBook([mixed], [{ quizId: 'mix', answers: [0, 55, 3], at: '2026-12-01T10:00:00Z' }]);
    expect(book.map((m) => m.question.id)).toEqual(['n2']);
    expect(book[0]!.chosen).toBe(3);
    // A value within the tolerance counts as right, and the placeholder answer index is never "right".
    expect(mistakeBook([mixed], [{ quizId: 'mix', answers: [0, -1, 2.51], at: '2026-12-02T10:00:00Z' }]).map((m) => m.question.id)).toEqual(['n1']);
  });

  it('cards show the value with its unit, never an option letter', () => {
    const book = mistakeBook([mixed], [{ quizId: 'mix', answers: [0, 54, 3], at: '2026-12-01T10:00:00Z' }]);
    const cards = mistakeCards(book);
    expect(cards).toHaveLength(2);
    expect(cards.find((c) => c.front === 'Speed?')!.back).toBe('**2.5 m/s**\n\nd/t.');
    expect(cards.find((c) => c.front.startsWith('Sum'))!.back).toMatch(/^\*\*55\*\*/);
  });
});

