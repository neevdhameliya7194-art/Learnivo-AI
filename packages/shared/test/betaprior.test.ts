import { describe, expect, it } from 'vitest';
import { betaPriorDensity, betaPriorQuantile, parseBetaPrior, solveBetaPrior } from '../src/betaprior';

const base = { a: '2', b: '2', data: '7/10', level: '95', mark: '0.5' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseBetaPrior({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveBetaPrior(p.values);
};
const error = (f: Partial<typeof base>) => parseBetaPrior({ ...base, ...f }).error;

describe('Bayesian updating with a beta prior', () => {
  it('by hand: Beta(2, 2) and 7 of 10 give Beta(9, 5)', () => {
    const r = run();
    const end = r.frames.at(-1)!;
    expect([end.a, end.b]).toEqual([9, 5]);
    expect(end.mean).toBeCloseTo(9 / 14, 12);
    expect(r.lines[5]).toBe('Peak of the curve: (a − 1) ÷ (a + b − 2) = 0.6667.');
    expect(r.priorWeight).toBeCloseTo(4 / 14, 12);
    expect(end.mean).toBeCloseTo(r.priorWeight * 0.5 + (1 - r.priorWeight) * 0.7, 12);
  });

  it('whole numbers: the chance above a value is a binomial sum', () => {
    const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k);
    for (const [a, b] of [[1, 1], [3, 4], [9, 5], [12, 2]] as const)
      for (const x of [0.1, 0.5, 0.83]) {
        // P(p > x) for Beta(a, b) = P(at most a − 1 successes in a + b − 1 trials with chance x).
        let sum = 0;
        for (let k = 0; k < a; k++) sum += choose(a + b - 1, k) * x ** k * (1 - x) ** (a + b - 1 - k);
        const r = solveBetaPrior({ a, b, batches: [{ hits: 0, trials: 1 }], level: 90, mark: x });
        expect(r.frames[0]!.above).toBeCloseTo(sum, 10);
      }
  });

  it('prior times likelihood on a fine grid gives the same mean, interval and curve', () => {
    for (const f of [{ a: '2', b: '5', data: '3/12' }, { a: '1.5', b: '1', data: '20/25, 4/9' }, { a: '30', b: '10', data: '1/8', level: '80' }]) {
      const r = run(f);
      const end = r.frames.at(-1)!;
      const N = 200000;
      const { a, b } = r.input;
      const w = Array.from({ length: N }, (_, i) => {
        const p = (i + 0.5) / N;
        return p ** (a - 1) * (1 - p) ** (b - 1) * p ** r.hits * (1 - p) ** (r.trials - r.hits);
      });
      const total = w.reduce((x, y) => x + y, 0);
      expect(w.reduce((x, y, i) => x + (y * (i + 0.5)) / N, 0) / total).toBeCloseTo(end.mean, 6);
      const tail = (1 - r.input.level / 100) / 2;
      let run2 = 0;
      let low = 0;
      let high = 0;
      w.forEach((y, i) => {
        run2 += y / total;
        if (run2 < tail) low = (i + 1) / N;
        if (run2 < 1 - tail) high = (i + 1) / N;
      });
      expect(low).toBeCloseTo(end.low, 4);
      expect(high).toBeCloseTo(end.high, 4);
      const k = Math.floor(end.mean * N);
      expect((w[k]! / total) * N).toBeCloseTo(betaPriorDensity((k + 0.5) / N, end.a, end.b), 5);
    }
  });

  it('batches in any order, or all at once, end in the same place', () => {
    const ends = ['3/5, 0/4, 9/11', '9/11 3/5 0/4', '12/20'].map((data) => run({ data }).frames.at(-1)!);
    for (const e of ends) expect([e.a, e.b, e.low, e.high]).toEqual([14, 10, ends[0]!.low, ends[0]!.high]);
  });

  it('a flat prior, large numbers and the extremes', () => {
    const flat = run({ a: '1', b: '1', data: '0/3' });
    expect(flat.frames[0]!.low).toBeCloseTo(0.025, 10);
    // Rule of succession.
    expect(flat.frames.at(-1)!.mean).toBeCloseTo(1 / 5, 12);
    expect(flat.lines[5]).toBe('The curve has no single peak inside 0 to 1.');
    // With much data the interval is close to the normal one.
    const big = run({ a: '1', b: '1', data: '600/1000 600/1000 600/1000 600/1000' }).frames.at(-1)!;
    expect(big.high - big.low).toBeCloseTo(2 * 1.96 * Math.sqrt(0.24 / 4000), 4);
    expect(betaPriorQuantile(0.5, 0.5, 0.5)).toBeCloseTo(0.5, 10);
    expect(betaPriorQuantile(0.25, 0.5, 0.5)).toBeCloseTo(Math.sin(Math.PI / 8) ** 2, 10);
  });

  it('mistakes', () => {
    expect(error({ a: '0' })).toBe('The prior numbers a and b must be 0.5 to 1000.');
    expect(error({ level: '100' })).toBe('The credible level must be 50 to 99.9%.');
    expect(error({ mark: '1' })).toBe('Compare p with a value between 0 and 1, such as 0.5.');
    expect(error({ data: '' })).toBe('Write the results as successes/trials, such as 7/10, 12/20.');
    expect(error({ data: '7' })).toBe('"7" is not a batch. Write successes/trials, such as 7/10.');
    expect(error({ data: '7/0' })).toBe('A batch has 1 to 1000 trials.');
    expect(error({ data: '8/7' })).toBe('8/7 has more successes than trials.');
    expect(error({ data: '1/2 '.repeat(9) })).toBe('Use at most 8 batches.');
  });
});
