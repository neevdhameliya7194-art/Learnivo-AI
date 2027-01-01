import { describe, expect, it } from 'vitest';
import { SPRT_EXAMPLES, parseSprt, solveSprt, sprtExact, sprtFixed, sprtLines, type SprtFields } from '../src/sprt';

const base = SPRT_EXAMPLES[0]!.fields;
const run = (t: Partial<SprtFields>) => {
  const p = parseSprt({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveSprt(p.values);
};
// Mulberry32: the simulation draws over a million numbers, so it needs a long period.
let seed = 21;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('sequential probability ratio test', () => {
  it('the lines come from Wald’s formulas', () => {
    const r = run({});
    const g = Math.log((0.2 * 0.95) / (0.05 * 0.8));
    expect(r.slope).toBeCloseTo(Math.log(0.95 / 0.8) / g, 12);
    expect(r.highCut).toBeCloseTo(Math.log(0.9 / 0.05) / g, 12);
    expect(r.lowCut).toBeCloseTo(Math.log(0.95 / 0.1) / g, 12);
  });

  it('decides exactly when the likelihood ratio passes A or B', () => {
    for (let i = 0; i < 400; i++) {
      const p0 = 5 + Math.floor(rnd() * 40);
      const p1 = p0 + 5 + Math.floor(rnd() * 40);
      const alpha = 1 + Math.floor(rnd() * 20);
      const beta = 1 + Math.floor(rnd() * 20);
      const p = rnd();
      const items = Array.from({ length: 100 }, () => (rnd() < p ? 'D' : 'G')).join('');
      const r = run({ p0: String(p0), p1: String(p1), alpha: String(alpha), beta: String(beta), items });
      let ratio = 1;
      let want: string | null = null;
      let n = 0;
      while (n < 100 && !want) {
        ratio *= items[n++] === 'D' ? p1 / p0 : (100 - p1) / (100 - p0);
        if (ratio >= (100 - beta) / alpha) want = 'refuse';
        else if (ratio <= beta / (100 - alpha)) want = 'accept';
      }
      expect([r.decision, r.rows.length]).toEqual([want, n]);
    }
  });

  it('exact error rates: Wald’s bound holds, and simulated batches agree', () => {
    for (const e of SPRT_EXAMPLES) {
      const r = run(e.fields);
      const { p0, alpha, beta } = r.input;
      const miss = 1 - r.bad.refuse;
      expect(r.good.refuse + miss).toBeLessThanOrEqual(alpha + beta + 1e-9);
      expect(r.good.refuse).toBeLessThanOrEqual(alpha / (1 - beta) + 1e-9);
      expect(miss).toBeLessThanOrEqual(beta / (1 - alpha) + 1e-9);
      let refused = 0;
      let tested = 0;
      const runs = 20000;
      for (let k = 0; k < runs; k++) {
        let d = 0;
        for (let n = 1; ; n++) {
          if (rnd() < p0) d++;
          tested++;
          if (d >= r.highCut + r.slope * n) refused++;
          else if (d > r.slope * n - r.lowCut) continue;
          break;
        }
      }
      expect(Math.abs(refused / runs - r.good.refuse)).toBeLessThan(0.007);
      expect(Math.abs(tested / runs / r.good.mean - 1)).toBeLessThan(0.03);
    }
  });

  it('the fixed sample is the smallest that keeps both risks', () => {
    // Plain binomial sums over every cut for every smaller sample.
    const below = (n: number, c: number, p: number) => {
      let t = (1 - p) ** n;
      let s = 0;
      for (let k = 0; k < c; k++) {
        s += t;
        t *= ((n - k) / (k + 1)) * (p / (1 - p));
      }
      return s;
    };
    for (const [p0, p1, alpha, beta] of [[0.05, 0.2, 0.05, 0.1], [0.5, 0.75, 0.05, 0.05], [0.1, 0.4, 0.1, 0.1], [0.3, 0.5, 0.2, 0.05]] as const) {
      const v = { p0, p1, alpha, beta };
      const works = (n: number) => Array.from({ length: n + 1 }, (_, c) => c).find((c) => 1 - below(n, c, p0) <= alpha + 1e-12 && below(n, c, p1) <= beta + 1e-12);
      let n = 1;
      while (works(n) === undefined) n++;
      expect(sprtFixed(v)).toEqual({ n, refuseFrom: works(n) });
      // On average the sequential test needs fewer items.
      expect(sprtExact(v, p0).mean).toBeLessThan(n);
      expect(sprtExact(v, p1).mean).toBeLessThan(n);
      expect(sprtLines(v).slope).toBeGreaterThan(p0);
      expect(sprtLines(v).slope).toBeLessThan(p1);
    }
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<SprtFields>) => parseSprt({ ...base, ...t }).error;
    expect(bad({ p0: '0' })).toBe('The share in a good batch is from 0.1 to 95%.');
    expect(bad({ p1: '100' })).toBe('The share in a bad batch is at most 99%.');
    expect(bad({ p1: '9' })).toBe('The share in a bad batch must be at least 5 points higher than in a good one.');
    expect(bad({ alpha: '40' })).toBe('Each risk is from 1 to 30%.');
    expect(bad({ beta: '' })).toBe('Each risk is from 1 to 30%.');
    expect(bad({ items: ' ' })).toBe('Type the items in order: G for good, D for defective.');
    expect(bad({ items: 'GGX' })).toBe('"X" is neither G (good) nor D (defective).');
    expect(bad({ items: 'G'.repeat(121) })).toBe('Use at most 120 items.');
  });
});
