/**
 * Many hypothesis tests at once, with the p-values sorted p(1) ≤ … ≤ p(m):
 *   none:               reject p ≤ α
 *   Bonferroni:         reject p ≤ α/m
 *   Holm (step down):   go up the list while p(i) ≤ α/(m − i + 1); stop at the first failure
 *   Benjamini–Hochberg: find the largest i with p(i) ≤ i·α/m and reject 1 … i
 * Bonferroni and Holm keep the chance of even one false alarm at or below α for any tests.
 * Benjamini–Hochberg keeps the expected share of false alarms among the discoveries at or below α
 * when the tests are independent. Adjusted p-values: compare them with α itself.
 * Deterministic, no AI.
 */

export const MULTTEST_LIMITS = { tests: 15 } as const;

export type MultTestMethod = 'none' | 'bonferroni' | 'holm' | 'bh';

export const MULTTEST_METHODS: { id: MultTestMethod; label: string }[] = [
  { id: 'none', label: 'No correction' },
  { id: 'bonferroni', label: 'Bonferroni' },
  { id: 'holm', label: 'Holm' },
  { id: 'bh', label: 'Benjamini–Hochberg' },
];

export interface MultTestInput {
  p: number[];
  /** In percent. */
  alpha: number;
}

export interface MultTestRow {
  /** Number of the test in the typed order, from 1. */
  test: number;
  p: number;
  /** The line each p-value is compared with, the decision and the adjusted p-value. */
  line: Record<MultTestMethod, number>;
  reject: Record<MultTestMethod, boolean>;
  adjusted: Record<MultTestMethod, number>;
}

export interface MultTestResult {
  input: MultTestInput;
  /** Smallest p-value first. */
  rows: MultTestRow[];
  count: Record<MultTestMethod, number>;
  /** Chance of at least one false alarm if every null hypothesis is true and the tests are independent. */
  anyFalse: number;
  answer: string;
}

export interface MultTestFields {
  p: string;
  alpha: string;
}

export const MULTTEST_EXAMPLES: { label: string; fields: MultTestFields }[] = [
  { label: 'Ten drugs', fields: { p: '0.001 0.004 0.0055 0.012 0.019 0.028 0.09 0.21 0.44 0.8', alpha: '5' } },
  { label: 'Holm finds one more', fields: { p: '0.2 0.012 0.024 0.01', alpha: '5' } },
  { label: 'Only luck', fields: { p: '0.04 0.61 0.33 0.95 0.18 0.72 0.5 0.27 0.86 0.45', alpha: '5' } },
];

/** Four significant figures. */
export function fmtMultTest(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function parseMultTest(f: MultTestFields): { values?: MultTestInput; error?: string } {
  const words = f.p.split(/[\s,;]+/).filter(Boolean);
  if (words.length < 2 || words.length > MULTTEST_LIMITS.tests) return { error: `Type 2 to ${MULTTEST_LIMITS.tests} p-values with spaces between, such as 0.01 0.04 0.3.` };
  const p: number[] = [];
  for (const w of words) {
    const v = Number(w);
    if (!Number.isFinite(v) || v < 0 || v > 1) return { error: `"${w}" is not a p-value. It must be from 0 to 1.` };
    p.push(v);
  }
  const alpha = f.alpha.trim() ? Number(f.alpha) : NaN;
  if (!(alpha >= 0.1 && alpha <= 20)) return { error: 'The significance level is 0.1 to 20 percent.' };
  return { values: { p, alpha } };
}

export function solveMultTest(input: MultTestInput): MultTestResult {
  const m = input.p.length;
  const a = input.alpha / 100;
  const sorted = input.p.map((p, i) => ({ p, test: i + 1 })).sort((x, y) => x.p - y.p || x.test - y.test);
  // A hair of slack, so that 0.05/10 and 0.005 count as equal.
  const within = (p: number, line: number) => p <= line * (1 + 1e-12);
  const rows = sorted.map(({ p, test }, i): MultTestRow => ({
    test,
    p,
    line: { none: a, bonferroni: a / m, holm: a / (m - i), bh: ((i + 1) * a) / m },
    reject: { none: within(p, a), bonferroni: within(p, a / m), holm: false, bh: false },
    adjusted: { none: p, bonferroni: Math.min(1, m * p), holm: 0, bh: 0 },
  }));
  let going = true;
  let top = 0;
  rows.forEach((r, i) => {
    going &&= within(r.p, r.line.holm);
    r.reject.holm = going;
    top = Math.max(top, Math.min(1, (m - i) * r.p));
    r.adjusted.holm = top;
  });
  let found = false;
  let low = 1;
  for (let i = m - 1; i >= 0; i--) {
    const r = rows[i]!;
    found ||= within(r.p, r.line.bh);
    r.reject.bh = found;
    low = Math.min(low, (m * r.p) / (i + 1));
    r.adjusted.bh = low;
  }
  const n = (k: MultTestMethod) => rows.filter((r) => r.reject[k]).length;
  const count = { none: n('none'), bonferroni: n('bonferroni'), holm: n('holm'), bh: n('bh') };
  const anyFalse = 1 - (1 - a) ** m;
  const answer = `Of ${m} tests, ${count.none} ${count.none === 1 ? 'is' : 'are'} significant without a correction, ${count.bonferroni} with Bonferroni, ${count.holm} with Holm and ${count.bh} with Benjamini–Hochberg.`;
  return { input, rows, count, anyFalse, answer };
}
