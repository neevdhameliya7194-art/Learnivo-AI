import { describe, expect, it } from 'vitest';
import { parseStrat, solveStrat, STRAT_EXAMPLES, stratNeyman, stratProportional, stratSe, type Stratum } from '../src/stratsamp';

const run = (rows: string, n: string) => {
  const p = parseStrat(rows, n);
  if (!p.values) throw new Error(p.error);
  return solveStrat(p.values);
};
/** Every way to share n between the groups with at least 1 each. */
const shares = (strata: Stratum[], n: number): number[][] =>
  strata.length === 1 ? (n >= 1 && n <= strata[0]!.size ? [[n]] : []) : Array.from({ length: Math.min(n, strata[0]!.size) }, (_, i) => i + 1).flatMap((k) => shares(strata.slice(1), n - k).map((s) => [k, ...s]));

describe('stratified sampling', () => {
  it('textbook shares: N·S = 6000, 6000, 4000', () => {
    const r = run(STRAT_EXAMPLES[0]!.rows, '100');
    expect(r.proportional).toEqual([60, 30, 10]);
    expect(r.neyman.reduce((a, b) => a + b, 0)).toBe(100);
    // 100 × 6 ÷ 16 = 37.5, 37.5, 25
    expect([...r.neyman].sort()).toEqual([25, 37, 38]);
    expect(r.mean).toBe(54);
    expect(r.seNeyman).toBeLessThan(r.seProportional);
    expect(r.seProportional).toBeLessThan(r.seSimple);
  });

  it('with the same spread everywhere, both rules agree', () => {
    const r = run(STRAT_EXAMPLES[1]!.rows, '50');
    expect(r.neyman).toEqual([25, 15, 10]);
    expect(r.proportional).toEqual([25, 15, 10]);
    expect(r.answer).toBe('Take 25 from Year 1, 15 from Year 2 and 10 from Year 3. Shares by size are the same here. The standard error is 1.654, against 1.972 for a plain random sample.');
  });

  it('groups that are alike gain nothing', () => {
    const r = run(STRAT_EXAMPLES[2]!.rows, '40');
    expect(Math.abs(r.seSimple / r.seNeyman - 1)).toBeLessThan(0.002);
  });

  it('is the best of all whole shares on 120 random populations', () => {
    let seed = 11;
    const rnd = (lo: number, hi: number) => lo + ((seed = (seed * 48271) % 2147483647) % (hi - lo + 1));
    for (let k = 0; k < 120; k++) {
      const strata = Array.from({ length: rnd(2, 4) }, (_, i) => ({ name: `g${i}`, size: rnd(2, 12), mean: 0, sd: rnd(1, 9) }));
      const n = rnd(strata.length, Math.min(14, strata.reduce((a, s) => a + s.size, 0) - 1));
      const [ney, prop] = [stratNeyman({ strata, n }), stratProportional({ strata, n })];
      const every = shares(strata, n);
      expect(every).toContainEqual(prop);
      expect(stratSe(strata, ney)).toBeCloseTo(Math.min(...every.map((s) => stratSe(strata, s))), 10);
    }
  });

  it('standard errors match every possible sample of a tiny population', () => {
    const groups = [[1, 3, 8], [10, 12, 17, 21]];
    const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    const sd = (v: number[]) => Math.sqrt(v.reduce((a, x) => a + (x - avg(v)) ** 2, 0) / (v.length - 1));
    const spread = (v: number[]) => Math.sqrt(avg(v.map((x) => (x - avg(v)) ** 2)));
    const pickK = (v: number[], k: number): number[][] => (k === 0 ? [[]] : v.flatMap((x, i) => pickK(v.slice(i + 1), k - 1).map((s) => [x, ...s])));
    const strata = groups.map((g, i) => ({ name: `g${i}`, size: g.length, mean: avg(g), sd: sd(g) }));
    const r = solveStrat({ strata, n: 4 });
    const [p, q] = r.neyman as [number, number];
    const est = pickK(groups[0]!, p).flatMap((x) => pickK(groups[1]!, q).map((y) => (3 * avg(x) + 4 * avg(y)) / 7));
    expect(r.seNeyman).toBeCloseTo(spread(est), 10);
    expect(r.seSimple).toBeCloseTo(spread(pickK(groups.flat(), 4).map(avg)), 10);
    // The equal random sample is the smallest that is at least as good.
    const s2 = sd(groups.flat()) ** 2;
    const se = (n: number) => Math.sqrt((1 - n / 7) * (s2 / n));
    expect(se(r.equal)).toBeLessThanOrEqual(r.seNeyman + 1e-9);
    expect(se(r.equal - 1)).toBeGreaterThan(r.seNeyman);
  });

  it('clear mistakes', () => {
    const [a, b] = ['A, 10, 5, 2', 'B, 20, 6, 3'];
    const bad = (rows: string, n = '5') => parseStrat(rows, n).error;
    expect(bad(a)).toBe('Write 2 to 6 groups, one on each line.');
    expect(bad(`${a}\nB, 20, 6`)).toBe('Line 2: write name, size, mean, spread, such as Hostel, 300, 70, 20.');
    expect(bad(`${a}\nA very long name here, 20, 6, 1`)).toBe('Line 2: a name has at most 14 characters.');
    expect(bad(`${a}\n${a}`)).toBe('The name A is used twice.');
    expect(bad(`${a}\nB, 1, 6, 3`)).toBe('Line 2: the size is a whole number from 2 to 1000000.');
    expect(bad(`${a}\nB, 20, x, 3`)).toBe('Line 2: the mean is a number up to 1000000.');
    expect(bad(`${a}\nB, 20, 6, -3`)).toBe('Line 2: the spread is a number from 0 to 1000000.');
    expect(bad('A, 10, 5, 0\nB, 20, 6, 0')).toBe('At least one group needs a spread above 0.');
    expect(bad(`${a}\n${b}`, '30')).toBe('The sample is a whole number from 2 (one for each group) to 29.');
  });
});
