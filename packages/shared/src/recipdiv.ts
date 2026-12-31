/**
 * Division by multiplying: Newton–Raphson finds 1/D, then the quotient is N × (1/D).
 *   scale D by a power of two to 0.5 ≤ d < 1 (a shift);
 *   first guess x₀ from a constant, a straight line or a small table;
 *   each round: x ← x·(2 − d·x), two multiplications and one subtraction.
 * With the relative error ε = 1 − d·x a round gives ε ← ε², so the correct bits double.
 * Deterministic, no AI.
 */

export const RECIPDIV_LIMITS = { value: 1e6, minBits: 4, maxBits: 53, latency: 20 } as const;

export const RECIPDIV_SEEDS = {
  constant: { label: 'Constant 1.5', worst: 1 / 2 },
  linear: { label: 'Straight line', worst: 1 / 17 },
  table: { label: 'Table of 128', worst: 1 / 256 + 1 / 512 },
} as const;

export type RecipSeed = keyof typeof RECIPDIV_SEEDS;

export interface RecipDivInput {
  dividend: number;
  divisor: number;
  /** Correct bits wanted. */
  bits: number;
  /** Clock cycles for one multiplication. */
  latency: number;
  seed: RecipSeed;
}

export interface RecipDivRound {
  x: number;
  /** Relative error 1 − d·x, and the correct bits −log₂|ε| (Infinity when exact). */
  error: number;
  bits: number;
}

export interface RecipDivResult {
  input: RecipDivInput;
  scaled: number;
  /** divisor = scaled × 2^shift. */
  shift: number;
  /** rounds[0] is the first guess. */
  rounds: RecipDivRound[];
  needed: number;
  quotient: number;
  /** Rounds that are enough for every divisor with this first guess. */
  worstRounds: number;
  cycles: number;
  /** One quotient bit per cycle, as in shift-and-subtract division. */
  slowCycles: number;
  answer: string;
}

export interface RecipDivFields {
  dividend: string;
  divisor: string;
  bits: string;
  latency: string;
  seed: RecipSeed;
}

export const RECIPDIV_EXAMPLES: { label: string; fields: RecipDivFields }[] = [
  { label: '100 ÷ 7, single precision', fields: { dividend: '100', divisor: '7', bits: '24', latency: '4', seed: 'linear' } },
  { label: '1 ÷ 3, double precision', fields: { dividend: '1', divisor: '3', bits: '53', latency: '4', seed: 'table' } },
  { label: 'Poor first guess', fields: { dividend: '355', divisor: '127', bits: '24', latency: '4', seed: 'constant' } },
];

/** Ten significant figures, for values that converge. */
export function fmtRecip(v: number): string {
  return String(Number(v.toPrecision(10))).replace('-', '−');
}

/** A relative error as a short power of ten. */
export function fmtRecipError(v: number): string {
  if (v === 0) return '0';
  const s = Math.abs(v) >= 0.001 ? String(Number(v.toPrecision(3))) : v.toExponential(1).replace('e-', ' × 10^−');
  return s.replace(/^-/, '−');
}

export function parseRecipDiv(f: RecipDivFields): { values?: RecipDivInput; error?: string } {
  const read = (s: string) => (/^\d*\.?\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const [dividend, divisor, bits, latency] = [f.dividend, f.divisor, f.bits, f.latency].map(read) as [number, number, number, number];
  if (!(dividend > 0 && dividend <= RECIPDIV_LIMITS.value)) return { error: 'The dividend is above 0 and at most 1000000.' };
  if (divisor === 0) return { error: 'Division by zero has no answer. The hardware raises a flag for it.' };
  if (!(divisor >= 0.001 && divisor <= RECIPDIV_LIMITS.value)) return { error: 'The divisor is 0.001 to 1000000.' };
  if (!(Number.isInteger(bits) && bits >= RECIPDIV_LIMITS.minBits && bits <= RECIPDIV_LIMITS.maxBits)) return { error: 'Ask for 4 to 53 correct bits (a whole number).' };
  if (!(Number.isInteger(latency) && latency >= 1 && latency <= RECIPDIV_LIMITS.latency)) return { error: 'One multiplication takes 1 to 20 cycles (a whole number).' };
  return { values: { dividend, divisor, bits, latency, seed: f.seed } };
}

/** First guess for 1/d, 0.5 ≤ d < 1. */
export function recipSeed(d: number, seed: RecipSeed): number {
  if (seed === 'constant') return 1.5;
  if (seed === 'linear') return 48 / 17 - (32 / 17) * d;
  // The 7 bits after the leading 1 pick one of 128 pieces; the entry is 1 ÷ its middle, to 8 bits after the point.
  const middle = 0.5 + (Math.floor((d - 0.5) * 256) + 0.5) / 256;
  return Math.round(256 / middle) / 256;
}

/** Rounds until ε^(2^k) ≤ 2^−bits. */
export function recipRounds(error: number, bits: number): number {
  let k = 0;
  for (let e = Math.abs(error); e > 2 ** -bits; e *= e) k++;
  return k;
}

export function solveRecipDiv(input: RecipDivInput): RecipDivResult {
  const { dividend, divisor, bits, latency, seed } = input;
  let [scaled, shift] = [divisor, 0];
  for (; scaled >= 1; shift++) scaled /= 2;
  for (; scaled < 0.5; shift--) scaled *= 2;
  const x0 = recipSeed(scaled, seed);
  const e0 = 1 - scaled * x0;
  const needed = recipRounds(e0, bits);
  const rounds: RecipDivRound[] = [];
  // The error is squared exactly instead of being measured, so rounding does not hide it.
  for (let [k, e] = [0, e0]; k <= needed; k++, e *= e) rounds.push({ x: k ? (1 - e) / scaled : x0, error: e, bits: e === 0 ? Infinity : -Math.log2(Math.abs(e)) });
  const quotient = (dividend / divisor) * (1 - rounds.at(-1)!.error);
  const answer = `${String(dividend)} ÷ ${String(divisor)} ≈ ${fmtRecip(quotient)} after ${needed} ${needed === 1 ? 'round' : 'rounds'}. That is at least ${bits} correct bits, with ${2 * needed + 1} multiplications and no division.`;
  return { input, scaled, shift, rounds, needed, quotient, worstRounds: recipRounds(RECIPDIV_SEEDS[seed].worst, bits), cycles: (2 * needed + 1) * latency, slowCycles: bits, answer };
}
