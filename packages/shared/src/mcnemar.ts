/**
 * McNemar's test for paired yes/no results: the same people (or test cases) judged twice.
 * Only the pairs that changed count. With b = yes→no and c = no→yes, under "no real change"
 * b follows Binomial(b + c, ½):
 *   exact p = 2·P(X ≤ min(b, c)), at most 1;  χ² = (b − c)² ÷ (b + c), 1 degree of freedom;
 *   with Edwards' correction χ² = (|b − c| − 1)² ÷ (b + c). Deterministic, no AI.
 */

export interface McNemarInput {
  /** yes/yes, yes/no, no/yes, no/no. */
  a: number;
  b: number;
  c: number;
  d: number;
  /** Significance level. */
  alpha: number;
}

export interface McNemarResult {
  input: McNemarInput;
  n: number;
  changed: number;
  chi: number;
  chiP: number;
  corrected: number;
  correctedP: number;
  exactP: number;
  /** Share of yes before and after. */
  before: number;
  after: number;
  significant: boolean;
  answer: string;
}

export const MCNEMAR_EXAMPLES: { label: string; a: string; b: string; c: string; d: string; alpha: string }[] = [
  { label: 'Before and after a course', a: '30', b: '5', c: '20', d: '45', alpha: '0.05' },
  { label: 'Two classifiers', a: '80', b: '9', c: '6', d: '5', alpha: '0.05' },
  { label: 'Few changes', a: '12', b: '1', c: '7', d: '4', alpha: '0.05' },
];

/** Four significant figures; very small values as “under 0.0001”. */
export function fmtMcNemar(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function mcnemarP(p: number): string {
  return p < 0.0001 ? 'under 0.0001' : fmtMcNemar(p);
}

/** P(χ² > x) for 1 degree of freedom, by Simpson's rule on the normal curve. */
export function mcnemarTail(x: number): number {
  const z = Math.sqrt(x);
  if (z >= 9) return 0;
  const n = 2000;
  const h = z / n;
  const g = (t: number) => Math.exp((-t * t) / 2);
  let s = g(0) + g(z);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * g(i * h);
  return Math.max(0, 1 - (2 * (s * h)) / 3 / Math.sqrt(2 * Math.PI));
}

export function parseMcNemar(t: { a: string; b: string; c: string; d: string; alpha: string }): { values?: McNemarInput; error?: string } {
  const names = { a: 'Yes both times', b: 'Yes, then no', c: 'No, then yes', d: 'No both times' } as const;
  const v = { a: 0, b: 0, c: 0, d: 0 };
  for (const k of ['a', 'b', 'c', 'd'] as const) {
    v[k] = /^\d+$/.test(t[k].trim()) ? Number(t[k]) : NaN;
    if (!(v[k] <= 500)) return { error: `“${names[k]}” is a whole number of pairs from 0 to 500.` };
  }
  if (v.b + v.c === 0) return { error: 'No pair changed, so there is nothing to test.' };
  const alpha = /^0?\.\d+$/.test(t.alpha.trim()) ? Number(t.alpha) : NaN;
  if (!(alpha >= 0.001 && alpha <= 0.2)) return { error: 'The significance level is a number from 0.001 to 0.2, such as 0.05.' };
  return { values: { ...v, alpha } };
}

export function solveMcNemar(input: McNemarInput): McNemarResult {
  const { a, b, c, d, alpha } = input;
  const n = a + b + c + d;
  const m = b + c;
  const chi = (b - c) ** 2 / m;
  const corrected = Math.max(0, Math.abs(b - c) - 1) ** 2 / m;
  // Terms C(m, i) / 2^m, in logarithms so that they never overflow.
  let logTerm = -m * Math.log(2);
  let tail = Math.exp(logTerm);
  for (let i = 1; i <= Math.min(b, c); i++) {
    logTerm += Math.log((m - i + 1) / i);
    tail += Math.exp(logTerm);
  }
  const exactP = Math.min(1, 2 * tail);
  const significant = exactP <= alpha;
  const before = (a + b) / n;
  const after = (a + c) / n;
  const f = fmtMcNemar;
  const move = `Yes went from ${f(before * 100)}% to ${f(after * 100)}%.`;
  return {
    input,
    n,
    changed: m,
    chi,
    chiP: mcnemarTail(chi),
    corrected,
    correctedP: mcnemarTail(corrected),
    exactP,
    before,
    after,
    significant,
    answer: b === c ? `No difference: as many pairs changed one way as the other (exact p = 1). ${move}` : significant ? `A real change at the ${f(alpha * 100)}% level: exact p = ${mcnemarP(exactP)}. ${move}` : `Not enough evidence of a change at the ${f(alpha * 100)}% level: exact p = ${mcnemarP(exactP)}. ${move}`,
  };
}

/** Chance of each number of yes→no changes out of m, where it is large enough to draw. */
export function mcnemarBars(m: number): { k: number; p: number }[] {
  const half = Math.ceil(2 * Math.sqrt(m)) + 1;
  const [lo, hi] = [Math.max(0, Math.floor(m / 2) - half), Math.min(m, Math.ceil(m / 2) + half)];
  const bars: { k: number; p: number }[] = [];
  let log = -m * Math.log(2);
  for (let k = 0; k <= hi; k++) {
    if (k > 0) log += Math.log((m - k + 1) / k);
    if (k >= lo) bars.push({ k, p: Math.exp(log) });
  }
  return bars;
}
