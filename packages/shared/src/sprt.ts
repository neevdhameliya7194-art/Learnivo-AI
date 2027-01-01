/**
 * Wald's sequential probability ratio test for a share of defective items: the two straight
 * boundary lines, the walk of the count between them, the real error rates and mean number
 * of items (worked out exactly, step by step), and the fixed sample size that would be
 * needed for the same risks. Deterministic, no AI.
 */

export interface SprtInput {
  /** Defective share of a good batch and of a bad batch. */
  p0: number;
  p1: number;
  /** Chance of refusing a good batch, and of accepting a bad one. */
  alpha: number;
  beta: number;
  /** Items in the order tested: true = defective. */
  items: boolean[];
}

export interface SprtRow {
  n: number;
  defective: boolean;
  count: number;
  /** Boundary counts after n items. */
  lower: number;
  upper: number;
  state: 'go on' | 'accept' | 'refuse';
}

export interface SprtTruth {
  /** Chance that the batch is refused. */
  refuse: number;
  /** Mean number of items tested. */
  mean: number;
}

export interface SprtResult {
  input: SprtInput;
  slope: number;
  lowCut: number;
  highCut: number;
  rows: SprtRow[];
  decision: 'accept' | 'refuse' | null;
  /** Exact behaviour for a good batch (p0) and a bad one (p1). */
  good: SprtTruth;
  bad: SprtTruth;
  fixed: { n: number; refuseFrom: number };
  answer: string;
}

export type SprtFields = Record<keyof SprtInput, string>;

export const SPRT_MAX_ITEMS = 120;

export const SPRT_EXAMPLES: { label: string; fields: SprtFields }[] = [
  { label: 'Bad batch', fields: { p0: '5', p1: '20', alpha: '5', beta: '10', items: 'GGDGGGDGGDGDGGGD' } },
  { label: 'Good batch', fields: { p0: '5', p1: '20', alpha: '5', beta: '10', items: 'GGGGGGGGGGGGGGGGGG' } },
  { label: 'Still open', fields: { p0: '5', p1: '20', alpha: '5', beta: '10', items: 'GGGGDGGGGGGGDGG' } },
  { label: 'Larger shares', fields: { p0: '50', p1: '75', alpha: '5', beta: '5', items: 'DGDDGDDDGDDDDDDD' } },
];

export function fmtSprt(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseSprt(t: SprtFields): { values?: SprtInput; error?: string } {
  const n = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) / 100 : NaN);
  const p0 = n(t.p0);
  const p1 = n(t.p1);
  const alpha = n(t.alpha);
  const beta = n(t.beta);
  if (!(p0 >= 0.001 && p0 <= 0.95)) return { error: 'The share in a good batch is from 0.1 to 95%.' };
  if (!(p1 <= 0.99)) return { error: 'The share in a bad batch is at most 99%.' };
  if (!(p1 >= p0 + 0.05 - 1e-12)) return { error: 'The share in a bad batch must be at least 5 points higher than in a good one.' };
  if (!(alpha >= 0.01 - 1e-12 && alpha <= 0.3) || !(beta >= 0.01 - 1e-12 && beta <= 0.3)) return { error: 'Each risk is from 1 to 30%.' };
  const text = t.items.toUpperCase().replace(/[\s,]+/g, '');
  if (!text) return { error: 'Type the items in order: G for good, D for defective.' };
  const odd = [...text].find((c) => c !== 'G' && c !== 'D');
  if (odd) return { error: `"${odd}" is neither G (good) nor D (defective).` };
  if (text.length > SPRT_MAX_ITEMS) return { error: `Use at most ${SPRT_MAX_ITEMS} items.` };
  return { values: { p0, p1, alpha, beta, items: [...text].map((c) => c === 'D') } };
}

/** Boundary lines: accept at or below −low + slope·n, refuse at or above high + slope·n. */
export function sprtLines(v: Omit<SprtInput, 'items'>): { slope: number; low: number; high: number } {
  const up = Math.log(v.p1 / v.p0);
  const down = Math.log((1 - v.p0) / (1 - v.p1));
  return { slope: down / (up + down), low: Math.log((1 - v.alpha) / v.beta) / (up + down), high: Math.log((1 - v.beta) / v.alpha) / (up + down) };
}

/** Follows the chance of every count still open, item by item, for a true share p. */
export function sprtExact(v: Omit<SprtInput, 'items'>, p: number): SprtTruth {
  const { slope, low, high } = sprtLines(v);
  let open = new Map<number, number>([[0, 1]]);
  let refuse = 0;
  let mean = 0;
  let left = 1;
  for (let n = 1; left > 1e-12 && n < 20000; n++) {
    mean += left;
    const next = new Map<number, number>();
    left = 0;
    for (const [k, w] of open) {
      for (const [to, share] of [[k + 1, w * p], [k, w * (1 - p)]] as const) {
        if (to >= high + slope * n - 1e-9) refuse += share;
        else if (to > slope * n - low + 1e-9) {
          next.set(to, (next.get(to) ?? 0) + share);
          left += share;
        }
      }
    }
    open = next;
  }
  return { refuse, mean };
}

/** Smallest fixed sample that keeps both risks: refuse when the count reaches refuseFrom. */
export function sprtFixed(v: Omit<SprtInput, 'items'>): { n: number; refuseFrom: number } {
  // The chance of a count below c, for both shares, kept up to date as n and c grow.
  const term = (n: number, k: number, p: number) => {
    let log = n * Math.log(1 - p);
    for (let i = 1; i <= k; i++) log += Math.log((n - i + 1) / i) + Math.log(p / (1 - p));
    return Math.exp(log);
  };
  let c = 1;
  let good = 1 - v.p0;
  let bad = 1 - v.p1;
  for (let n = 1; ; n++) {
    if (n > 1) {
      // One more item: a count of c − 1 leaves the group "below c" with chance p.
      good -= v.p0 * term(n - 1, c - 1, v.p0);
      bad -= v.p1 * term(n - 1, c - 1, v.p1);
    }
    while (1 - good > v.alpha + 1e-12) {
      good += term(n, c, v.p0);
      bad += term(n, c, v.p1);
      c++;
    }
    if (bad <= v.beta + 1e-12) return { n, refuseFrom: c };
  }
}

export function solveSprt(input: SprtInput): SprtResult {
  const { slope, low, high } = sprtLines(input);
  const rows: SprtRow[] = [];
  let count = 0;
  for (const [i, defective] of input.items.entries()) {
    const n = i + 1;
    if (defective) count++;
    const lower = slope * n - low;
    const upper = slope * n + high;
    const state = count >= upper - 1e-9 ? 'refuse' : count <= lower + 1e-9 ? 'accept' : 'go on';
    rows.push({ n, defective, count, lower, upper, state });
    if (state !== 'go on') break;
  }
  const end = rows.at(-1)!;
  const decision = end.state === 'go on' ? null : end.state;
  const found = `${end.count} defective`;
  return {
    input,
    slope,
    lowCut: low,
    highCut: high,
    rows,
    decision,
    good: sprtExact(input, input.p0),
    bad: sprtExact(input, input.p1),
    fixed: sprtFixed(input),
    answer: decision ? `Stop after item ${end.n}, with ${found}: ${decision} the batch.` : `No decision after ${end.n} ${end.n === 1 ? 'item' : 'items'}, with ${found}. Test another one.`,
  };
}
