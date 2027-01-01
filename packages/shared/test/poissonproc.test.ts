import { describe, expect, it } from 'vitest';
import { parsePoissonProc, poissonCdf, poissonPmf, poissonProcShow, poissonSample, solvePoissonProc } from '../src/poissonproc';

const run = (...a: Parameters<typeof parsePoissonProc>) => {
  const p = parsePoissonProc(...a);
  if (!p.values) throw new Error(p.error);
  return solvePoissonProc(p.values);
};

const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));

describe('Poisson process', () => {
  it('counts in an interval: 2 calls per minute over 2 minutes', () => {
    const r = run('2', '2', '3', '1', '7');
    expect(r.mean).toBe(4);
    expect(r.pmf).toBeCloseTo((Math.exp(-4) * 64) / 6, 12);
    expect(r.cdf).toBeCloseTo(Math.exp(-4) * (1 + 4 + 8 + 64 / 6), 12);
    expect(r.none).toBeCloseTo(Math.exp(-4), 12);
    expect(r.waitK).toBe(1.5);
    expect(r.answer).toBe('N(2) ~ Poisson(λt = 4): P(N = 3) = 0.1954 and P(N ≤ 3) = 0.4335; the 3rd event comes by t with probability 0.7619 (mean wait 1.5).');
  });

  it('P(S_k ≤ t) from the counts equals the Erlang density integrated', () => {
    for (const [rate, t, k] of [[1.5, 2, 1], [0.8, 5, 3], [3, 1.2, 5], [10, 1, 12]] as const) {
      const r = solvePoissonProc({ rate, t, k, p: 1, seed: 1 });
      const n = 20000;
      let s = 0;
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) * t) / n;
        s += ((rate ** k * x ** (k - 1) * Math.exp(-rate * x)) / fact(k - 1)) * (t / n);
      }
      expect(r.atLeast).toBeCloseTo(s, 6);
    }
  });

  it('pmf matches the direct formula and sums to 1; far tails keep their digits', () => {
    for (const mu of [0.3, 1, 4.5, 20]) {
      for (let k = 0; k <= 12; k++) expect(poissonPmf(mu, k)).toBeCloseTo((Math.exp(-mu) * mu ** k) / fact(k), 12);
      expect(poissonCdf(mu, 200)).toBeCloseTo(1, 12);
    }
    const tail = solvePoissonProc({ rate: 1, t: 1, k: 15, p: 1, seed: 1 });
    expect(tail.atLeast / poissonPmf(1, 15)).toBeGreaterThan(1);
    expect(tail.atLeast / poissonPmf(1, 15)).toBeLessThan(1.07);
    expect(solvePoissonProc({ rate: 2, t: 250, k: 0, p: 1, seed: 1 }).atLeast).toBe(1);
  });

  it('sample paths: fixed by the seed, and their counts average λt', () => {
    const a = poissonSample(3, 10, 42, 300);
    expect(poissonSample(3, 10, 42, 300)).toEqual(a);
    expect(a.times.every((x, i) => x > 0 && x <= 10 && (i === 0 || x > a.times[i - 1]!))).toBe(true);
    let total = 0;
    let sq = 0;
    const runs = 3000;
    for (let s = 1; s <= runs; s++) {
      const c = poissonSample(3, 2, s * 7919, 0).count;
      total += c;
      sq += c * c;
    }
    const m = total / runs;
    expect(Math.abs(m - 6)).toBeLessThan(0.2);
    expect(Math.abs(sq / runs - m * m - 6)).toBeLessThan(0.6);
  });

  it('thinning keeps a Poisson process with rate pλ', () => {
    const r = run('6', '1', '2', '0.25', '3');
    expect(r.thinRate).toBe(1.5);
    expect(r.thinPmf).toBeCloseTo((Math.exp(-1.5) * 2.25) / 2, 12);
    expect(r.bars.some((b) => b.k === 2)).toBe(true);
    expect(poissonProcShow(0.00001234)).toBe('1.234×10^−5');
    expect(poissonProcShow(-2.5)).toBe('−2.5');
  });

  it('gives a friendly message for each mistake', () => {
    expect(parsePoissonProc('0', '2', '3', '1', '7').error).toBe('The rate λ must be more than 0 and at most 1000 events per unit time.');
    expect(parsePoissonProc('2', '', '3', '1', '7').error).toBe('The time t must be more than 0 and at most 1000.');
    expect(parsePoissonProc('100', '10', '3', '1', '7').error).toBe('λt = 1000 is too large; keep λt at most 500.');
    expect(parsePoissonProc('2', '2', '2.5', '1', '7').error).toBe('k is a whole number from 0 to 1000.');
    expect(parsePoissonProc('2', '2', '3', '1.5', '7').error).toBe('The keep probability p must be more than 0 and at most 1.');
    expect(parsePoissonProc('2', '2', '3', '1', '0').error).toBe('The seed is a whole number from 1 to 99999.');
    expect(parsePoissonProc('2', '2', '3', '', '7').values?.p).toBe(1);
  });
});
