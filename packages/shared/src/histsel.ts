/**
 * Histograms that a query optimiser keeps to estimate how many rows a selection returns.
 * Integer column values; B buckets.
 *   Equi-width: the range min…max is cut into B ranges of (nearly) equal width:
 *     bucket k holds the integers min + ⌊k·S/B⌋ … min + ⌊(k+1)·S/B⌋ − 1, where S = max − min + 1.
 *   Equi-depth (equi-height): the sorted rows are cut into B groups of (nearly) equal count:
 *     bucket k holds rows ⌊k·N/B⌋ … ⌊(k+1)·N/B⌋ − 1, and its range is its first to last value.
 *   Inside a bucket the rows are assumed spread evenly over its integers, so a bucket of count c and
 *   width w contributes c·(integers of the bucket that satisfy the predicate)/w.
 *   Without a histogram: A = c → N / V(A) (V = distinct values); a range → N·(matching integers in min…max)/S.
 * Deterministic, no AI.
 */

export const HISTSEL_LIMITS = { maxRows: 80, maxBuckets: 10, maxAbs: 1_000_000 } as const;

export const HISTSEL_OPS = ['=', '<', '<=', '>', '>=', 'between'] as const;
export type HistSelOp = (typeof HISTSEL_OPS)[number];

export interface HistSelInput {
  values: number[];
  buckets: number;
  op: HistSelOp;
  c: number;
  /** Upper end for 'between' (inclusive); ignored otherwise. */
  d: number;
}

export interface HistBucket {
  lo: number;
  hi: number;
  count: number;
  /** Integers of lo…hi that satisfy the predicate. */
  match: number;
  /** count · match / (hi − lo + 1). */
  estimate: number;
}

export interface HistSelResult {
  input: HistSelInput;
  n: number;
  min: number;
  max: number;
  distinct: number;
  predicate: string;
  trueCount: number;
  catalogue: number;
  catalogueHow: string;
  equiWidth: HistBucket[];
  equiDepth: HistBucket[];
  widthEstimate: number;
  depthEstimate: number;
  answer: string;
}

export function fmtHistSel(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const opText: Record<HistSelOp, string> = { '=': '=', '<': '<', '<=': '≤', '>': '>', '>=': '≥', between: 'between' };

export function histPredicateText(op: HistSelOp, c: number, d: number): string {
  const f = fmtHistSel;
  return op === 'between' ? `${f(c)} ≤ A ≤ ${f(d)}` : `A ${opText[op]} ${f(c)}`;
}

/** Does the value satisfy the predicate? */
export function histTest(op: HistSelOp, c: number, d: number, v: number): boolean {
  switch (op) {
    case '=':
      return v === c;
    case '<':
      return v < c;
    case '<=':
      return v <= c;
    case '>':
      return v > c;
    case '>=':
      return v >= c;
    default:
      return v >= c && v <= d;
  }
}

/** Number of integers in lo…hi that satisfy the predicate. */
export function histMatching(op: HistSelOp, c: number, d: number, lo: number, hi: number): number {
  let a = lo;
  let b = hi;
  switch (op) {
    case '=':
      return Number.isInteger(c) && c >= lo && c <= hi ? 1 : 0;
    case '<':
      b = Math.min(hi, Math.ceil(c) - 1);
      break;
    case '<=':
      b = Math.min(hi, Math.floor(c));
      break;
    case '>':
      a = Math.max(lo, Math.floor(c) + 1);
      break;
    case '>=':
      a = Math.max(lo, Math.ceil(c));
      break;
    default:
      a = Math.max(lo, Math.ceil(c));
      b = Math.min(hi, Math.floor(d));
  }
  return Math.max(0, b - a + 1);
}

export function parseHistSel(valuesText: string, bucketsText: string, op: HistSelOp, cText: string, dText: string): { values?: HistSelInput; error?: string } {
  const lim = HISTSEL_LIMITS;
  const parts = valuesText
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < 2) return { error: 'Type at least two column values, such as 12 15 15 18 40.' };
  if (parts.length > lim.maxRows) return { error: `Use at most ${lim.maxRows} values.` };
  const values: number[] = [];
  for (const p of parts) {
    const v = Number(p.replace('−', '-'));
    if (!Number.isInteger(v) || Math.abs(v) > lim.maxAbs) return { error: `"${p}" is not a whole number. The column holds whole numbers from −${lim.maxAbs} to ${lim.maxAbs}.` };
    values.push(v);
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return { error: 'Every value is the same, so there is nothing to divide into buckets. Use at least two different values.' };
  const b = Number(bucketsText.trim());
  if (!Number.isInteger(b) || b < 2 || b > lim.maxBuckets) return { error: `The number of buckets is a whole number from 2 to ${lim.maxBuckets}.` };
  if (b > max - min + 1) return { error: `${b} buckets is more than the ${max - min + 1} whole numbers from ${min} to ${max}. Use fewer buckets.`.replace(/-/g, '−') };
  if (b > values.length) return { error: `${b} buckets is more than the ${values.length} rows. Use fewer buckets.` };
  if (!HISTSEL_OPS.includes(op)) return { error: 'Choose a comparison.' };
  const num = (t: string) => {
    const s = t.trim().replace('−', '-');
    return s === '' ? NaN : Number(s);
  };
  const c = num(cText);
  if (!Number.isFinite(c) || Math.abs(c) > lim.maxAbs) return { error: 'Type the constant c to compare with, such as 30.' };
  let d = c;
  if (op === 'between') {
    d = num(dText);
    if (!Number.isFinite(d) || Math.abs(d) > lim.maxAbs) return { error: 'Type the upper end of the range.' };
    if (d < c) return { error: 'The upper end of the range must not be below the lower end.' };
  }
  return { values: { values, buckets: b, op, c, d } };
}

function bucketise(ranges: { lo: number; hi: number; count: number }[], op: HistSelOp, c: number, d: number): HistBucket[] {
  return ranges.map((r) => {
    const match = histMatching(op, c, d, r.lo, r.hi);
    return { ...r, match, estimate: (r.count * match) / (r.hi - r.lo + 1) };
  });
}

export function equiWidthBuckets(values: readonly number[], B: number): { lo: number; hi: number; count: number }[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const S = max - min + 1;
  const out: { lo: number; hi: number; count: number }[] = [];
  for (let k = 0; k < B; k++) {
    const lo = min + Math.floor((k * S) / B);
    const hi = min + Math.floor(((k + 1) * S) / B) - 1;
    out.push({ lo, hi, count: values.filter((v) => v >= lo && v <= hi).length });
  }
  return out;
}

export function equiDepthBuckets(values: readonly number[], B: number): { lo: number; hi: number; count: number }[] {
  const sorted = [...values].sort((a, b) => a - b);
  const N = sorted.length;
  const out: { lo: number; hi: number; count: number }[] = [];
  for (let k = 0; k < B; k++) {
    const from = Math.floor((k * N) / B);
    const to = Math.floor(((k + 1) * N) / B) - 1;
    out.push({ lo: sorted[from]!, hi: sorted[to]!, count: to - from + 1 });
  }
  return out;
}

export function solveHistSel(input: HistSelInput): HistSelResult {
  const { values, buckets: B, op, c, d } = input;
  const f = fmtHistSel;
  const n = values.length;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const S = max - min + 1;
  const distinct = new Set(values).size;
  const predicate = histPredicateText(op, c, d);
  const trueCount = values.filter((v) => histTest(op, c, d, v)).length;
  let catalogue: number;
  let catalogueHow: string;
  if (op === '=') {
    const inRange = Number.isInteger(c) && c >= min && c <= max;
    catalogue = inRange ? n / distinct : 0;
    catalogueHow = inRange ? `N / V(A) = ${n} / ${distinct}` : `${f(c)} is outside ${f(min)}…${f(max)}, so 0`;
  } else {
    const m = histMatching(op, c, d, min, max);
    catalogue = (n * m) / S;
    catalogueHow = `N × ${m} of the ${S} whole numbers from ${f(min)} to ${f(max)}`;
  }
  const equiWidth = bucketise(equiWidthBuckets(values, B), op, c, d);
  const equiDepth = bucketise(equiDepthBuckets(values, B), op, c, d);
  const widthEstimate = equiWidth.reduce((s, b) => s + b.estimate, 0);
  const depthEstimate = equiDepth.reduce((s, b) => s + b.estimate, 0);
  const errs = [
    { name: 'catalogue only', e: Math.abs(catalogue - trueCount) },
    { name: 'equi-width', e: Math.abs(widthEstimate - trueCount) },
    { name: 'equi-depth', e: Math.abs(depthEstimate - trueCount) },
  ];
  const best = Math.min(...errs.map((x) => x.e));
  const winners = errs.filter((x) => Math.abs(x.e - best) < 1e-9).map((x) => x.name);
  const closest =
    best < 1e-9
      ? `${winners.length === 3 ? 'All three are' : winners.length === 2 ? `The ${winners.join(' and ')} estimates are` : `The ${winners[0]} estimate is`} exact here.`
      : `Closest: ${winners.join(' and ')}, off by ${f(best)} row${Math.abs(best - 1) < 1e-9 ? '' : 's'}.`;
  const answer =
    `${predicate} is true for ${trueCount} of the ${n} rows (selectivity ${f(trueCount / n)}). ` +
    `Estimates: catalogue only ${f(catalogue)}, equi-width ${f(widthEstimate)}, equi-depth ${f(depthEstimate)} (with ${B} buckets). ${closest}`;
  return { input, n, min, max, distinct, predicate, trueCount, catalogue, catalogueHow, equiWidth, equiDepth, widthEstimate, depthEstimate, answer };
}
