import { describe, expect, it } from 'vitest';
import { parseStiff, solveStiff, STIFF_METHODS, STIFF_RK4, stiffFactor } from '../src/stiffode';

const base = { lambda: '50', c: '50', y0: '0', h: '0.03', steps: '10' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseStiff({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveStiff(p.values);
};

describe('stiff equations', () => {
  it('first steps worked by hand', () => {
    const r = run(); // z = 1.5, final value 1
    expect(r.runs.forward.y.slice(0, 4)).toEqual([0, 1.5, 0.75, 1.125]);
    expect(r.runs.backward.y[1]).toBeCloseTo(0.6, 12);
    expect(r.runs.backward.y[2]).toBeCloseTo(0.84, 12);
    expect(r.runs.trapezium.y[1]).toBeCloseTo(6 / 7, 12);
    expect(r.runs.rk4.y[1]).toBeCloseTo(1 - (1 - 1.5 + 1.125 - 0.5625 + 0.2109375), 12);
    expect(r.exact[1]).toBeCloseTo(1 - Math.exp(-1.5), 12);
    expect(r.answer).toBe('hλ = 1.5: forward Euler swings around the final value, but settles. Its step must be below 2/λ = 0.04; backward Euler is stable with every step.');
  });

  it('names every behaviour at its border', () => {
    const v = (h: string) => run({ h }).runs.forward.verdict;
    expect([v('0.01'), v('0.03'), v('0.04'), v('0.05')]).toEqual(['smooth', 'swings', 'stuck', 'grows']);
    expect(run({ h: '0.02' }).runs.forward.y[1]).toBe(1); // hλ = 1 hits the final value at once
    expect(run({ h: '0.055' }).runs.rk4.verdict).toBe('smooth');
    expect(run({ h: '0.056' }).runs.rk4.verdict).toBe('grows');
    expect(Math.abs(stiffFactor('rk4', STIFF_RK4))).toBeCloseTo(1, 9);
    expect(run({ h: '2' }).runs.backward.verdict).toBe('smooth');
    expect(run({ h: '2' }).runs.trapezium.verdict).toBe('swings');
  });

  it('the steps agree with the factor, and halving h shows the order of each method (random)', () => {
    let seed = 21;
    const u = (a: number, b: number) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 300; i++) {
      const input = { lambda: u(0.5, 80), c: u(-50, 50), y0: u(-5, 5), h: 0, steps: 6 };
      input.h = u(0.05, 4) / input.lambda;
      const r = solveStiff(input);
      const gap = input.y0 - r.final;
      for (const { id } of STIFF_METHODS) r.runs[id].y.forEach((y, k) => expect(Math.abs(y - (r.final + gap * r.runs[id].factor ** k))).toBeLessThan(1e-8 * (1 + Math.abs(gap) * Math.abs(r.runs[id].factor) ** k)));
    }
    const orders = { forward: 1, backward: 1, trapezium: 2, rk4: 4 };
    for (const { id } of STIFF_METHODS) {
      const error = (steps: number) => {
        const r = solveStiff({ lambda: 1, c: 0, y0: 1, h: 1 / steps, steps });
        return Math.abs(r.runs[id].y.at(-1)! - Math.exp(-1));
      };
      expect(Math.log2(error(16) / error(32))).toBeCloseTo(orders[id], 0);
    }
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof base>) => parseStiff({ ...base, ...o }).error;
    expect(e({ lambda: '0' })).toBe('λ must be 0.01 to 10000.');
    expect(e({ c: '1e3' })).toBe('The constant c must be −100000 to 100000.');
    expect(e({ y0: '2000' })).toBe('The start value must be −1000 to 1000.');
    expect(e({ y0: '1' })).toBe('The start value is already the final value c/λ, so nothing would change.');
    expect(e({ h: '0' })).toBe('The step h must be 0.00001 to 100.');
    expect(e({ h: '3' })).toBe('hλ must be at most 100. Use a smaller step.');
    expect(e({ steps: '41' })).toBe('Use 1 to 40 steps.');
    expect(parseStiff({ ...base, y0: '−2' }).values!.y0).toBe(-2);
  });
});
