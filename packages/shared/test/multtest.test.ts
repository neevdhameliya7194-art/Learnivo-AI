import { describe, expect, it } from 'vitest';
import { MULTTEST_EXAMPLES, MULTTEST_METHODS, parseMultTest, solveMultTest } from '../src/multtest';

let seed = 77;
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

describe('Many tests at once', () => {
  it('the 15 p-values of the Benjamini–Hochberg paper: 3 by Bonferroni, 4 by their method', () => {
    const p = [0.0001, 0.0004, 0.0019, 0.0095, 0.0201, 0.0278, 0.0298, 0.0344, 0.0459, 0.324, 0.4262, 0.5719, 0.6528, 0.759, 1];
    const r = solveMultTest({ p, alpha: 5 });
    expect(r.count).toEqual({ none: 9, bonferroni: 3, holm: 3, bh: 4 });
  });

  it('chance of a false alarm in twenty useless tests', () => {
    expect(solveMultTest({ p: Array(20).fill(0.5), alpha: 5 }).anyFalse).toBeCloseTo(0.6415, 4);
  });

  it('Holm agrees with the closed test of every group, and nothing breaks the order of the methods', () => {
    for (let t = 0; t < 250; t++) {
      const m = 2 + Math.floor(rnd() * 6);
      const p = Array.from({ length: m }, () => Math.round(rnd() ** 4 * 1000) / 1000);
      const a = [0.01, 0.05, 0.1][t % 3]!;
      const r = solveMultTest({ p, alpha: a * 100 });
      for (const row of r.rows) {
        // Closed testing: test i falls when Bonferroni rejects every group of tests that holds it.
        let all = true;
        for (let g = 1; g < 1 << m; g++) {
          if (!(g & (1 << (row.test - 1)))) continue;
          const group = p.filter((_, i) => g & (1 << i));
          if (Math.min(...group) * group.length > a * (1 + 1e-12)) all = false;
        }
        expect(row.reject.holm).toBe(all);
        // BH straight from its definition, by counting: some line at or above this p is met.
        const bh = p.some((q) => q >= row.p && q * m <= p.filter((v) => v <= q).length * a * (1 + 1e-12));
        expect(row.reject.bh).toBe(bh);
        // Adjusted p-values give the same decisions.
        for (const { id } of MULTTEST_METHODS) expect(row.adjusted[id] <= a * (1 + 1e-12)).toBe(row.reject[id]);
        expect(!row.reject.bonferroni || row.reject.holm).toBe(true);
        expect(!row.reject.holm || row.reject.bh).toBe(true);
        expect(!row.reject.bh || row.reject.none).toBe(true);
      }
    }
  });

  it('keeps its promise in a simulation of independent useless tests', () => {
    let state = 2027;
    const u = () => {
      state = (state + 0x6d2b79f5) | 0;
      let z = Math.imul(state ^ (state >>> 15), 1 | state);
      z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };
    const runs = 20000;
    let plain = 0;
    let holm = 0;
    for (let i = 0; i < runs; i++) {
      const { count } = solveMultTest({ p: Array.from({ length: 10 }, u), alpha: 5 });
      if (count.none) plain++;
      if (count.holm) holm++;
    }
    expect(Math.abs(plain / runs - (1 - 0.95 ** 10))).toBeLessThan(0.012);
    expect(Math.abs(holm / runs - (1 - (1 - 0.005) ** 10))).toBeLessThan(0.006);
  });

  it('counts a p-value exactly on the line, and sorts by size with the test numbers kept', () => {
    const r = solveMultTest({ p: [0.5, 0.005, ...Array(8).fill(0.9)], alpha: 5 });
    expect(r.rows[0]).toMatchObject({ test: 2, reject: { bonferroni: true, holm: true, bh: true } });
    expect(r.rows[1]!.test).toBe(1);
  });

  it('examples work and mistakes are explained', () => {
    for (const e of MULTTEST_EXAMPLES) expect(parseMultTest(e.fields).error).toBeUndefined();
    expect(parseMultTest({ p: '0.1', alpha: '5' }).error).toBe('Type 2 to 15 p-values with spaces between, such as 0.01 0.04 0.3.');
    expect(parseMultTest({ p: '0.1 1.2', alpha: '5' }).error).toBe('"1.2" is not a p-value. It must be from 0 to 1.');
    expect(parseMultTest({ p: '0.1 0.2', alpha: '' }).error).toBe('The significance level is 0.1 to 20 percent.');
  });
});
