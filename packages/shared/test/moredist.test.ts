import { describe, expect, it } from 'vitest';
import { moreDistChoose, parseMoreDist, solveMoreDist, type MoreDistText } from '../src/moredist';

const base: MoreDistText = { kind: 'geometric', p: '0.2', N: '20', K: '5', n: '4', lambda: '0.5', query: 'le', a: '3', b: '5' };
const run = (t: Partial<MoreDistText>) => {
  const p = parseMoreDist({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveMoreDist(p.values);
};

describe('More distributions', () => {
  it('geometric: P(X ≤ 3), P(X ≥ 4), P(X = 3) and between, with mean and variance', () => {
    const r = run({});
    expect(r.prob).toBeCloseTo(0.488, 12);
    expect(r.mean).toBe(5);
    expect(r.variance).toBeCloseTo(20, 12);
    expect(r.answer).toBe('P(X ≤ 3) = 0.488 for the geometric distribution with p = 0.2; mean 5, variance 20.');
    expect(run({ query: 'ge', a: '4' }).prob).toBeCloseTo(0.512, 12);
    expect(run({ query: 'eq', a: '3' }).prob).toBeCloseTo(0.128, 12);
    expect(run({ query: 'between', a: '2', b: '4' }).prob).toBeCloseTo(0.16 + 0.128 + 0.1024, 12);
    expect(run({ query: 'eq', a: '0' }).prob).toBe(0);
    expect(run({ query: 'ge', a: '0' }).prob).toBe(1);
  });

  it('hypergeometric: the textbook 5 defective in 20, sample of 4', () => {
    const r = run({ kind: 'hypergeometric', query: 'eq', a: '2' });
    expect(r.prob).toBeCloseTo(1050 / 4845, 12);
    expect(r.lines[1]).toBe('P(X = 2) = C(5, 2) × C(15, 2) ÷ C(20, 4) = 10 × 105 ÷ 4845 = 0.2167');
    expect(r.mean).toBe(1);
    expect(r.variance).toBeCloseTo((4 * 0.25 * 0.75 * 16) / 19, 12);
    expect(run({ kind: 'hypergeometric', query: 'le', a: '1' }).prob).toBeCloseTo((1365 + 2275) / 4845, 12);
    expect(r.bars.map((x) => x.k)).toEqual([0, 1, 2, 3, 4]);
  });

  it('exponential: between, at most, at least; the memoryless property', () => {
    const r = run({ kind: 'exponential', query: 'between', a: '1', b: '3' });
    expect(r.prob).toBeCloseTo(Math.exp(-0.5) - Math.exp(-1.5), 12);
    expect(r.answer).toBe('P(1 ≤ X ≤ 3) = 0.3834 for the exponential distribution with λ = 0.5; mean 2, variance 4.');
    const s = run({ kind: 'exponential', query: 'ge', a: '2' }).prob;
    const st = run({ kind: 'exponential', query: 'ge', a: '5' }).prob;
    const t = run({ kind: 'exponential', query: 'ge', a: '3' }).prob;
    expect(st / s).toBeCloseTo(t, 12);
    expect(run({ kind: 'exponential', query: 'le', a: '2' }).prob + s).toBeCloseTo(1, 12);
  });

  it('C(n, k) is exact up to 50 and matches Pascal’s triangle', () => {
    const row: number[][] = [[1]];
    for (let n = 1; n <= 50; n++) row.push(Array.from({ length: n + 1 }, (_, k) => (row[n - 1]![k - 1] ?? 0) + (row[n - 1]![k] ?? 0)));
    for (let n = 0; n <= 50; n++) for (let k = 0; k <= n; k++) expect(moreDistChoose(n, k)).toBe(row[n]![k]);
    expect(moreDistChoose(5, 6)).toBe(0);
  });

  it('independent checks: hypergeometric by listing every sample, geometric by summing, exponential by Simpson’s rule', () => {
    // Every 3-item sample of 7 items, items 0..2 successes.
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) for (let k = j + 1; k < 7; k++) counts[[i, j, k].filter((x) => x < 3).length]!++;
    for (let a = 0; a <= 3; a++) expect(run({ kind: 'hypergeometric', N: '7', K: '3', n: '3', query: 'eq', a: String(a) }).prob).toBeCloseTo(counts[a]! / 35, 12);
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 200; i++) {
      const p = 0.05 + 0.9 * rnd();
      const a = 1 + Math.floor(rnd() * 10);
      let sum = 0;
      for (let k = 1; k <= a; k++) sum += (1 - p) ** (k - 1) * p;
      expect(run({ p: String(p), query: 'le', a: String(a) }).prob).toBeCloseTo(sum, 10);
      const N = 1 + Math.floor(rnd() * 50);
      const K = Math.floor(rnd() * (N + 1));
      const n = 1 + Math.floor(rnd() * N);
      const total = solveMoreDist(parseMoreDist({ ...base, kind: 'hypergeometric', N: String(N), K: String(K), n: String(n), query: 'ge', a: '0' }).values!);
      expect(total.prob).toBeCloseTo(1, 9);
      expect(total.bars.reduce((s, x) => s + x.k * x.prob, 0)).toBeCloseTo(total.mean, 9);
      const lam = 0.1 + rnd() * 3;
      const x0 = rnd() * 2;
      const x1 = x0 + rnd() * 3;
      const m = 200;
      const h = (x1 - x0) / m;
      let simp = 0;
      for (let j = 0; j <= m; j++) simp += (j === 0 || j === m ? 1 : j % 2 ? 4 : 2) * lam * Math.exp(-lam * (x0 + j * h));
      expect(run({ kind: 'exponential', lambda: String(lam), query: 'between', a: String(x0), b: String(x1) }).prob).toBeCloseTo((simp * h) / 3, 7);
    }
  });

  it('rejects every mistake', () => {
    const err = (t: Partial<MoreDistText>) => parseMoreDist({ ...base, ...t }).error;
    expect(err({ p: '0' })).toBe('p must be a probability above 0 and at most 1.');
    expect(err({ p: '1.5' })).toBe('p must be a probability above 0 and at most 1.');
    expect(err({ kind: 'hypergeometric', N: '51' })).toBe('N, the population, must be a whole number from 1 to 50.');
    expect(err({ kind: 'hypergeometric', K: '21' })).toBe('K, the successes in the population, must be a whole number from 0 to N.');
    expect(err({ kind: 'hypergeometric', n: '0' })).toBe('n, the sample size, must be a whole number from 1 to N.');
    expect(err({ kind: 'exponential', lambda: '−1' })).toBe('λ must be a rate above 0 and at most 1000.');
    expect(err({ kind: 'exponential', query: 'eq' })).toBe('For a continuous distribution P(X = a) is 0; choose ≤, ≥ or between.');
    expect(err({ a: '2.5' })).toBe('a must be a whole number from 0 to 1000.');
    expect(err({ kind: 'exponential', a: 'x' })).toBe('a must be a number from 0 to 1000000.');
    expect(err({ query: 'between', b: 'x' })).toBe('b must be a whole number from 0 to 1000.');
    expect(err({ query: 'between', a: '5', b: '3' })).toBe('b must not be less than a.');
  });
});
