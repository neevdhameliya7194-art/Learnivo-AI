import { describe, expect, it } from 'vitest';
import { CONDNUM_EXAMPLES, parseCondNum, solveCondNum, type CondNumFields } from '../src/condnum';

const base = CONDNUM_EXAMPLES[0]!.fields;
const run = (f: Partial<CondNumFields> = {}) => {
  const p = parseCondNum({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveCondNum(p.values);
};
const err = (f: Partial<CondNumFields>) => parseCondNum({ ...base, ...f }).error;
let seed = 73;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const num = () => (rnd() * 20 - 10).toFixed(1);
const random = () => {
  for (;;) {
    const p = parseCondNum({ a11: num(), a12: num(), b1: num(), a21: num(), a22: num(), b2: num(), percent: (0.1 + rnd() * 5).toFixed(2) });
    if (p.values) return solveCondNum(p.values);
  }
};

describe('Condition number of two equations', () => {
  it('classic pair: rows (1, 1) and (1, 1.0001) have κ = 2.0001 × 20001', () => {
    const r = run({ a22: '1.0001', b2: '2.0001' });
    expect(r.x[0]).toBeCloseTo(1, 8);
    expect(r.x[1]).toBeCloseTo(1, 8);
    expect(r.kappa / (2.0001 * 20001)).toBeCloseTo(1, 7);
  });

  it('worked by hand: rows (1, 1) and (1, 1.05)', () => {
    const r = run();
    // A⁻¹ = 20 × [[1.05, −1], [−1, 1]], so κ = 2.05 × 41.
    expect(r.kappa).toBeCloseTo(84.05, 8);
    expect(r.delta).toBeCloseTo(0.0205, 12);
    expect(r.worstPercent).toBeCloseTo(84.05, 8);
  });

  it('the solution solves the equations, and no error inside the limits moves it further than the corners', () => {
    for (let t = 0; t < 200; t++) {
      const r = random();
      const { a, b } = r.input;
      for (const i of [0, 1] as const) expect(a[i][0] * r.x[0] + a[i][1] * r.x[1]).toBeCloseTo(b[i], 6);
      const size = Math.max(Math.abs(r.x[0]), Math.abs(r.x[1]));
      for (let k = 0; k < 30; k++) {
        // Cramer’s rule on the disturbed equations.
        const [u, v] = [b[0] + (2 * rnd() - 1) * r.delta, b[1] + (2 * rnd() - 1) * r.delta];
        const x = (u * a[1][1] - a[0][1] * v) / r.det;
        const y = (a[0][0] * v - a[1][0] * u) / r.det;
        const off = Math.max(Math.abs(x - r.x[0]), Math.abs(y - r.x[1]));
        expect((100 * off) / size).toBeLessThanOrEqual(r.worstPercent * (1 + 1e-9) + 1e-9);
      }
      expect(r.worstPercent).toBeLessThanOrEqual(r.bound * (1 + 1e-9));
      expect(r.kappa).toBeGreaterThanOrEqual(1);
    }
  });

  it('multiplying every number by 0.01 shrinks the determinant 10000 times and leaves κ alone', () => {
    const [a, b] = [run(CONDNUM_EXAMPLES[1]!.fields), run(CONDNUM_EXAMPLES[2]!.fields)];
    expect(a.det / b.det).toBeCloseTo(10000, 6);
    expect(b.kappa).toBeCloseTo(a.kappa, 10);
    expect(b.worstPercent).toBeCloseTo(a.worstPercent, 10);
    expect(a.angle).toBeCloseTo(90, 9);
  });

  it('the matrix norm is the largest stretch over all directions', () => {
    for (let t = 0; t < 50; t++) {
      const r = random();
      let top = 0;
      for (let k = -100; k <= 100; k++) for (const v of [[1, k / 100], [k / 100, 1]] as const) top = Math.max(top, ...r.input.a.map((w) => Math.abs(w[0] * v[0] + w[1] * v[1])));
      expect(top).toBeCloseTo(r.norm, 9);
    }
  });

  it('clear mistakes', () => {
    expect(err({ a11: 'x' })).toBe('The first number of equation 1 must be a number from −1000 to 1000.');
    expect(err({ percent: '50' })).toBe('The error must be a number from 0.001 to 20 %.');
    expect(err({ a22: '1' })).toBe('The two lines are parallel: there is no single solution.');
    expect(err({ b1: '0', b2: '0' })).toBe('At least one right side must not be 0.');
    expect(err({ a11: '0', a12: '0' })).toBe('Each equation needs at least one unknown.');
  });
});
