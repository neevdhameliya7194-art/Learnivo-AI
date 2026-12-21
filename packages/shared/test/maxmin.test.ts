import { describe, expect, it } from 'vitest';
import { jainIndex, parseMaxMin, solveMaxMin } from '../src/maxmin';

const run = (...a: Parameters<typeof parseMaxMin>) => {
  const p = parseMaxMin(...a);
  if (!p.values) throw new Error(p.error);
  return solveMaxMin(p.values);
};

/** Water level L with Σ min(d, w L) = C, by bisection: an independent way to the same shares. */
function byLevel(c: number, d: number[], w: number[]): number[] {
  if (d.reduce((a, b) => a + b, 0) <= c) return [...d];
  let lo = 0;
  let hi = Math.max(...d.map((x, i) => x / w[i]!)) + 1;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    const s = d.reduce((a, x, i) => a + Math.min(x, w[i]! * mid), 0);
    if (s > c) hi = mid;
    else lo = mid;
  }
  return d.map((x, i) => Math.min(x, w[i]! * lo));
}

describe('Max-min fair sharing', () => {
  it('textbook: capacity 10, demands 2, 2.6, 4, 5 give 2, 2.6, 2.7, 2.7 in three rounds', () => {
    const r = run('10', '2, 2.6, 4, 5', '', false);
    expect(r.alloc[0]).toBeCloseTo(2, 12);
    expect(r.alloc[1]).toBeCloseTo(2.6, 12);
    expect(r.alloc[2]).toBeCloseTo(2.7, 12);
    expect(r.alloc[3]).toBeCloseTo(2.7, 12);
    expect(r.rounds.map((x) => x.unit)).toEqual([2.5, 8 / 3, 2.7].map((u) => expect.closeTo(u, 12)));
    expect(r.level).toBeCloseTo(2.7, 12);
    expect(r.answer).toBe('Max-min fair shares of 10: A 2, B 2.6, C 2.7, D 2.7, after 3 rounds of filling.');
    expect(r.lines[1]).toBe('Round 1: 10 left over 4 flows gives a fair share of 2.5 each. Fully served: A (demand 2 ≤ 2.5); 8 is left.');
  });

  it('textbook weighted: capacity 16, demands 4, 2, 10, 4 with weights 2.5, 4, 0.5, 1 give 4, 2, 6, 4', () => {
    const r = run('16', '4 2 10 4', '2.5, 4, 0.5, 1', true);
    expect(r.alloc).toEqual([4, 2, 6, 4].map((x) => expect.closeTo(x, 12)));
    expect(r.rounds.length).toBe(3);
    expect(r.rounds[0]!.unit).toBe(2);
    expect(r.rounds[0]!.satisfied).toEqual([0, 1]);
    expect(r.rounds[1]!.satisfied).toEqual([3]);
    expect(r.rounds[2]!.capped).toEqual([2]);
  });

  it('when everything fits each flow gets its demand and the rest stays idle', () => {
    const r = run('20', '3, 5, 4', '', false);
    expect(r.alloc).toEqual([3, 5, 4]);
    expect(r.level).toBeNull();
    expect(r.unused).toBe(8);
    expect(r.answer).toBe('All 3 demands fit in 20: A 3, B 5, C 4.');
  });

  it('matches the water-level bisection and has the max-min property on random inputs', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 8);
      const d = Array.from({ length: n }, () => Number((0.5 + rnd() * 20).toFixed(2)));
      const weighted = t % 2 === 1;
      const w = Array.from({ length: n }, () => (weighted ? Number((0.2 + rnd() * 4).toFixed(2)) : 1));
      const c = Number((1 + rnd() * 60).toFixed(1));
      const r = run(String(c), d.join(','), w.join(','), weighted);
      const ref = byLevel(c, d, w);
      r.alloc.forEach((x, i) => expect(x).toBeCloseTo(ref[i]!, 6));
      expect(r.used).toBeCloseTo(Math.min(c, d.reduce((a, b) => a + b, 0)), 6);
      // No flow above its demand; every unsatisfied flow has the largest share per weight.
      const top = Math.max(...r.alloc.map((x, i) => x / w[i]!));
      r.alloc.forEach((x, i) => {
        expect(x).toBeLessThanOrEqual(d[i]! + 1e-9);
        if (x < d[i]! - 1e-9) expect(x / w[i]!).toBeCloseTo(top, 6);
      });
      expect(r.jain).toBeLessThanOrEqual(1 + 1e-12);
      expect(r.jain).toBeGreaterThanOrEqual(1 / n - 1e-12);
    }
  });

  it("Jain's index is 1 for equal shares and 1/n when one flow takes everything", () => {
    expect(jainIndex([3, 3, 3])).toBe(1);
    expect(jainIndex([5, 0, 0, 0])).toBe(0.25);
    expect(jainIndex([1, 2])).toBeCloseTo(0.9, 12);
  });

  it('clear mistakes', () => {
    expect(parseMaxMin('', '1,2', '', false).error).toBe('Enter the link capacity as a number.');
    expect(parseMaxMin('0', '1,2', '', false).error).toBe('Keep the link capacity above 0 and at most 1000000.');
    expect(parseMaxMin('10', ' ', '', false).error).toBe('Enter the demands, separated by commas.');
    expect(parseMaxMin('10', '1, x', '', false).error).toBe('“x” is not a number: enter the demands as numbers separated by commas.');
    expect(parseMaxMin('10', '1, 0', '', false).error).toBe('Keep every one of the demands between 0.001 and 1000000.');
    expect(parseMaxMin('10', '4', '', false).error).toBe('Enter at least 2 demands, one per flow.');
    expect(parseMaxMin('10', '1,1,1,1,1,1,1,1,1,1,1', '', false).error).toBe('Use at most 10 flows.');
    expect(parseMaxMin('10', '1,2', '', true).error).toBe('Enter the weights, separated by commas.');
    expect(parseMaxMin('10', '1,2', '1, 200', true).error).toBe('Keep every one of the weights between 0.01 and 100.');
    expect(parseMaxMin('10', '1,2,3', '1, 2', true).error).toBe('Give one weight per flow: 3 demands but 2 weights.');
    // Weights are ignored when the weighted mode is off.
    expect(parseMaxMin('10', '1,2', 'junk', false).values?.weights).toEqual([1, 1]);
  });
});
