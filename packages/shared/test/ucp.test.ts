import { describe, expect, it } from 'vitest';
import { parseUcp, showUcp, solveUcp, ucpUseCaseWeight, UCP_ENV, UCP_TECH } from '../src/ucp';

const base = { simple: '2', average: '2', complex: '3', useCases: '3 5 8 2 6 10 4', tech: '3 3 3 3 3 3 3 3 3 3 3 3 3', env: '3 3 3 3 3 3 3 3', hours: '20' };
const run = (over: Partial<typeof base> = {}) => solveUcp(parseUcp({ ...base, ...over }).values!);

describe('use case points', () => {
  it('a worked example with every factor average', () => {
    const r = run();
    expect(r.uaw).toBe(15);
    expect(r.ucCounts).toEqual([2, 3, 2]);
    expect(r.uucw).toBe(70);
    expect(r.uucp).toBe(85);
    expect(r.tFactor).toBe(42);
    expect(r.tcf).toBeCloseTo(1.02, 12);
    expect(r.eFactor).toBeCloseTo(13.5, 12);
    expect(r.ecf).toBeCloseTo(0.995, 12);
    expect(r.ucp).toBeCloseTo(85 * 1.02 * 0.995, 10);
    expect(r.answer).toBe('86.27 use case points, about 1725 person-hours');
    expect(r.steps[1]).toBe('Use cases: 2 simple (up to 3 transactions), 3 average (4 to 7), 2 complex (more than 7). UUCW = 5 × 2 + 10 × 3 + 15 × 2 = 70.');
    expect(r.steps[4]).toBe('EFactor = Σ weight × rating = 13.5; ECF = 1.4 − 0.03 × 13.5 = 0.995.');
  });
  it('factor weights and the TCF and ECF ranges', () => {
    expect(UCP_TECH.reduce((s, f) => s + f.weight, 0)).toBe(14);
    expect(UCP_ENV.reduce((s, f) => s + f.weight, 0)).toBe(4.5);
    // TCF runs from 0.6 to 1.3; ECF from 1.4 − 0.03 × (−10) = 1.7 down to 1.4 − 0.03 × 32.5 = 0.425.
    expect(run({ tech: '0 0 0 0 0 0 0 0 0 0 0 0 0' }).tcf).toBeCloseTo(0.6, 12);
    expect(run({ tech: '5 5 5 5 5 5 5 5 5 5 5 5 5' }).tcf).toBeCloseTo(1.3, 12);
    expect(run({ env: '0 0 0 0 0 0 5 5' }).ecf).toBeCloseTo(1.7, 12);
    expect(run({ env: '5 5 5 5 5 5 0 0' }).ecf).toBeCloseTo(0.425, 12);
  });
  it('use case weight boundaries', () => {
    expect([1, 3, 4, 7, 8, 20].map(ucpUseCaseWeight)).toEqual([5, 5, 10, 10, 15, 15]);
  });
  it('matches a direct sum on random inputs (independent check)', () => {
    let seed = 11;
    const rnd = (n: number) => ((seed = (seed * 48271) % 2147483647) % n);
    for (let k = 0; k < 200; k++) {
      const actors = [rnd(5), rnd(5), 1 + rnd(5)];
      const ucs = Array.from({ length: 1 + rnd(12) }, () => 1 + rnd(12));
      const tech = Array.from({ length: 13 }, () => rnd(6));
      const env = Array.from({ length: 8 }, () => rnd(6));
      const r = run({ simple: String(actors[0]), average: String(actors[1]), complex: String(actors[2]), useCases: ucs.join(','), tech: tech.join(' '), env: env.join(' '), hours: '28' });
      let uucw = 0;
      for (const u of ucs) uucw += u < 4 ? 5 : u < 8 ? 10 : 15;
      const tw = [2, 1, 1, 1, 1, 0.5, 0.5, 2, 1, 1, 1, 1, 1];
      const ew = [1.5, 0.5, 1, 0.5, 1, 2, -1, -1];
      const tcf = 0.6 + 0.01 * tech.reduce((s, v, i) => s + v * tw[i]!, 0);
      const ecf = 1.4 - 0.03 * env.reduce((s, v, i) => s + v * ew[i]!, 0);
      const ucp = (actors[0]! + 2 * actors[1]! + 3 * actors[2]! + uucw) * tcf * ecf;
      expect(r.ucp).toBeCloseTo(ucp, 9);
      expect(r.effort).toBeCloseTo(ucp * 28, 7);
    }
  });
  it('formats numbers', () => {
    expect(showUcp(86.2665)).toBe('86.27');
    expect(showUcp(-1.5)).toBe('−1.5');
    expect(showUcp(1725.33)).toBe('1725');
  });
  it('every error message', () => {
    const err = (over: Partial<typeof base>) => parseUcp({ ...base, ...over }).error;
    expect(err({ simple: 'x' })).toBe('Type the number of simple actors as a whole number, like 2 (0 if there are none).');
    expect(err({ average: '1.5' })).toBe('Type the number of average actors as a whole number, like 2 (0 if there are none).');
    expect(err({ complex: '300' })).toBe('Use at most 200 complex actors.');
    expect(err({ simple: '0', average: '0', complex: '0' })).toBe('A system needs at least one actor.');
    expect(err({ useCases: ' ' })).toBe('Type the number of transactions in each use case, like 3 5 8.');
    expect(err({ useCases: '3 0' })).toBe('"0" is not a number of transactions; each use case has at least 1.');
    expect(err({ useCases: Array.from({ length: 201 }, () => '2').join(' ') })).toBe('Use at most 200 use cases.');
    expect(err({ tech: '3 3' })).toBe('Type 13 technical ratings from 0 to 5, one for each of T1 to T13 (you typed 2).');
    expect(err({ tech: '3 3 3 3 3 3 3 3 3 3 3 3 6' })).toBe('Rating 13 of the technical factors ("6") must be a whole number from 0 to 5.');
    expect(err({ env: '1 2 3' })).toBe('Type 8 environmental ratings from 0 to 5, one for each of E1 to E8 (you typed 3).');
    expect(err({ env: '1 2 3 4 5 0 1 x' })).toBe('Rating 8 of the environmental factors ("x") must be a whole number from 0 to 5.');
    expect(err({ hours: '0' })).toBe('Type the hours per use case point as a positive number, like 20.');
    expect(err({ hours: '150' })).toBe('Use at most 100 hours per use case point.');
    expect(err({})).toBeUndefined();
  });
});
