import type { OfficialRef } from './officialPapers';
export interface QuizQuestion {
  id: string;
  prompt: string;
  /** The choices of a multiple-choice question. Empty for a numerical-value question. */
  options: string[];
  /** Index of the right option. Ignored (and conventionally −1) for a numerical-value question. */
  answerIndex: number;
  explanation: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  /**
   * 'numeric': a numerical-value question (JEE Main "Section B" style) where the student types a
   * number. Missing means a multiple-choice question, so every quiz saved before this field existed
   * loads and scores exactly as before.
   */
  kind?: 'mcq' | 'numeric';
  /**
   * Knowledge DNA topic of this one question (e.g. "mathematics/quadratic equations"). Set by
   * chapter-wise practice sets that mix chapters, so each answer counts for its own chapter.
   * Missing means the quiz's own topic is used, as before.
   */
  topicKey?: string;
  /** The right value of a numerical-value question. */
  answerValue?: number;
  /**
   * Accepted absolute error of a numerical-value question. Missing means the default rule in
   * `numericTolerance`: exact for whole numbers; for decimals within 1% or 0.005, whichever is wider.
   */
  tolerance?: number;
  /** Unit the answer is given in, e.g. "m/s"; shown next to the answer box. */
  unit?: string;
  /**
   * Other accepted answers: option indexes (multiple-choice) or values (numerical). Set when an
   * official answer key accepts more than one answer.
   */
  alsoAccept?: number[];
  /** The exam body dropped this question: every candidate gets full marks, answered or not. */
  dropped?: boolean;
  /** Numerical question where the official key accepts any whole number from 0 up. */
  acceptAny?: 'non-negative-integer';
  /** Question from an official NTA paper, shown as pictures cut from NTA's PDF (ADR-276). */
  official?: OfficialRef;
}

/** True for a numerical-value question (the student types a number instead of picking an option). */
export function isNumeric(q: Pick<QuizQuestion, 'kind'>): boolean {
  return q.kind === 'numeric';
}

/** Share of the value accepted either side of a decimal answer when no tolerance is stored. */
export const NUMERIC_RELATIVE_TOLERANCE = 0.01;
/** Smallest band either side of a decimal answer: enough for an answer rounded to two decimal places. */
export const NUMERIC_MIN_DECIMAL_TOLERANCE = 0.005;

/**
 * Accepted absolute error for a numerical-value question.
 * - A stored `tolerance` (finite, not negative) always wins.
 * - A whole-number answer must be typed exactly (as in JEE Main, whose numerical answers are integers
 *   or are to be rounded to the nearest integer).
 * - A decimal answer accepts anything within 1% of the value or within 0.005, whichever is wider, so
 *   an answer rounded to two decimal places (as JEE asks) or to three significant figures still
 *   counts: 0.38 or 0.37 for 0.375, 2.67 for 2.6667, 452 for 451.62.
 */
export function numericTolerance(q: Pick<QuizQuestion, 'answerValue' | 'tolerance'>): number {
  if (typeof q.tolerance === 'number' && Number.isFinite(q.tolerance) && q.tolerance >= 0) return q.tolerance;
  const v = q.answerValue ?? 0;
  return Number.isInteger(v) ? 0 : Math.max(Math.abs(v) * NUMERIC_RELATIVE_TOLERANCE, NUMERIC_MIN_DECIMAL_TOLERANCE);
}

/** Tiny slack for binary floating point, so 0.1 + 0.2 style noise never marks a right answer wrong. */
const EPS = 1e-9;

/** Whether a typed value counts as right for a numerical-value question. */
export function numericMatches(q: Pick<QuizQuestion, 'answerValue' | 'tolerance'>, value: number): boolean {
  if (typeof q.answerValue !== 'number' || !Number.isFinite(q.answerValue) || !Number.isFinite(value)) return false;
  return Math.abs(value - q.answerValue) <= numericTolerance(q) + EPS * Math.max(1, Math.abs(q.answerValue));
}

/** Plain decimal with optional exponent: "12", "-3.5", ".5", "5.", "1.2e3". */
const DECIMAL = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
/** Thousands grouping: international (1,234,567) or Indian (12,34,567). */
const GROUPED = /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/;
const MAX_INPUT = 40;

/**
 * Reads a typed number. Rules:
 * - Spaces anywhere are ignored ("1 000", " 12 ").
 * - A leading "+" or "-" is allowed; the typographic minus "−" and the en dash "–" count as "-".
 * - Commas are read only as thousands separators in international (1,234,567) or Indian
 *   (12,34,567) grouping. Anything else with a comma ("2,5") is refused rather than guessed,
 *   because some countries use the comma as the decimal point.
 * - "e" notation (1.2e3) and a simple fraction of two numbers (3/4, -7/2) are accepted.
 * - A unit typed after the number is removed when it is the question's own unit ("12 m/s").
 * Anything else (letters, two decimal points, empty input, a zero denominator) returns null.
 */
export function parseNumericInput(input: string, unit?: string): number | null {
  if (typeof input !== 'string' || input.length > MAX_INPUT * 2) return null;
  let s = input.trim();
  const u = unit?.trim();
  if (u && s.length > u.length && s.toLowerCase().endsWith(u.toLowerCase())) s = s.slice(0, s.length - u.length);
  s = s.replace(/[−–]/g, '-').replace(/\s+/g, '');
  if (!s || s.length > MAX_INPUT) return null;
  const one = (t: string): number | null => {
    const n = DECIMAL.test(t) ? Number(t) : GROUPED.test(t) ? Number(t.replace(/,/g, '')) : Number.NaN;
    return Number.isFinite(n) ? n : null;
  };
  const parts = s.split('/');
  if (parts.length > 2) return null;
  let v: number | null;
  if (parts.length === 2) {
    const a = one(parts[0]!);
    const b = /^[+-]/.test(parts[1]!) ? null : one(parts[1]!);
    v = a === null || b === null || b === 0 ? null : a / b;
  } else v = one(s);
  if (v === null || !Number.isFinite(v)) return null;
  return Object.is(v, -0) ? 0 : v;
}

export type NumericCheck = { valid: false; error: string } | { valid: true; value: number; correct: boolean };

/** Parses the student's typed answer and checks it against a numerical-value question. */
export function checkNumeric(q: Pick<QuizQuestion, 'answerValue' | 'tolerance' | 'unit'>, input: string): NumericCheck {
  if (!input.trim()) return { valid: false, error: 'Type a number first.' };
  const value = parseNumericInput(input, q.unit);
  if (value === null) return { valid: false, error: 'That is not a number. Use digits, one decimal point and an optional minus sign, like −2.5.' };
  return { valid: true, value, correct: numericMatches(q, value) };
}

/** A number for display: no floating-point noise, a proper minus sign, never "−0". */
export function formatNumericValue(v: number): string {
  if (!Number.isFinite(v)) return '';
  const r = Number.parseFloat(v.toPrecision(12));
  return (Object.is(r, -0) ? '0' : String(r)).replace('-', '−');
}

/**
 * Whether a stored answer is right. For a multiple-choice question `chosen` is the option index; for
 * a numerical-value question it is the value the student typed (stored as a number).
 */
export function isAnswerCorrect(q: QuizQuestion, chosen: number | null | undefined): boolean {
  if (q.dropped) return true;
  if (chosen === null || chosen === undefined) return false;
  if (isNumeric(q)) {
    if (q.acceptAny === 'non-negative-integer') return Number.isInteger(chosen) && chosen >= 0;
    return numericMatches(q, chosen) || (q.alsoAccept ?? []).some((v) => numericMatches({ answerValue: v, tolerance: q.tolerance }, chosen));
  }
  return chosen === q.answerIndex || (q.alsoAccept ?? []).includes(chosen);
}

/** Whether a stored answer counts as attempted: an option index in range, or any finite typed value. */
export function isAnswered(q: QuizQuestion, chosen: number | null | undefined): chosen is number {
  if (chosen === null || chosen === undefined || !Number.isFinite(chosen)) return false;
  return isNumeric(q) ? true : chosen >= 0 && chosen < q.options.length;
}

/** The right answer as text: the option, or the value with its unit. */
export function correctAnswerText(q: QuizQuestion): string {
  if (q.dropped) return 'Dropped by NTA (full marks to everyone)';
  if (q.acceptAny === 'non-negative-integer') return 'Any whole number from 0 up';
  if (q.alsoAccept?.length) {
    const all = [isNumeric(q) ? q.answerValue ?? 0 : q.answerIndex, ...q.alsoAccept];
    return all.map((v) => (isNumeric(q) ? formatNumericValue(v) : q.options[v] ?? '')).join(' or ');
  }
  if (isNumeric(q)) return typeof q.answerValue === 'number' ? `${formatNumericValue(q.answerValue)}${q.unit ? ` ${q.unit}` : ''}` : '';
  return q.options[q.answerIndex] ?? '';
}

/** A stored answer as text: the chosen option, the typed value with its unit, or '' when skipped. */
export function answerText(q: QuizQuestion, chosen: number | null | undefined): string {
  if (chosen === null || chosen === undefined) return '';
  if (isNumeric(q)) return Number.isFinite(chosen) ? `${formatNumericValue(chosen)}${q.unit ? ` ${q.unit}` : ''}` : '';
  return q.options[chosen] ?? '';
}

export interface QuizScore {
  correct: number;
  answered: number;
  total: number;
  percent: number;
  /** `chosen` is the option index, or the typed value for a numerical-value question. */
  perQuestion: { questionId: string; chosen: number | null; correct: boolean }[];
}

/** Local, deterministic scoring. Unanswered questions count as incorrect. */
export function scoreQuiz(questions: readonly QuizQuestion[], answers: readonly (number | null | undefined)[]): QuizScore {
  const perQuestion = questions.map((q, i) => {
    const chosen = answers[i];
    const c = chosen === null || chosen === undefined ? null : chosen;
    return { questionId: q.id, chosen: c, correct: isAnswerCorrect(q, c) };
  });
  const correct = perQuestion.filter((p) => p.correct).length;
  const answered = perQuestion.filter((p) => p.chosen !== null).length;
  const total = questions.length;
  return { correct, answered, total, percent: total ? Math.round((correct / total) * 100) : 0, perQuestion };
}

/**
 * Validates a quiz question for local use. Multiple-choice: same rules as the AI validator (at least
 * two distinct non-empty options and an answer index in range). Numerical-value: a prompt, a finite
 * answer value and, if given, a finite tolerance that is not negative; options are not used.
 */
export function isValidQuestion(q: Pick<QuizQuestion, 'prompt' | 'options' | 'answerIndex'> & Partial<Pick<QuizQuestion, 'kind' | 'answerValue' | 'tolerance'>>): boolean {
  if (q.kind === 'numeric') {
    if (!q.prompt.trim() || typeof q.answerValue !== 'number' || !Number.isFinite(q.answerValue)) return false;
    return q.tolerance === undefined || (Number.isFinite(q.tolerance) && q.tolerance >= 0);
  }
  if (!q.prompt.trim() || q.options.length < 2) return false;
  if (q.answerIndex < 0 || q.answerIndex >= q.options.length) return false;
  if (q.options.some((o) => !o.trim())) return false;
  return new Set(q.options.map((o) => o.trim().toLowerCase())).size === q.options.length;
}
