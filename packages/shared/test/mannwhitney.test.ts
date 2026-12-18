import { describe, expect, it } from 'vitest';
import { fmtMann, mannCounts, parseMann, solveMann } from '../src/mannwhitney';

const run = (...a: Parameters<typeof parseMann>) => {
  const p = parseMann(...a);
  if (!p.values) throw new Error(p.error);
  return solveMann(p.values);
};

/** U_A by counting pairs: each (a, b) with a > b scores 1, a tie scores ½. */
const pairU = (a: number[], b: number[]) => a.reduce((s, x) => s + b.reduce((t, y) => t + (x > y ? 1 : x === y ? 0.5 : 0), 0), 0);

/** Exact two-sided p by listing every way to choose which pooled positions are A. */
function bruteP(nA: number, nB: number, u: number) {
  const N = nA + nB;
  let total = 0;
  let tail = 0;
  for (let mask = 0; mask < 1 << N; mask++) {
    let bits = 0;
    for (let k = 0; k < N; k++) if (mask & (1 << k)) bits++;
    if (bits !== nA) continue;
    total++;
    let uA = 0;
    let bSeen = 0;
    for (let k = 0; k < N; k++) {
      if (mask & (1 << k)) uA += bSeen;
      else bSeen++;
    }
    if (Math.min(uA, nA * nB - uA) <= u) tail++;
  }
  // P(min(U_A, U_B) ≤ u) equals 2·P(U_A ≤ u) when u < mean.
  return Math.min(1, tail / total);
}

describe('Mann–Whitney U test', () => {
  it('ranks the textbook example and finds U', () => {
    const r = run('19 22 16 29 24', '20 11 17 12', '0.05');
    expect(r.pooled.map((p) => `${p.value}${p.group}${p.rank}`).join(' ')).toBe('11B1 12B2 16A3 17B4 19A5 20B6 22A7 24A8 29A9');
    expect([r.rA, r.rB, r.uA, r.uB, r.u]).toEqual([32, 13, 17, 3, 3]);
    expect(r.pExact).toBeCloseTo(14 / 126, 12);
    expect(r.answer).toBe('U = 3 (U_A = 17, U_B = 3), z = 1.592, exact p = 0.1111 ≥ α = 0.05: no significant difference between the samples.');
  });

  it('averages tied ranks and applies the tie correction', () => {
    const r = run('7 3 6 2 4 3 5 5', '3 5 6 4 6 5 7 5', '0.05');
    expect(r.pooled.filter((p) => p.value === 3).map((p) => p.rank)).toEqual([3, 3, 3]);
    expect(r.pooled.filter((p) => p.value === 5).map((p) => p.rank)).toEqual([9, 9, 9, 9, 9]);
    expect(r.ties).toEqual([3, 2, 5, 3, 2]);
    const tie = [3, 2, 5, 3, 2].reduce((s, t) => s + t ** 3 - t, 0);
    expect(r.sd).toBeCloseTo(Math.sqrt((64 / 12) * (17 - tie / (16 * 15))), 12);
    expect(r.pExact).toBeNull();
    expect(r.answer).toBe('U = 23 (U_A = 23, U_B = 41), z = 0.913, p ≈ 0.3612 (normal approximation with tie correction) ≥ α = 0.05: no significant difference between the samples.');
  });

  it('agrees with pair counting and with brute-force exact p on random samples', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 60; t++) {
      const nA = 2 + Math.floor(rnd() * 6);
      const nB = 2 + Math.floor(rnd() * 6);
      const pool = Array.from({ length: 40 }, (_, i) => i).sort(() => rnd() - 0.5);
      const a = pool.slice(0, nA);
      const b = pool.slice(nA, nA + nB);
      const r = solveMann({ a, b, alpha: 0.05 });
      expect(r.uA).toBe(pairU(a, b));
      expect(r.uA + r.uB).toBe(nA * nB);
      expect(r.rA + r.rB).toBe(((nA + nB) * (nA + nB + 1)) / 2);
      expect(r.pExact).toBeCloseTo(r.u < r.mean ? bruteP(nA, nB, r.u) : 1, 10);
      // with ties, pair counting still gives U_A
      const tied = solveMann({ a: a.map((v) => Math.floor(v / 4)), b: b.map((v) => Math.floor(v / 4)), alpha: 0.05 });
      expect(tied.uA).toBe(pairU(a.map((v) => Math.floor(v / 4)), b.map((v) => Math.floor(v / 4))));
    }
  });

  it('counts the U distribution: symmetric and summing to C(N, nA)', () => {
    const c = mannCounts(4, 5);
    expect(c.length).toBe(21);
    expect(c.reduce((s, v) => s + v, 0)).toBe(126);
    expect(c).toEqual([...c].reverse());
    expect(c.slice(0, 4)).toEqual([1, 1, 2, 3]);
  });

  it('uses the normal approximation for big samples and says which way they differ', () => {
    const r = run('85 90 78 92 88 76 95 89 84 91 87 93 80', '72 75 81 70 79 74 83 77 71 82 73 78 76', '0.01');
    expect(r.pExact).toBeNull();
    expect(r.answer).toBe('U = 14 (U_A = 155, U_B = 14), z = 3.591, p ≈ 0.0003294 (normal approximation with tie correction) < α = 0.01: reject H0; sample A tends to be larger.');
    const s = run('1.2 1.5 1.1 1.9 1.4 1.3', '2.1 1.8 2.4 1.7 2.2 2.0', '0.05');
    expect(s.answer).toBe('U = 2 (U_A = 2, U_B = 34), z = 2.482, exact p = 0.008658 < α = 0.05: reject H0; sample B tends to be larger.');
    expect(fmtMann(-1.5)).toBe('−1.5');
  });

  it('explains every mistake', () => {
    const e = (...a: Parameters<typeof parseMann>) => parseMann(...a).error;
    expect(e('1 x 3', '4 5', '0.05')).toBe('"x" in sample A is not a number.');
    expect(e('1 2 3', '4 ?', '0.05')).toBe('"?" in sample B is not a number.');
    expect(e('1', '4 5', '0.05')).toBe('Sample A needs at least 2 values.');
    expect(e('1 2', '', '0.05')).toBe('Sample B needs at least 2 values.');
    expect(e(Array.from({ length: 31 }, (_, i) => i).join(' '), '4 5', '0.05')).toBe('Sample A can have at most 30 values.');
    expect(e('1 2', '4 5', '5')).toBe('The significance level α is a decimal between 0 and 0.5, such as 0.05.');
    expect(e('1 2', '4 5', '0.7')).toBe('The significance level α is a decimal between 0 and 0.5, such as 0.05.');
    expect(e('3 3', '3 3 3', '0.05')).toBe('Every value is the same, so there is nothing to rank.');
    expect(parseMann('−1, 2; 3', '4 5', '.1').values).toEqual({ a: [-1, 2, 3], b: [4, 5], alpha: 0.1 });
  });
});
