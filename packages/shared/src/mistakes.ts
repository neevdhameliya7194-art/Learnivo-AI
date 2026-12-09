/**
 * Mistake book (ADR-151): every quiz question whose most recent answer was wrong, across all quizzes.
 * Questions are followed by their id, so answering one correctly in the "My mistakes" practice quiz
 * (which reuses the original question ids) takes it out of the book.
 */
import type { QuizQuestion } from './quiz';

export interface MistakeQuiz {
  id: string;
  title: string;
  questions: QuizQuestion[];
}

export interface MistakeAttempt {
  quizId: string;
  answers: (number | null)[];
  at: string;
  /** Ids of the questions as they were when answered (newer attempts); older attempts use the quiz's current order. */
  questionIds?: string[];
}

export interface Mistake {
  question: QuizQuestion;
  /** The quiz the question first came from (not the practice quiz). */
  quizId: string;
  quizTitle: string;
  /** The wrong option chosen most recently. */
  chosen: number;
  lastAt: string;
  /** How many times this question has been answered wrongly. */
  wrongTimes: number;
}

export function mistakeBook(quizzes: MistakeQuiz[], attempts: MistakeAttempt[], practiceQuizId?: string | null): Mistake[] {
  const byId = new Map(quizzes.map((q) => [q.id, q]));
  // Home of each question: the first non-practice quiz that contains it.
  const home = new Map<string, { quiz: MistakeQuiz; question: QuizQuestion }>();
  for (const quiz of quizzes) {
    if (quiz.id === practiceQuizId) continue;
    for (const question of quiz.questions) if (!home.has(question.id)) home.set(question.id, { quiz, question });
  }
  const latest = new Map<string, { at: string; chosen: number; correct: boolean }>();
  const wrong = new Map<string, number>();
  for (const a of [...attempts].sort((x, y) => x.at.localeCompare(y.at))) {
    const quiz = byId.get(a.quizId);
    if (!quiz) continue;
    a.answers.forEach((chosen, i) => {
      const id = a.questionIds?.[i] ?? quiz.questions[i]?.id;
      const h = id ? home.get(id) : undefined;
      if (chosen === null || chosen === undefined || !h) return; // skipped questions say nothing
      const correct = chosen === h.question.answerIndex;
      if (!correct) wrong.set(h.question.id, (wrong.get(h.question.id) ?? 0) + 1);
      latest.set(h.question.id, { at: a.at, chosen, correct });
    });
  }
  const out: Mistake[] = [];
  for (const [id, last] of latest) {
    if (last.correct) continue;
    const h = home.get(id)!;
    out.push({ question: h.question, quizId: h.quiz.id, quizTitle: h.quiz.title, chosen: last.chosen, lastAt: last.at, wrongTimes: wrong.get(id) ?? 1 });
  }
  return out.sort((a, b) => b.wrongTimes - a.wrongTimes || b.lastAt.localeCompare(a.lastAt));
}
