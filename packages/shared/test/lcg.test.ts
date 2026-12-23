import { describe, expect, it } from 'vitest';
import { parseLcg, solveLcg } from '../src/lcg';

const run = (a: number, c: number, m: number, seed: number) => {
  const p = parseLcg(String(a), String(c), String(m), String(seed));
  if (!p.values) throw new Error(p.error);
  return solveLcg(p.values);
};

describe('Linear congruential generator', () => {
  it('the textbook generator a = 5, c = 3, m = 16, seed 7', () => {
    const r = run(5, 3, 16, 7);
    expect(r.xs).toEqual([7, 6, 1, 8, 11, 10, 5, 12, 15, 14, 9, 0, 3, 2, 13, 4]);
    expect(r.period).toBe(16);
    expect(r.checks.every((c) => c.ok)).toBe(true);
    expect(r.answer).toBe('The generator repeats after 16 numbers, which is all of m: the full period.');
    expect(r.notes[0]).toBe('x1 = (5 × 7 + 3) mod 16 = 38 mod 16 = 6, so u = 6/16 = 0.375.');
    expect(r.notes.at(-1)).toContain('This is the seed again');
  });

  it('a prime modulus with c = 0: a primitive root gives m − 1', () => {
    expect(run(3, 0, 31, 1).answer).toBe('The generator repeats after 30 numbers, m − 1: the best possible with c = 0.');
    expect(run(2, 0, 31, 1).period).toBe(5);
  });

  it('a start that never comes back', () => {
    const r = run(4, 0, 32, 3);
    expect(r.xs).toEqual([3, 12, 16, 0]);
    expect([r.tail, r.period]).toEqual([3, 1]);
    expect(r.answer).toBe('The generator repeats after only 1 number, although m = 32. The first 3 numbers are never seen again.');
  });

  it('Hull–Dobell agrees with counting, for every a and c up to m = 40', () => {
    for (let m = 2; m <= 40; m++)
      for (let a = 1; a < m; a++)
        for (let c = 1; c < m; c++) {
          const r = run(a, c, m, (a * 7 + c) % m);
          expect(r.checks.every((k) => k.ok)).toBe(r.period === m);
          expect(new Set(r.xs).size).toBe(r.tail + r.period);
          expect((a * r.xs.at(-1)! + c) % m).toBe(r.xs[r.tail]);
        }
  });

  it('clear mistakes', () => {
    expect(parseLcg('5', '3', '1', '0').error).toBe('The modulus m must be a whole number from 2 to 4096.');
    expect(parseLcg('16', '3', '16', '0').error).toBe('The multiplier a must be a whole number from 1 to m − 1 = 15.');
    expect(parseLcg('5', '-3', '16', '0').error).toBe('The increment c must be a whole number from 0 to m − 1 = 15.');
    expect(parseLcg('5', '3', '16', '16').error).toBe('The seed must be a whole number from 0 to m − 1 = 15.');
  });
});
