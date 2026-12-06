export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
  difficulty?: 'easy' | 'medium' | 'hard';
}

export interface QuizScore {
  correct: number;
  answered: number;
  total: number;
  percent: number;
  perQuestion: { questionId: string; chosen: number | null; correct: boolean }[];
}

/** Local, deterministic scoring. Unanswered questions count as incorrect. */
export function scoreQuiz(questions: readonly QuizQuestion[], answers: readonly (number | null | undefined)[]): QuizScore {
  const perQuestion = questions.map((q, i) => {
    const chosen = answers[i];
    const c = chosen === null || chosen === undefined ? null : chosen;
    return { questionId: q.id, chosen: c, correct: c === q.answerIndex };
  });
  const correct = perQuestion.filter((p) => p.correct).length;
  const answered = perQuestion.filter((p) => p.chosen !== null).length;
  const total = questions.length;
  return { correct, answered, total, percent: total ? Math.round((correct / total) * 100) : 0, perQuestion };
}

/** Validates a quiz question for local use (same rules as the AI validator). */
export function isValidQuestion(q: Pick<QuizQuestion, 'prompt' | 'options' | 'answerIndex'>): boolean {
  if (!q.prompt.trim() || q.options.length < 2) return false;
  if (q.answerIndex < 0 || q.answerIndex >= q.options.length) return false;
  if (q.options.some((o) => !o.trim())) return false;
  return new Set(q.options.map((o) => o.trim().toLowerCase())).size === q.options.length;
}
