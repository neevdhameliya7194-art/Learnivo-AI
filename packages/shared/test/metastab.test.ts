import { describe, expect, it } from 'vitest';
import { YEAR_SECONDS, parseMetastab, showFromLog, showTimeFromLog, solveMetastab, type MetastabInput } from '../src/metastab';

const base = { clock: '100', data: '10', tau: '200', window: '100', setup: '1000', stages: '2', target: '100' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseMetastab({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveMetastab(p.values);
};

describe('Synchroniser MTBF', () => {
  it('two flip-flops at 100 MHz: t = 9 ns, 10⁵ events a second, e⁴⁵ / 10⁵ seconds', () => {
    const r = run();
    expect(r.slack).toBe(9000);
    expect(r.events).toBeCloseTo(1e5, 6);
    expect(10 ** r.log / (Math.exp(45) / 1e5)).toBeCloseTo(1, 9);
    expect(r.needed).toBe(2);
  });

  it('one flip-flop has no time to settle', () => {
    const r = run({ stages: '1' });
    expect(10 ** r.log).toBeCloseTo(1e-5, 12);
    expect(r.answer).toBe('With 1 flip-flop, a metastable value gets through about once every 10 microseconds. That misses the target: use 2.');
  });

  it('matches the formula in ordinary numbers, and the fewest stages is the fewest', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 500; k++) {
      const clock = 50 + rnd() * 950;
      const v: MetastabInput = { clock, data: 1 + rnd() * 100, tau: 100 + rnd() * 300, window: 10 + rnd() * 500, setup: rnd() * 300, stages: 1 + Math.floor(rnd() * 6), target: 1 + rnd() * 1000 };
      const r = solveMetastab(v);
      const mtbf = (n: number) => Math.exp(((n - 1) * (1e-6 / clock - v.setup * 1e-12)) / (v.tau * 1e-12)) / (v.window * 1e-12 * clock * 1e6 * v.data * 1e6);
      const direct = mtbf(v.stages);
      if (Number.isFinite(direct)) expect(10 ** (r.log - Math.log10(direct))).toBeCloseTo(1, 6);
      const want = [1, 2, 3, 4, 5, 6].find((n) => mtbf(n) >= v.target * YEAR_SECONDS) ?? null;
      expect(r.needed).toBe(want);
      // Each flip-flop multiplies the MTBF by the same factor.
      expect(r.logs[3]! - r.logs[2]!).toBeCloseTo(r.logs[1]! - r.logs[0]!, 8);
    }
  });

  it('shows very small and very large numbers', () => {
    expect(showFromLog(Math.log10(12345678))).toBe('1.23 × 10⁷');
    expect(showFromLog(Math.log10(0.05))).toBe('0.05');
    expect(showFromLog(-5)).toBe('1 × 10⁻⁵');
    expect(showFromLog(Math.log10(9.9996))).toBe('10');
    expect(showTimeFromLog(Math.log10(90))).toBe('1.5 minutes');
    expect(showTimeFromLog(Math.log10(3 * YEAR_SECONDS))).toBe('3 years');
    expect(showTimeFromLog(400)).toMatch(/^\d(\.\d+)? × 10³⁹² years$/);
  });

  it('explains mistakes', () => {
    const e = (f: Partial<typeof base>) => parseMetastab({ ...base, ...f }).error;
    expect(e({ clock: '0' })).toBe('The clock must be above 0 and at most 10000 MHz.');
    expect(e({ data: 'x' })).toBe('The data rate must be above 0 and at most 10000 MHz.');
    expect(e({ tau: '0' })).toBe('τ must be from 1 to 100000 ps.');
    expect(e({ window: '0' })).toBe('T₀ must be above 0 and at most 100000 ps.');
    expect(e({ setup: '10000' })).toBe('The setup time must be from 0 to less than one clock period, 10000 ps.');
    expect(e({ stages: '7' })).toBe('Use 1 to 6 flip-flops.');
    expect(e({ target: '0' })).toBe('The wanted MTBF must be above 0 and at most 1000000000000 years.');
    expect(run({ clock: '5000', setup: '50', tau: '100', data: '1000' }).needed).toBeNull();
  });
});
