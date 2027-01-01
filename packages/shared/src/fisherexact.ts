/**
 * Fisher's exact test for a 2 × 2 table with small counts. With every row and column total fixed,
 * the top-left count a follows the hypergeometric distribution
 *   P(a) = C(r1, a)·C(r2, c1 − a) / C(n, c1).
 * The tail sums use exact whole numbers (BigInt) and are divided once at the end, so the two-sided
 * rule "every table no more likely than this one" needs no rounding tolerance. Deterministic, no AI.
 */

export const FISHEREXACT_LIMITS = { maxCount: 60 } as const;

export type FisherTail = 'two' | 'greater' | 'less';

export const FISHER_TAILS: { id: FisherTail; name: string }[] = [
  { id: 'two', name: 'Two-sided' },
  { id: 'greater', name: 'First group higher' },
  { id: 'less', name: 'First group lower' },
];

export interface FisherInput {
  a: number;
  b: number;
  c: number;
  d: number;
  tail: FisherTail;
  alpha: number;
}

export interface FisherRow {
  a: number;
  p: number;
  counted: boolean;
}

export interface FisherResult {
  input: FisherInput;
  row1: number;
  row2: number;
  col1: number;
  col2: number;
  n: number;
  rows: FisherRow[];
  pObserved: number;
  p: number;
  expected: number;
  smallestExpected: number;
  /** a·d ÷ (b·c); null when b·c = 0. */
  odds: number | null;
  reject: boolean;
  answer: string;
}

export const FISHER_EXAMPLES = [
  { label: 'Lady tasting tea', a: '3', b: '1', c: '1', d: '3', tail: 'greater', alpha: '0.05' },
  { label: 'New drug', a: '8', b: '2', c: '1', d: '5', tail: 'two', alpha: '0.05' },
  { label: 'Two machines', a: '1', b: '9', c: '11', d: '3', tail: 'two', alpha: '0.05' },
] as const;

export function fmtFisher(v: number): string {
  if (v === 0) return '0';
  if (v < 0.0001) return v.toExponential(2).replace(/e-(\d+)/, (_, e: string) => ` × 10^−${e}`);
  return String(Number(v.toPrecision(4)));
}

export function fisherChoose(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  let v = 1n;
  for (let i = 1; i <= Math.min(k, n - k); i++) v = (v * BigInt(n - i + 1)) / BigInt(i);
  return v;
}

/** Exact ratio of two whole numbers as a decimal, to about 15 figures. */
function ratio(num: bigint, den: bigint): number {
  return Number((num * 10n ** 30n) / den) / 1e30;
}

export function parseFisher(t: { a: string; b: string; c: string; d: string; tail: FisherTail; alpha: string }): { values?: FisherInput; error?: string } {
  const max = FISHEREXACT_LIMITS.maxCount;
  const xs = [t.a, t.b, t.c, t.d].map((s) => (/^\d{1,3}$/.test(s.trim()) ? Number(s) : NaN));
  if (!xs.every((v) => v <= max)) return { error: `Each count is a whole number from 0 to ${max}.` };
  const [a, b, c, d] = xs as [number, number, number, number];
  if (a + b === 0 || c + d === 0) return { error: 'Each group needs at least one member.' };
  if (a + c === 0 || b + d === 0) return { error: 'Everyone had the same outcome, so there is nothing to compare.' };
  const alpha = /^(0?\.\d+)$/.test(t.alpha.trim()) ? Number(t.alpha) : NaN;
  if (!(alpha > 0 && alpha <= 0.5)) return { error: 'The significance level is a decimal above 0, up to 0.5, such as 0.05.' };
  return { values: { a, b, c, d, tail: t.tail, alpha } };
}

export function solveFisher(input: FisherInput): FisherResult {
  const { a, b, c, d, tail, alpha } = input;
  const [row1, row2, col1, col2] = [a + b, c + d, a + c, b + d];
  const n = row1 + row2;
  const total = fisherChoose(n, col1);
  const ways = (x: number) => fisherChoose(row1, x) * fisherChoose(row2, col1 - x);
  const seen = ways(a);
  const rows: FisherRow[] = [];
  let sum = 0n;
  for (let x = Math.max(0, col1 - row2); x <= Math.min(row1, col1); x++) {
    const w = ways(x);
    const counted = tail === 'two' ? w <= seen : tail === 'greater' ? x >= a : x <= a;
    if (counted) sum += w;
    rows.push({ a: x, p: ratio(w, total), counted });
  }
  const p = ratio(sum, total);
  const reject = p <= alpha;
  const claim = { two: 'the two groups differ', greater: 'the first group has the higher rate', less: 'the first group has the lower rate' }[tail];
  const answer = `p = ${fmtFisher(p)}, which is ${p < alpha ? 'below' : p === alpha ? 'equal to' : 'above'} ${alpha}, so there is ${reject ? '' : 'not enough '}evidence that ${claim}.`;
  const smallestExpected = (Math.min(row1, row2) * Math.min(col1, col2)) / n;
  return { input, row1, row2, col1, col2, n, rows, pObserved: ratio(seen, total), p, expected: (row1 * col1) / n, smallestExpected, odds: b * c === 0 ? null : (a * d) / (b * c), reject, answer };
}
