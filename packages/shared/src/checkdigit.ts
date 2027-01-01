/**
 * Check digits: one extra digit chosen so that a weighted sum of all the digits is a multiple of
 * a modulus, which catches typing mistakes.
 *   Luhn (mod 10): from the right, every second digit is doubled (and 9 taken off if it passes 9).
 *   ISBN-10 (mod 11): weights 10, 9, …, 1; the check character may be X, meaning ten.
 *   ISBN-13 (mod 10): weights 1, 3, 1, 3, …
 * The lab also counts which swaps of two neighbouring digits the scheme would miss.
 * Deterministic, no AI. Passing a check says nothing about whether a card or a book exists.
 */

export const CHECKDIGIT_LIMITS = { luhnMin: 2, luhnMax: 19 } as const;

export type CheckScheme = 'luhn' | 'isbn10' | 'isbn13';

export const CHECK_SCHEME_NAMES: Record<CheckScheme, string> = { luhn: 'Luhn', isbn10: 'ISBN-10', isbn13: 'ISBN-13' };

export interface CheckInput {
  scheme: CheckScheme;
  /** All digits, check digit last. 10 stands for the X of an ISBN-10. */
  digits: number[];
}

export interface CheckCell {
  /** Position from the left, starting at 1. */
  pos: number;
  digit: number;
  shown: string;
  weight: number;
  /** What this digit adds to the sum. */
  term: number;
  isCheck: boolean;
}

export interface CheckSwap {
  /** Position (from 1) of the left digit of the pair. */
  at: number;
  a: number;
  b: number;
}

export interface CheckResult {
  input: CheckInput;
  number: string;
  cells: CheckCell[];
  sum: number;
  modulus: number;
  remainder: number;
  valid: boolean;
  /** The check digit that the other digits call for (10 = X). */
  expected: number;
  expectedShown: string;
  /** Neighbouring pairs of different digits. */
  swaps: number;
  /** Those swaps that leave the remainder unchanged, so the check cannot see them. */
  missed: CheckSwap[];
  steps: string[];
  answer: string;
}

const showDigit = (d: number) => (d === 10 ? 'X' : String(d));

export function checkWeights(scheme: CheckScheme, n: number): number[] {
  if (scheme === 'isbn10') return Array.from({ length: n }, (_, i) => n - i);
  if (scheme === 'isbn13') return Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 1 : 3));
  // Luhn: the check digit (rightmost) has weight 1, its neighbour 2, and so on.
  return Array.from({ length: n }, (_, i) => ((n - 1 - i) % 2 === 0 ? 1 : 2));
}

export function checkTerm(scheme: CheckScheme, digit: number, weight: number): number {
  const p = digit * weight;
  return scheme === 'luhn' && p > 9 ? p - 9 : p;
}

export function checkSum(scheme: CheckScheme, digits: number[]): number {
  const w = checkWeights(scheme, digits.length);
  return digits.reduce((s, d, i) => s + checkTerm(scheme, d, w[i]!), 0);
}

export function parseCheckdigit(schemeText: string, numberText: string): { values?: CheckInput; error?: string } {
  const scheme = schemeText.trim().toLowerCase().replace(/[\s-]/g, '') as CheckScheme;
  if (scheme !== 'luhn' && scheme !== 'isbn10' && scheme !== 'isbn13') return { error: 'Choose Luhn, ISBN-10 or ISBN-13.' };
  const text = numberText.replace(/[\s-]/g, '').toUpperCase();
  if (!text) return { error: 'Type the number, check digit included. Spaces and hyphens are fine.' };
  if (scheme === 'luhn') {
    if (!/^\d+$/.test(text)) return { error: 'A Luhn number has only the digits 0 to 9 (spaces and hyphens are ignored).' };
    if (text.length < CHECKDIGIT_LIMITS.luhnMin || text.length > CHECKDIGIT_LIMITS.luhnMax) return { error: `Use ${CHECKDIGIT_LIMITS.luhnMin} to ${CHECKDIGIT_LIMITS.luhnMax} digits, check digit included.` };
    return { values: { scheme, digits: [...text].map(Number) } };
  }
  if (scheme === 'isbn10') {
    if (text.length !== 10) return { error: `An ISBN-10 has exactly 10 characters: nine digits and a check character. You typed ${text.length}.` };
    if (!/^\d{9}[\dX]$/.test(text)) return { error: 'An ISBN-10 is nine digits and then a check character, which is 0 to 9 or X for ten.' };
    return { values: { scheme, digits: [...text].map((ch) => (ch === 'X' ? 10 : Number(ch))) } };
  }
  if (!/^\d+$/.test(text)) return { error: 'An ISBN-13 has only the digits 0 to 9 (spaces and hyphens are ignored).' };
  if (text.length !== 13) return { error: `An ISBN-13 has exactly 13 digits. You typed ${text.length}.` };
  return { values: { scheme, digits: [...text].map(Number) } };
}

export function solveCheckdigit(input: CheckInput): CheckResult {
  const { scheme, digits } = input;
  const n = digits.length;
  const name = CHECK_SCHEME_NAMES[scheme];
  const modulus = scheme === 'isbn10' ? 11 : 10;
  const weights = checkWeights(scheme, n);
  const cells: CheckCell[] = digits.map((d, i) => ({ pos: i + 1, digit: d, shown: showDigit(d), weight: weights[i]!, term: checkTerm(scheme, d, weights[i]!), isCheck: i === n - 1 }));
  const sum = cells.reduce((s, x) => s + x.term, 0);
  const remainder = sum % modulus;
  const valid = remainder === 0;
  const bodySum = sum - cells[n - 1]!.term;
  // The check digit has weight 1 in all three schemes, so it must bring the body sum up to a multiple.
  const expected = (modulus - (bodySum % modulus)) % modulus;
  const expectedShown = showDigit(expected);
  const number = cells.map((x) => x.shown).join('');

  let swaps = 0;
  const missed: CheckSwap[] = [];
  for (let i = 0; i + 1 < n; i++) {
    const a = digits[i]!;
    const b = digits[i + 1]!;
    if (a === b || a === 10 || b === 10) continue;
    swaps++;
    const t = digits.slice();
    t[i] = b;
    t[i + 1] = a;
    if (checkSum(scheme, t) % modulus === remainder) missed.push({ at: i + 1, a, b });
  }

  const terms = cells.map((x) => String(x.term)).join(' + ');
  const steps = [
    scheme === 'luhn'
      ? 'Luhn: start at the right. Leave the check digit alone, double its neighbour, leave the next, double the next, and so on. If doubling gives more than 9, take 9 off (the same as adding its two digits).'
      : scheme === 'isbn10'
        ? 'ISBN-10: multiply the digits by 10, 9, 8, … down to 1 for the check character. X stands for ten.'
        : 'ISBN-13: multiply the digits by 1, 3, 1, 3, … from the left. The check digit, in place 13, has weight 1.',
    `Sum = ${terms} = ${sum}.`,
    `${sum} = ${Math.floor(sum / modulus)} × ${modulus} + ${remainder}, so the remainder mod ${modulus} is ${remainder}.`,
    `Without the check digit the sum is ${bodySum}. The check digit must lift it to a multiple of ${modulus}: (${modulus} − ${bodySum % modulus}) mod ${modulus} = ${expected}${expected === 10 ? ', written X' : ''}.`,
    missed.length
      ? `Swaps of neighbours it would miss here: ${missed.map((m) => `${m.a}${m.b} ↔ ${m.b}${m.a} at places ${m.at} and ${m.at + 1}`).join('; ')}.`
      : swaps
        ? `Every one of the ${swaps} possible swap${swaps === 1 ? '' : 's'} of two different neighbouring digits changes the remainder, so the check would catch it.`
        : 'No two neighbouring digits differ, so there is no swap to test.',
  ];

  const answer = valid
    ? `${number} passes the ${name} check: the sum is ${sum}, a multiple of ${modulus}.`
    : `${number} fails the ${name} check: the sum is ${sum}, which leaves remainder ${remainder} when divided by ${modulus}. The check digit should be ${expectedShown}.`;
  return { input, number, cells, sum, modulus, remainder, valid, expected, expectedShown, swaps, missed, steps, answer };
}
