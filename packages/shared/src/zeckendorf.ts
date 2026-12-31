/**
 * Zeckendorf's theorem: every whole number n ≥ 1 is a sum of different Fibonacci numbers
 * 1, 2, 3, 5, 8, 13 … with no two next to each other in the list, in exactly one way.
 * Taking the largest that fits, again and again, finds it.
 * Fibonacci code: one bit for each Fibonacci number, smallest first, up to the largest one used,
 * then one more 1. So 11 appears only at the end of a code word. Deterministic, no AI.
 */

export const ZECK_LIMITS = { max: 99999, numbers: 8, bits: 160 } as const;

export interface ZeckInput {
  numbers: number[];
  /** Position (from 1) of a bit that is flipped on the way, or 0. */
  flip: number;
}

export interface ZeckStep {
  /** Which number of the list, and the terms found so far, largest first. */
  item: number;
  terms: number[];
  rest: number;
  note: string;
}

export interface ZeckWord {
  n: number;
  terms: number[];
  code: string;
}

export interface ZeckResult {
  input: ZeckInput;
  words: ZeckWord[];
  steps: ZeckStep[];
  sent: string;
  received: string;
  decoded: number[];
  /** Bits after the last 11, which belong to no code word. */
  tail: string;
  answer: string;
}

export interface ZeckFields {
  numbers: string;
  flip: string;
}

export const ZECK_EXAMPLES: { label: string; fields: ZeckFields }[] = [
  { label: 'One number', fields: { numbers: '100', flip: '0' } },
  { label: 'A short message', fields: { numbers: '4 11 1 20 7', flip: '0' } },
  { label: 'One bit wrong', fields: { numbers: '4 11 1 20 7', flip: '6' } },
];

/** 1, 2, 3, 5, 8 … up to n. */
export function zeckFibs(n: number): number[] {
  const f = [1, 2];
  while (f.at(-1)! + f.at(-2)! <= n) f.push(f.at(-1)! + f.at(-2)!);
  return f.filter((v) => v <= n);
}

/** The terms of n, largest first. */
export function zeckTerms(n: number): number[] {
  const out: number[] = [];
  let rest = n;
  for (const f of zeckFibs(n).reverse())
    if (f <= rest) {
      out.push(f);
      rest -= f;
    }
  return out;
}

/** "100 = 89 + 8 + 3", or "8 is itself a Fibonacci number". */
export function zeckSum(n: number, terms: readonly number[]): string {
  return terms.length > 1 ? `${n} = ${terms.join(' + ')}` : `${n} is itself a Fibonacci number`;
}

export function zeckCode(n: number): string {
  const terms = zeckTerms(n);
  return `${zeckFibs(n).map((f) => (terms.includes(f) ? '1' : '0')).join('')}1`;
}

/** Cuts a string of bits after every 11 and adds up each piece. */
export function zeckDecode(bits: string): { numbers: number[]; tail: string } {
  const numbers: number[] = [];
  let word = '';
  for (const b of bits) {
    word += b;
    if (!word.endsWith('11')) continue;
    let [a, z, sum] = [1, 2, 0];
    for (const q of word.slice(0, -1)) {
      if (q === '1') sum += a;
      [a, z] = [z, a + z];
    }
    numbers.push(sum);
    word = '';
  }
  return { numbers, tail: word };
}

export function parseZeck(f: ZeckFields): { values?: ZeckInput; error?: string } {
  const words = f.numbers.split(/[\s,;]+/).filter(Boolean);
  if (words.length < 1 || words.length > ZECK_LIMITS.numbers) return { error: `Type 1 to ${ZECK_LIMITS.numbers} whole numbers with spaces between, such as 4 11 1.` };
  const numbers: number[] = [];
  for (const w of words) {
    const n = Number(w);
    if (!/^\d+$/.test(w) || n < 1 || n > ZECK_LIMITS.max) return { error: `"${w}" is not a whole number from 1 to ${ZECK_LIMITS.max}. This code has no word for 0.` };
    numbers.push(n);
  }
  const length = numbers.reduce((s, n) => s + zeckCode(n).length, 0);
  const flip = Number(f.flip.trim() || '0');
  if (!Number.isInteger(flip) || flip < 0 || flip > length) return { error: `The message has ${length} bits. Choose the wrong bit from 1 to ${length}, or 0 for none.` };
  return { values: { numbers, flip } };
}

export function solveZeck(input: ZeckInput): ZeckResult {
  const { numbers, flip } = input;
  const steps: ZeckStep[] = [];
  const words = numbers.map((n, item): ZeckWord => {
    const terms = zeckTerms(n);
    const code = zeckCode(n);
    let rest = n;
    terms.forEach((t, i) => {
      const before = rest;
      rest -= t;
      steps.push({ item, terms: terms.slice(0, i + 1), rest, note: `The largest Fibonacci number in ${before} is ${t}. ${before} − ${t} = ${rest}${rest ? '' : `, so ${zeckSum(n, terms)}. Code word: ${code}`}.` });
    });
    return { n, terms, code };
  });
  const sent = words.map((w) => w.code).join('');
  const received = flip ? `${sent.slice(0, flip - 1)}${sent[flip - 1] === '1' ? '0' : '1'}${sent.slice(flip)}` : sent;
  const { numbers: decoded, tail } = zeckDecode(received);
  const answer = flip
    ? `With bit ${flip} wrong, ${numbers.join(', ')} ${decoded.length ? `is read as ${decoded.join(', ')}` : 'cannot be read at all'}${tail ? `${decoded.length ? ', and' : ':'} ${tail.length} ${tail.length === 1 ? 'bit is' : 'bits are'} left over` : ''}.`
    : numbers.length === 1
      ? `${zeckSum(numbers[0]!, words[0]!.terms)}, with code word ${sent}.`
      : `${numbers.length} numbers become ${sent.length} bits: ${words.map((w) => w.code).join(' ')}.`;
  return { input, words, steps, sent, received, decoded, tail, answer };
}
