import { describe, expect, it } from 'vitest';
import { fmtHeatEq, heatExact, heatThomas, parseHeatEq, solveHeatEq, type HeatEqInput } from '../src/heateq';

const base = { length: '1', alpha: '1', intervals: '5', dt: '0.02', steps: '5', left: '0', right: '0', amplitude: '1', values: '', shape: 'sin' as const, method: 'explicit' as const };
const run = (o: Partial<Parameters<typeof parseHeatEq>[0]> = {}) => {
  const p = parseHeatEq({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveHeatEq(p.values);
};
const inp = (o: Partial<HeatEqInput>): HeatEqInput => ({ length: 1, alpha: 1, intervals: 5, dt: 0.02, steps: 5, left: 0, right: 0, shape: 'sin', amplitude: 1, values: [], method: 'explicit', ...o });

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Heat equation by finite differences', () => {
  it('textbook Bender–Schmidt: sin πx, h = 0.2, k = 0.02 gives r = ½ and averages of neighbours', () => {
    const r = run();
    expect(r.r).toBeCloseTo(0.5, 12);
    expect(r.rows[0]!.map((v) => Number(v.toFixed(4)))).toEqual([0, 0.5878, 0.9511, 0.9511, 0.5878, 0]);
    expect(r.rows[1]![1]).toBeCloseTo((0 + 0.9510565) / 2, 6);
    expect(r.rows[1]![2]).toBeCloseTo((0.5877853 + 0.9510565) / 2, 6);
    for (let n = 1; n <= 5; n++) for (let i = 1; i < 5; i++) expect(r.rows[n]![i]).toBeCloseTo((r.rows[n - 1]![i - 1]! + r.rows[n - 1]![i + 1]!) / 2, 12);
    expect(r.answer).toBe('With Bender–Schmidt (explicit, r = ½), r = αk/h² = 1 × 0.02/0.2² = 0.5. After 5 steps, u(0.4, 0.1) ≈ 0.3296; the exact value is 0.3545.');
  });

  it('explicit error falls about fourfold when h halves at fixed r; Crank–Nicolson is second order in both', () => {
    const err = (N: number, method: 'explicit' | 'cn', rr: number) => {
      const h = 1 / N;
      const k = (rr * h * h) / 1;
      const steps = Math.round(0.08 / k);
      return solveHeatEq(inp({ intervals: N, dt: k, steps, method })).maxError!;
    };
    const e1 = err(5, 'explicit', 0.25);
    const e2 = err(10, 'explicit', 0.25);
    expect(e1 / e2).toBeGreaterThan(3);
    const c1 = err(10, 'cn', 1);
    const c2 = err(20, 'cn', 1);
    expect(c1 / c2).toBeGreaterThan(3);
    expect(c2).toBeLessThan(0.01);
  });

  it('stability: explicit with r > ½ blows up, Crank–Nicolson stays bounded at r = 2, and r ≤ ½ obeys the maximum principle', () => {
    const bad = solveHeatEq(inp({ shape: 'values', values: [0, 1, 0, 1], dt: 0.03, steps: 50 }));
    expect(bad.stable).toBe(false);
    expect(Math.max(...bad.rows[50]!.map(Math.abs))).toBeGreaterThan(10);
    expect(bad.answer).toContain('Warning: r = 0.75 is above ½');
    const cn = solveHeatEq(inp({ shape: 'values', values: [0, 1, 0, 1], dt: 0.08, steps: 50, method: 'cn' }));
    expect(cn.r).toBeCloseTo(2, 12);
    expect(Math.max(...cn.rows.flat().map(Math.abs))).toBeLessThanOrEqual(1.000001);
    const rnd = seeded(3);
    for (let t = 0; t < 100; t++) {
      const N = 2 + Math.floor(rnd() * 10);
      const values = Array.from({ length: N - 1 }, () => Math.round((rnd() * 20 - 10) * 10) / 10);
      const left = Math.round(rnd() * 10);
      const right = -Math.round(rnd() * 10);
      const res = solveHeatEq(inp({ intervals: N, dt: (0.5 * rnd()) / (N * N), steps: 20, shape: 'values', values, left, right }));
      const lo = Math.min(left, right, ...values);
      const hi = Math.max(left, right, ...values);
      for (const row of res.rows.slice(1)) for (const v of row) expect(v >= lo - 1e-9 && v <= hi + 1e-9).toBe(true);
    }
  });

  it('steady state: both methods approach the straight line between the end values', () => {
    for (const method of ['explicit', 'cn'] as const) {
      const res = solveHeatEq(inp({ intervals: 4, dt: 0.02, steps: 50, shape: 'values', values: [0, 0, 0], left: 100, right: 20, alpha: 1, length: 1, method }));
      const last = res.rows[50]!;
      [100, 80, 60, 40, 20].forEach((v, i) => expect(last[i]).toBeCloseTo(v, 1));
    }
  });

  it('the Thomas algorithm solves random tridiagonal systems; the parabola series starts at x(L − x)', () => {
    const rnd = seeded(9);
    for (let t = 0; t < 50; t++) {
      const n = 1 + Math.floor(rnd() * 12);
      const sub = Array.from({ length: n }, (_, i) => (i ? rnd() * 2 - 1 : 0));
      const sup = Array.from({ length: n }, (_, i) => (i < n - 1 ? rnd() * 2 - 1 : 0));
      const diag = Array.from({ length: n }, () => 3 + rnd());
      const rhs = Array.from({ length: n }, () => rnd() * 10 - 5);
      const x = heatThomas(sub, diag, sup, rhs);
      for (let i = 0; i < n; i++) expect(sub[i]! * (x[i - 1] ?? 0) + diag[i]! * x[i]! + sup[i]! * (x[i + 1] ?? 0)).toBeCloseTo(rhs[i]!, 9);
    }
    const p = inp({ shape: 'parabola', length: 2 });
    for (const x of [0, 0.3, 1, 1.7]) expect(heatExact(p, x, 0)!).toBeCloseTo(x * (2 - x), 5);
    expect(heatExact(inp({ left: 1 }), 0.5, 0)).toBeNull();
    const cn = run({ shape: 'parabola', method: 'cn', intervals: '4', dt: '0.0625', steps: '2' });
    expect(cn.r).toBeCloseTo(1, 12);
    expect(cn.answer.startsWith('With Crank–Nicolson, r = αk/h² = 1 × 0.0625/0.25² = 1. After 2 steps, u(0.5, 0.125) ≈ ')).toBe(true);
    expect(Math.abs(cn.rows[2]![2]! - cn.exact![2]!)).toBeLessThan(0.01);
  });

  it('formats numbers and reports every mistake', () => {
    expect(fmtHeatEq(-0.123456)).toBe('−0.1235');
    expect(fmtHeatEq(1e-13)).toBe('0');
    expect(fmtHeatEq(0.0001234)).toBe('1.234e−4');
    expect(fmtHeatEq(-0.0001234)).toBe('−1.234e−4');
    const err = (o: Partial<Parameters<typeof parseHeatEq>[0]>) => parseHeatEq({ ...base, ...o }).error;
    expect(err({ length: '0' })).toBe('The length L must be a number above 0 (up to 1000).');
    expect(err({ alpha: 'x' })).toBe('The diffusivity α (c²) must be a number above 0.');
    expect(err({ intervals: '1' })).toBe('The number of intervals N must be a whole number from 2 to 20.');
    expect(err({ dt: '-1' })).toBe('The time step k must be a number above 0.');
    expect(err({ steps: '51' })).toBe('The number of time steps must be a whole number from 1 to 50.');
    expect(err({ left: 'a' })).toBe('The end values u(0, t) and u(L, t) must be numbers.');
    expect(err({ amplitude: '' })).toBe('The amplitude A must be a number.');
    expect(err({ shape: 'values', values: '1, x, 2, 3' })).toBe('The starting values must be numbers separated by commas.');
    expect(err({ shape: 'values', values: '1, 2' })).toBe('Give 4 starting values, one for each inside node (N − 1 = 4); you gave 2.');
    expect(parseHeatEq({ ...base, shape: 'values', values: '1 2, −3,4', left: '−5' }).values!.values).toEqual([1, 2, -3, 4]);
  });
});
