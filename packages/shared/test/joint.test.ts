import { describe, expect, it } from 'vitest';
import { parseJoint, solveJoint } from '../src/joint';

const run = (...a: Parameters<typeof parseJoint>) => {
  const p = parseJoint(...a);
  if (!p.values) throw new Error(p.error);
  return solveJoint(p.values);
};

describe('Joint distributions', () => {
  it('a textbook table: marginals, covariance, correlation and the conditional distribution', () => {
    const r = run('0 1 2', '0 1', '0.1 0.2; 0.2 0.3; 0.1 0.1', '1');
    expect(r.px.map((v) => +v.toFixed(10))).toEqual([0.3, 0.5, 0.2]);
    expect(r.py.map((v) => +v.toFixed(10))).toEqual([0.4, 0.6]);
    expect(r.ex).toBeCloseTo(0.9, 12);
    expect(r.ey).toBeCloseTo(0.6, 12);
    expect(r.exy).toBeCloseTo(0.5, 12);
    expect(r.cov).toBeCloseTo(-0.04, 12);
    expect(r.varX).toBeCloseTo(0.49, 12);
    expect(r.varY).toBeCloseTo(0.24, 12);
    expect(r.rho!).toBeCloseTo(-0.04 / Math.sqrt(0.49 * 0.24), 12);
    expect(r.answer).toBe('Cov(X, Y) = −0.04, ρ = −0.1166; X and Y are not independent.');
    expect(r.lines[4]).toBe('E[XY] = Σ x·y·p(x, y) = 1·1·0.3 + 2·1·0.1 = 0.5');
    expect(r.lines[8]).toBe('Not independent: p(0, 0) = 0.1 but p_X(0)·p_Y(0) = 0.3 × 0.4 = 0.12.');
    expect(r.lines[9]).toBe('Given X = 1: divide that row by p_X(1) = 0.5: P(Y = 0 | X = 1) = 0.4, P(Y = 1 | X = 1) = 0.6; E[Y | X = 1] = 0.6');
  });

  it('a product table is independent with zero covariance', () => {
    const r = run('0 1', '0 1 2', '0.12 0.18 0.1; 0.18 0.27 0.15', '0');
    expect(r.independent).toBe(true);
    expect(r.breaks).toBeNull();
    expect(Math.abs(r.cov)).toBeLessThan(1e-12);
    expect(r.answer).toBe('Cov(X, Y) = 0, ρ = 0; X and Y are independent.');
  });

  it('zero covariance does not mean independent', () => {
    const r = run('−1 0 1', '0 1', '0 1/3; 1/3 0; 0 1/3', '0');
    expect(Math.abs(r.cov)).toBeLessThan(1e-12);
    expect(r.independent).toBe(false);
    expect(r.lines[8]).toBe('Not independent: p(−1, 0) = 0 but p_X(−1)·p_Y(0) = 0.3333 × 0.3333 = 0.1111.');
    expect(r.answer).toBe('Cov(X, Y) = 0, ρ = 0; X and Y are not independent.');
  });

  it('positive correlation and a conditional mean', () => {
    const r = run('1 2', '1 2', '0.5 0.1; 0.1 0.3', '2');
    expect(r.answer).toBe('Cov(X, Y) = 0.14, ρ = 0.5833; X and Y are not independent.');
    expect(r.conditional!.map((v) => +v.toFixed(10))).toEqual([0.25, 0.75]);
    expect(r.condMean).toBeCloseTo(1.75, 12);
  });

  it('ρ is undefined when a variable never changes, and a zero row has no conditional', () => {
    const r = run('0 1', '3 5', '0 0; 1 0', '0');
    expect(r.varY).toBe(0);
    expect(r.rho).toBeNull();
    expect(r.lines[7]).toBe('ρ is not defined: one of the variables never changes (its variance is 0).');
    expect(r.conditional).toBeNull();
    expect(r.lines[9]).toBe('Given X = 0: not defined, because p_X(0) = 0.');
    expect(r.answer).toBe('Cov(X, Y) = 0, ρ = not defined; X and Y are independent.');
  });

  it('matches a brute-force calculation over (x, y) pairs on random tables', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 100; t++) {
      const nx = 2 + Math.floor(rnd() * 4);
      const ny = 2 + Math.floor(rnd() * 4);
      const xs = Array.from({ length: nx }, (_, i) => i * 2 - 3);
      const ys = Array.from({ length: ny }, (_, j) => j - 1);
      const w = Array.from({ length: nx * ny }, () => Math.floor(rnd() * 5));
      w[0]! += 1;
      const total = w.reduce((a, b) => a + b, 0);
      const p = xs.map((_, i) => ys.map((_, j) => w[i * ny + j]! / total));
      const r = solveJoint({ xs, ys, p, given: 0 });
      // Brute force: list every outcome (x, y) with its probability.
      const pairs = xs.flatMap((x, i) => ys.map((y, j) => ({ x, y, q: p[i]![j]! })));
      const E = (f: (o: { x: number; y: number }) => number) => pairs.reduce((a, o) => a + f(o) * o.q, 0);
      const mx = E((o) => o.x);
      const my = E((o) => o.y);
      expect(r.ex).toBeCloseTo(mx, 10);
      expect(r.ey).toBeCloseTo(my, 10);
      expect(r.cov).toBeCloseTo(E((o) => (o.x - mx) * (o.y - my)), 10);
      expect(r.varX).toBeCloseTo(E((o) => (o.x - mx) ** 2), 10);
      if (r.rho !== null) {
        expect(r.rho).toBeGreaterThanOrEqual(-1);
        expect(r.rho).toBeLessThanOrEqual(1);
      }
      if (r.independent) expect(Math.abs(r.cov)).toBeLessThan(1e-9);
      if (r.conditional) expect(r.conditional.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    }
  });

  it('clear mistakes', () => {
    expect(parseJoint('', '0 1', '0.5 0.5', '0').error).toBe('Type the values X can take, such as 0 1 2.');
    expect(parseJoint('0 1', '', '0.5 0.5', '0').error).toBe('Type the values Y can take, such as 0 1.');
    expect(parseJoint('0', '0 1', '0.5 0.5', '0').error).toBe('Give X 2 to 5 values.');
    expect(parseJoint('0 1', '0 1 2 3 4 5', '0.5 0.5', '0').error).toBe('Give Y 2 to 5 values.');
    expect(parseJoint('0 a', '0 1', '0.5 0.5', '0').error).toBe('"a" is not a value of X: use numbers such as 2, −1 or 0.5.');
    expect(parseJoint('0 1', '2 2', '0.5 0.5', '0').error).toBe('The value 2 of Y is listed twice: give each value once.');
    expect(parseJoint('0 1', '0 1', '0.5 0.5', '0').error).toBe('The table needs 2 rows, one for each value of X, separated by semicolons; it has 1.');
    expect(parseJoint('0 1', '0 1', '0.5 0.5; 0.1', '0').error).toBe('Row 2 (X = 1) needs 2 probabilities, one for each value of Y; it has 1.');
    expect(parseJoint('0 1', '0 1', '0.5 0.5; 2 0', '0').error).toBe('"2" is not a probability: use a number from 0 to 1, or a fraction such as 1/8.');
    expect(parseJoint('0 1', '0 1', '0.5 0.2; 0.1 0.1', '0').error).toBe('The probabilities add up to 0.9, not 1.');
    expect(parseJoint('0 1', '0 1', '0.5 0.2; 0.2 0.1', '7').error).toBe('For the conditional distribution, pick one of the values of X: 0, 1.');
    expect(parseJoint('0 1', '0 1', '1/4 1/4\n1/4 1/4', '1').values?.p).toEqual([
      [0.25, 0.25],
      [0.25, 0.25],
    ]);
  });
});
