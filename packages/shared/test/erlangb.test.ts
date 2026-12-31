import { describe, expect, it } from 'vitest';
import { ERLANG_EXAMPLES, erlangBlocking, parseErlang, solveErlang } from '../src/erlangb';

const base = ERLANG_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parseErlang({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveErlang(p.values);
};

describe('Erlang B', () => {
  it('table values: the traffic for 2% and 1% blocking', () => {
    for (const [lines, a2, a1] of [[5, 1.657, 1.361], [10, 5.084, 4.461], [15, 9.01, 8.108], [20, 13.182, 12.031], [30, 21.932, 20.337]] as const) {
      expect(erlangBlocking(a2, lines)).toBeCloseTo(0.02, 4);
      expect(erlangBlocking(a1, lines)).toBeCloseTo(0.01, 4);
    }
  });

  it('60 calls an hour of 3 minutes on 5 lines', () => {
    const r = run({});
    expect(r.offered).toBe(3);
    // 3⁵/5! ÷ (1 + 3 + 4.5 + 4.5 + 3.375 + 2.025)
    expect(r.blocking).toBeCloseTo(2.025 / 18.4, 12);
    expect(r.needed).toBe(8);
    expect(r.answer).toBe('11.01% of calls are lost with 5 lines. For at most 2% you need 8 lines.');
  });

  it('against the factorial formula and against the balance of a birth–death chain', () => {
    for (const a of [0.2, 1, 3, 7.5, 20]) {
      for (const n of [1, 2, 6, 15, 25]) {
        const terms = [1];
        for (let k = 1; k <= n; k++) terms.push((terms[k - 1]! * a) / k);
        expect(erlangBlocking(a, n)).toBeCloseTo(terms[n]! / terms.reduce((s, v) => s + v, 0), 12);
      }
    }
    // Let the chance of 0 … 4 busy lines settle by itself in small time steps.
    let p = [1, 0, 0, 0, 0];
    for (let i = 0; i < 40000; i++) p = p.map((v, k) => v + 0.005 * ((k ? p[k - 1]! * 3 : 0) + (k < 4 ? p[k + 1]! * (k + 1) : 0) - v * ((k < 4 ? 3 : 0) + k)));
    expect(p[4]).toBeCloseTo(erlangBlocking(3, 4), 9);
  });

  it('joined groups lose fewer calls, and the lines needed are the fewest', () => {
    expect(run({ calls: '120', lines: '10' }).blocking).toBeLessThan(run({}).blocking);
    for (const calls of ['5', '60', '333', '2000']) {
      const r = run({ calls });
      expect(erlangBlocking(r.offered, r.needed)).toBeLessThanOrEqual(0.02);
      expect(erlangBlocking(r.offered, r.needed - 1)).toBeGreaterThan(0.02);
    }
    const r = run({});
    expect(r.carried).toBeCloseTo(3 - 3 * r.blocking, 12);
    expect(run({ lines: '8' }).answer).toContain('That is the fewest lines for at most 2%.');
    expect(run({ lines: '9' }).answer).toContain('8 lines would be enough for at most 2%.');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<typeof base>) => parseErlang({ ...base, ...t }).error;
    expect(bad({ calls: '0' })).toBe('Calls per hour is a number above 0 and up to 5000.');
    expect(bad({ minutes: 'x' })).toBe('The mean length of a call is above 0 and up to 120 minutes.');
    expect(bad({ lines: '2.5' })).toBe('The number of lines is a whole number from 1 to 150.');
    expect(bad({ target: '0' })).toBe('The target is from 0.1 to 50% of calls lost.');
    expect(bad({ calls: '5000', minutes: '10' })).toBe('Keep the traffic to 150 erlangs or less: calls per hour × minutes ÷ 60.');
  });
});
