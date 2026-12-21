import { describe, expect, it } from 'vitest';
import {
  answerText,
  checkNumeric,
  correctAnswerText,
  formatNumericValue,
  isAnswerCorrect,
  isAnswered,
  isValidQuestion,
  numericTolerance,
  parseNumericInput,
  scoreQuiz,
  type QuizQuestion,
} from '../src/quiz';

const mcq: QuizQuestion = { id: 'm', prompt: 'Pick B', options: ['A', 'B', 'C', 'D'], answerIndex: 1, explanation: 'B' };
const num = (answerValue: number, extra: Partial<QuizQuestion> = {}): QuizQuestion => ({
  id: 'n',
  prompt: 'How far?',
  options: [],
  answerIndex: -1,
  explanation: 'Worked.',
  kind: 'numeric',
  answerValue,
  ...extra,
});

describe('typed number parsing', () => {
  it('reads plain integers and decimals, signs and spaces', () => {
    expect(parseNumericInput('12')).toBe(12);
    expect(parseNumericInput('  12  ')).toBe(12);
    expect(parseNumericInput('+7')).toBe(7);
    expect(parseNumericInput('-3.5')).toBe(-3.5);
    expect(parseNumericInput('−3.5')).toBe(-3.5); // typographic minus
    expect(parseNumericInput('– 2')).toBe(-2); // en dash and a space
    expect(parseNumericInput('.5')).toBe(0.5);
    expect(parseNumericInput('5.')).toBe(5);
    expect(parseNumericInput('1 000')).toBe(1000);
    expect(parseNumericInput('1.2e3')).toBe(1200);
    expect(parseNumericInput('-0')).toBe(0);
    expect(Object.is(parseNumericInput('-0'), -0)).toBe(false);
  });

  it('reads commas only as thousands separators (international or Indian grouping)', () => {
    expect(parseNumericInput('1,234')).toBe(1234);
    expect(parseNumericInput('1,234,567.5')).toBe(1234567.5);
    expect(parseNumericInput('12,34,567')).toBe(1234567);
    expect(parseNumericInput('1,00,000')).toBe(100000);
    // A decimal comma is refused rather than guessed.
    expect(parseNumericInput('2,5')).toBeNull();
    expect(parseNumericInput('1,2345')).toBeNull();
    expect(parseNumericInput(',5')).toBeNull();
  });

  it('accepts a simple fraction and the question unit', () => {
    expect(parseNumericInput('3/4')).toBe(0.75);
    expect(parseNumericInput('-7/2')).toBe(-3.5);
    expect(parseNumericInput('12 m/s', 'm/s')).toBe(12);
    expect(parseNumericInput('25%', '%')).toBe(25);
    expect(parseNumericInput('12 m/s')).toBeNull(); // no unit on the question: letters are garbage
    expect(parseNumericInput('1/0')).toBeNull();
    expect(parseNumericInput('1/-2')).toBeNull();
    expect(parseNumericInput('1/2/3')).toBeNull();
  });

  it('rejects garbage', () => {
    for (const bad of ['', '   ', 'abc', '12abc', '1.2.3', '--4', '+-4', '1e', 'e5', 'Infinity', 'NaN', '0x1A', '1e400', '½', '12 kg', '-', '.', '9'.repeat(50)]) {
      expect(parseNumericInput(bad), bad).toBeNull();
    }
  });
});

describe('numerical-value checking', () => {
  it('needs whole-number answers exactly and gives decimals 1% either side', () => {
    expect(numericTolerance(num(25))).toBe(0);
    expect(numericTolerance(num(2.5))).toBeCloseTo(0.025, 12);
    expect(numericTolerance(num(2.5, { tolerance: 0.1 }))).toBe(0.1);
    expect(numericTolerance(num(7, { tolerance: -1 }))).toBe(0); // invalid stored tolerance falls back
    const q = num(25);
    expect(checkNumeric(q, '25')).toEqual({ valid: true, value: 25, correct: true });
    expect(checkNumeric(q, '25.0')).toEqual({ valid: true, value: 25, correct: true });
    expect(checkNumeric(q, '25.01')).toEqual({ valid: true, value: 25.01, correct: false });
    const d = num(2.67);
    expect(checkNumeric(d, '2.666').valid && checkNumeric(d, '2.666')).toMatchObject({ correct: true });
    expect(checkNumeric(d, '2.7')).toMatchObject({ valid: true, correct: false });
    expect(checkNumeric(num(0.1), '0.1')).toMatchObject({ correct: true });
    expect(checkNumeric(num(0.3), String(0.1 + 0.2))).toMatchObject({ correct: true });
    expect(checkNumeric(num(-2), '−2')).toMatchObject({ correct: true });
    expect(checkNumeric(num(0.75), '3/4')).toMatchObject({ correct: true });
    // Rounded to two decimal places, as JEE asks.
    expect(numericTolerance(num(0.375))).toBe(0.005);
    expect(checkNumeric(num(0.375), '0.38')).toMatchObject({ correct: true });
    expect(checkNumeric(num(0.375), '0.37')).toMatchObject({ correct: true });
    expect(checkNumeric(num(0.375), '0.36')).toMatchObject({ correct: false });
    expect(checkNumeric(num(451.62), '452')).toMatchObject({ correct: true });
    expect(checkNumeric(num(451.62), '460')).toMatchObject({ correct: false });
  });

  it('explains empty and invalid input instead of marking it wrong', () => {
    expect(checkNumeric(num(1), '  ')).toEqual({ valid: false, error: expect.stringMatching(/Type a number/) });
    expect(checkNumeric(num(1), 'twelve')).toEqual({ valid: false, error: expect.stringMatching(/not a number/) });
  });

  it('formats values without float noise or a negative zero', () => {
    expect(formatNumericValue(0.1 + 0.2)).toBe('0.3');
    expect(formatNumericValue(-2.5)).toBe('−2.5');
    expect(formatNumericValue(-0)).toBe('0');
    expect(formatNumericValue(Number.NaN)).toBe('');
  });
});

describe('scoring mixes multiple-choice and numerical questions', () => {
  it('keeps multiple-choice scoring exactly as before', () => {
    expect(scoreQuiz([mcq], [1]).correct).toBe(1);
    expect(scoreQuiz([mcq], [0]).correct).toBe(0);
    expect(scoreQuiz([mcq], [null]).answered).toBe(0);
    expect(isAnswered(mcq, 4)).toBe(false);
    expect(isAnswered(mcq, -1)).toBe(false);
    expect(isAnswerCorrect({ ...mcq, kind: 'mcq' }, 1)).toBe(true);
  });

  it('stores the typed value for a numerical question', () => {
    const q = num(12, { unit: 'm/s' });
    const s = scoreQuiz([mcq, q, q], [1, 12, -12]);
    expect(s.correct).toBe(2);
    expect(s.answered).toBe(3);
    expect(s.perQuestion[2]).toEqual({ questionId: 'n', chosen: -12, correct: false });
    // A typed value that happens to equal the placeholder answer index is not "right".
    expect(isAnswerCorrect(num(5), -1)).toBe(false);
    expect(isAnswered(q, -12)).toBe(true);
    expect(isAnswered(q, Number.NaN)).toBe(false);
    expect(correctAnswerText(q)).toBe('12 m/s');
    expect(answerText(q, -3.5)).toBe('−3.5 m/s');
    expect(answerText(q, null)).toBe('');
    expect(correctAnswerText(mcq)).toBe('B');
    expect(answerText(mcq, 2)).toBe('C');
  });

  it('validates numerical questions without options and still rejects malformed MCQs', () => {
    expect(isValidQuestion(num(3))).toBe(true);
    expect(isValidQuestion(num(Number.NaN))).toBe(false);
    expect(isValidQuestion(num(3, { tolerance: -0.5 }))).toBe(false);
    expect(isValidQuestion(num(3, { prompt: '  ' }))).toBe(false);
    expect(isValidQuestion({ prompt: 'x', options: [], answerIndex: -1, kind: 'numeric' })).toBe(false);
    expect(isValidQuestion(mcq)).toBe(true);
    expect(isValidQuestion({ ...mcq, options: [] })).toBe(false);
    expect(isValidQuestion({ ...mcq, options: ['A', 'a', 'C', 'D'] })).toBe(false);
    expect(isValidQuestion({ ...mcq, answerIndex: 4 })).toBe(false);
  });
});
