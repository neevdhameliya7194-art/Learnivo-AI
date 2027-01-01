import { describe, expect, it } from 'vitest';
import { RANDWALK_EXAMPLES, fmtRandWalk, parseRandWalk, randWalkChoose, randWalkPos, solveRandWalk } from '../src/randwalk';

const run = (n: string, p: string, k: string) => {
  const v = parseRandWalk(n, p, k);
  if (!v.values) throw new Error(v.error);
  return solveRandWalk(v.values);
};

describe('Simple random walk', () => {
  it('fair walk of 10 steps: P(+2) = C(10, 6)/2^10', () => {
    const r = run('10', '0.5', '2');
    expect(r.rights).toBe(6);
    expect(r.ways).toBe(210);
    expect(r.prob).toBeCloseTo(210 / 1024, 12);
    expect(r.mean).toBe(0);
    expect(r.variance).toBe(10);
    expect(r.back).toBeCloseTo(252 / 1024, 12);
    expect(r.atLeast).toBeCloseTo((210 + 120 + 45 + 10 + 1) / 1024, 12);
    expect(r.working).toBe('P(S = +2) = C(10, 6) × 0.5^6 × 0.5^4 = 210 × 0.0009766 = 0.2051');
    expect(r.answer).toBe('After 10 steps the walker is at +2 with probability 0.2051: it needs 6 steps right and 4 left, in any of 210 orders. On average it ends at 0, give or take 3.162 (the standard deviation), and its expected distance from the start is 2.461.');
  });

  it('textbook small cases', () => {
    expect(run('4', '0.5', '0').prob).toBeCloseTo(6 / 16, 12);
    expect(run('2', '0.5', '0').distance).toBeCloseTo(1, 12);
    expect(run('3', '1/3', '-1').prob).toBeCloseTo(3 * (1 / 3) * (2 / 3) ** 2, 12);
    const r = run('1', '0.5', '1');
    expect(r.answer).toBe('After 1 step the walker is at +1 with probability 0.5: it needs 1 step right and 0 left, which can happen in only one order. On average it ends at 0, give or take 1 (the standard deviation), and its expected distance from the start is 1.');
  });

  it('a biased walk drifts: mean n(p − q) and variance 4npq', () => {
    const r = run('30', '0.6', '6');
    expect(r.mean).toBeCloseTo(6, 12);
    expect(r.variance).toBeCloseTo(28.8, 12);
    expect(r.mode).toBe(6);
    expect(r.modes).toEqual([6]);
    expect(run('9', '0.5', '1').modes).toEqual([-1, 1]);
    expect(run('10', '0.5', '0').modes).toEqual([0]);
    // (n + 1)p a whole number: two neighbouring positions tie in a biased walk too.
    expect(run('4', '0.6', '0').modes).toEqual([0, 2]);
    expect(r.answer).toBe('After 30 steps the walker is at +6 with probability 0.1474: it needs 18 steps right and 12 left, in any of 86493225 orders. On average it ends at 6, give or take 5.367 (the standard deviation), and its expected distance from the start is 6.715.');
  });

  it('positions of the wrong parity or too far away have probability 0', () => {
    const odd = run('9', '0.5', '2');
    expect([odd.reachable, odd.prob, odd.rights, odd.back]).toEqual([false, 0, null, 0]);
    expect(odd.working).toBe('(9 + 2)/2 is not a whole number, so P(S = +2) = 0');
    expect(odd.answer).toBe('After 9 steps the walker cannot be at +2: an odd number of steps always ends on an odd position. On average it ends at 0, give or take 3 (the standard deviation), and its expected distance from the start is 2.461.');
    expect(run('10', '0.5', '-3').answer).toContain('cannot be at −3: an even number of steps always ends on an even position.');
    expect(run('10', '0.5', '-3').working).toBe('(10 + (−3))/2 is not a whole number, so P(S = −3) = 0');
    const far = run('5', '1/3', '-9');
    expect(far.answer).toBe('After 5 steps the walker cannot be at −9: that is more than 5 steps from the start. On average it ends at −1.667, give or take 2.108 (the standard deviation), and its expected distance from the start is 2.284.');
    expect(far.working).toBe('|−9| is more than 5, so P(S = −9) = 0');
    expect(far.atLeast).toBeCloseTo(1, 12);
  });

  it('agrees with listing every one of the 2^n paths', () => {
    for (const [n, p] of [[1, 0.5], [4, 0.5], [7, 0.3], [10, 0.62], [12, 0.5], [11, 0.9]] as const) {
      const brute = new Map<number, number>();
      for (let mask = 0; mask < 2 ** n; mask++) {
        let pos = 0;
        let pr = 1;
        for (let i = 0; i < n; i++) {
          const right = (mask >> i) & 1;
          pos += right ? 1 : -1;
          pr *= right ? p : 1 - p;
        }
        brute.set(pos, (brute.get(pos) ?? 0) + pr);
      }
      const r = run(String(n), String(p), '0');
      expect(r.points.map((x) => x.k)).toEqual([...brute.keys()].sort((a, b) => a - b));
      let mean = 0;
      let second = 0;
      let dist = 0;
      for (const x of r.points) {
        expect(x.prob).toBeCloseTo(brute.get(x.k)!, 12);
        mean += x.k * x.prob;
        second += x.k * x.k * x.prob;
        dist += Math.abs(x.k) * x.prob;
      }
      expect(r.points.reduce((s, x) => s + x.prob, 0)).toBeCloseTo(1, 12);
      expect(r.mean).toBeCloseTo(mean, 10);
      expect(r.variance).toBeCloseTo(second - mean * mean, 10);
      expect(r.distance).toBeCloseTo(dist, 12);
      expect(r.sd).toBeCloseTo(Math.sqrt(second - mean * mean), 10);
    }
  });

  it('a fair walk is symmetric and the longest walk stays exact', () => {
    const r = run('50', '0.5', '0');
    for (const x of r.points) expect(x.prob).toBeCloseTo(r.points.find((y) => y.k === -x.k)!.prob, 14);
    expect(r.ways).toBe(126410606437752);
    expect(randWalkChoose(50, 25)).toBe(126410606437752);
    expect(randWalkChoose(5, 6)).toBe(0);
    expect(r.working).toBe('P(S = 0) = C(50, 25) × 0.5^25 × 0.5^25 = 126410606437752 × 8.882 × 10^−16 = 0.1123');
    // Pascal's rule on every entry the lab can use.
    for (let n = 2; n <= 50; n++) for (let k = 1; k < n; k++) expect(randWalkChoose(n, k)).toBe(randWalkChoose(n - 1, k - 1) + randWalkChoose(n - 1, k));
  });

  it('formats numbers and positions', () => {
    expect(fmtRandWalk(0)).toBe('0');
    expect(fmtRandWalk(-1.66667)).toBe('−1.667');
    expect(fmtRandWalk(9.5367e-7)).toBe('9.537 × 10^−7');
    expect([randWalkPos(3), randWalkPos(0), randWalkPos(-4)]).toEqual(['+3', '0', '−4']);
  });

  it('examples parse and mistakes are explained', () => {
    for (const e of RANDWALK_EXAMPLES) expect(parseRandWalk(e.steps, e.p, e.target).values).toBeDefined();
    expect(parseRandWalk('10', '0.5', '−2').values).toEqual({ steps: 10, p: 0.5, target: -2 });
    expect(parseRandWalk('0', '0.5', '2').error).toBe('The number of steps is a whole number from 1 to 50.');
    expect(parseRandWalk('51', '0.5', '2').error).toBe('The number of steps is a whole number from 1 to 50.');
    expect(parseRandWalk('2.5', '0.5', '2').error).toBe('The number of steps is a whole number from 1 to 50.');
    expect(parseRandWalk('10', '1', '2').error).toBe('The chance of a step right is between 0 and 1, such as 0.5 or 1/3 (not 0 or 1 itself).');
    expect(parseRandWalk('10', 'half', '2').error).toBe('The chance of a step right is between 0 and 1, such as 0.5 or 1/3 (not 0 or 1 itself).');
    expect(parseRandWalk('10', '0.5', '1.5').error).toBe('The position to ask about is a whole number from −50 to 50.');
    expect(parseRandWalk('10', '0.5', '60').error).toBe('The position to ask about is a whole number from −50 to 50.');
  });
});
