import { describe, expect, it } from 'vitest';
import { parseExpr } from '../src/mathlab';
import { correctNext, fmtPredCorr, fmtPredCorrError, parsePredCorr, predictNext, solvePredCorr, type PredCorrMethod, type PredCorrResult } from '../src/predcorr';

const solve = (f: string, exact: string, method: PredCorrMethod, x0: string, y0: string, h: string, steps: string, corr: string) => {
  const p = parsePredCorr(f, exact, method, x0, y0, h, steps, corr);
  if (!p.values) throw new Error(p.error);
  const r = solvePredCorr(p.values);
  if ('error' in r) throw new Error(r.error);
  return r as PredCorrResult;
};

describe('predictor–corrector methods', () => {
  it("textbook: y′ = x + y, y(0) = 1, h = 0.1, y(0.4) by Adams and by Milne", () => {
    const a = solve('x + y', '2exp(x) - x - 1', 'adams', '0', '1', '0.1', '4', '1');
    expect(a.rows.map((r) => fmtPredCorr(r.y))).toEqual(['1', '1.110342', '1.242805', '1.399717', '1.583649']);
    expect(a.rows[4]!.predicted).toBeCloseTo(1.58364, 5);
    expect(a.answer).toBe(
      'Adams–Bashforth–Moulton for y′ = x + y, y(0) = 1, h = 0.1: y₁, y₂, y₃ by Runge–Kutta, then 1 predict-and-correct step. y(0.4) ≈ 1.583649 (predicted 1.58364, corrected once; estimated error 6.2 × 10⁻⁷). Exact 1.583649, so the true error is −3.1 × 10⁻⁷.',
    );
    const m = solve('x + y', '2exp(x) - x - 1', 'milne', '0', '1', '0.1', '4', '1');
    expect(m.rows[4]!.predicted).toBeCloseTo(1.583642, 6);
    expect(m.y).toBeCloseTo(1.583649, 6);
    expect(m.answer).toContain('Milne for y′ = x + y');
  });

  it('predictor and corrector formulas against hand-worked values', () => {
    // y′ = x + y: slopes at x = 0, 0.1, 0.2, 0.3 from the Runge–Kutta start.
    const ys = [1, 1.110342, 1.242805, 1.399717];
    const fs = [1, 1.210342, 1.442805, 1.699717];
    const pA = 1.399717 + (0.1 / 24) * (55 * 1.699717 - 59 * 1.442805 + 37 * 1.210342 - 9 * 1);
    expect(predictNext('adams', 0.1, ys, fs)).toBeCloseTo(pA, 12);
    const pM = 1 + (0.4 / 3) * (2 * 1.699717 - 1.442805 + 2 * 1.210342);
    expect(predictNext('milne', 0.1, ys, fs)).toBeCloseTo(pM, 12);
    expect(correctNext('adams', 0.1, ys, fs, 2)).toBeCloseTo(1.399717 + (0.1 / 24) * (18 + 19 * 1.699717 - 5 * 1.442805 + 1.210342), 12);
    expect(correctNext('milne', 0.1, ys, fs, 2)).toBeCloseTo(1.242805 + (0.1 / 3) * (1.442805 + 4 * 1.699717 + 2), 12);
  });

  it('both methods are exact for polynomials up to degree 3 (independent check)', () => {
    // y′ = 3x² + 2x has y = x³ + x² + 1; Runge–Kutta, the predictors and the correctors are all exact for it.
    for (const method of ['adams', 'milne'] as const) {
      const r = solve('3x^2 + 2x', 'x^3 + x^2 + 1', method, '0', '1', '0.25', '8', '1');
      expect(r.maxError).toBeLessThan(1e-12);
      expect(r.maxEstimate).toBeLessThan(1e-12);
    }
  });

  it('a smaller step cuts the true error several times over (far better than first order)', () => {
    for (const method of ['adams', 'milne'] as const) {
      const coarse = solve('y', 'exp(x)', method, '0', '1', '0.1', '10', '1');
      const fine = solve('y', 'exp(x)', method, '0', '1', '0.05', '20', '1');
      expect(Math.abs(coarse.rows[10]!.error!) / Math.abs(fine.rows[20]!.error!)).toBeGreaterThan(5);
      expect(Math.abs(fine.rows[20]!.error!)).toBeLessThan(3e-7);
    }
  });

  it('agrees with a very fine Runge–Kutta solution of a nonlinear equation (independent check)', () => {
    // y′ = x − y², y(0) = 1: march to x = 1 with 10 000 Runge–Kutta steps as the reference.
    const F = (x: number, y: number) => x - y * y;
    let y = 1;
    const H = 1e-4;
    for (let i = 0; i < 10000; i++) {
      const x = i * H;
      const k1 = H * F(x, y);
      const k2 = H * F(x + H / 2, y + k1 / 2);
      const k3 = H * F(x + H / 2, y + k2 / 2);
      const k4 = H * F(x + H, y + k3);
      y += (k1 + 2 * k2 + 2 * k3 + k4) / 6;
    }
    for (const method of ['adams', 'milne'] as const) {
      const r = solve('x - y^2', '', method, '0', '1', '0.05', '20', '2');
      expect(Math.abs(r.y - y)).toBeLessThan(1e-5);
    }
  });

  it('applies the corrector more than once, each time with the newest slope', () => {
    const r = solve('x - y^2', '', 'milne', '0', '1', '0.2', '5', '2');
    const row = r.rows[4]!;
    expect(row.corrected).toHaveLength(2);
    const ys = r.rows.slice(0, 4).map((q) => q.y);
    const fs = r.rows.slice(0, 4).map((q) => q.slope);
    const c1 = correctNext('milne', 0.2, ys, fs, 0.8 - row.predicted! ** 2);
    expect(row.corrected[0]).toBeCloseTo(c1, 12);
    expect(row.corrected[1]).toBeCloseTo(correctNext('milne', 0.2, ys, fs, 0.8 - c1 ** 2), 12);
    expect(r.answer).toBe(
      'Milne for y′ = x − y^2, y(0) = 1, h = 0.2: y₁, y₂, y₃ by Runge–Kutta, then 2 predict-and-correct steps. y(1) ≈ 0.833395 (predicted 0.834351, corrected 2 times; estimated error 3.7 × 10⁻⁵).',
    );
    expect(r.maxError).toBeUndefined();
  });

  it('stops honestly when f is undefined', () => {
    const p = parsePredCorr('1/(x - 0.2)', '', 'adams', '0', '1', '0.1', '4', '1');
    const r = solvePredCorr(p.values!);
    // The Runge–Kutta step from x = 0.1 needs f at x = 0.2, where it divides by zero.
    expect((r as { error: string }).error).toMatch(/^f\(x, y\) is not defined near x = 0\.1, y = 0\.\d+, so the method cannot go on\.$/);
  });

  it('formats numbers and small errors', () => {
    expect(fmtPredCorr(1.5836490807)).toBe('1.583649');
    expect(fmtPredCorr(-0.0000001)).toBe('0');
    expect(fmtPredCorr(-2.5)).toBe('−2.5');
    expect(fmtPredCorrError(6.2389e-7)).toBe('6.2 × 10⁻⁷');
    expect(fmtPredCorrError(-0.029099)).toBe('−0.029');
    expect(fmtPredCorrError(0)).toBe('0');
  });

  it('parses and reports every mistake', () => {
    const ok = parsePredCorr('x + y', '', 'adams', '−1', '2.5', '0.1', '6', '3');
    expect(ok.values).toMatchObject({ method: 'adams', x0: -1, y0: 2.5, h: 0.1, steps: 6, corrections: 3, exact: undefined });
    expect(ok.values!.f).toEqual(parseExpr('x + y', true).expr);
    const e = (...a: Parameters<typeof parsePredCorr>) => parsePredCorr(...a).error;
    expect(e('', '', 'adams', '0', '1', '0.1', '4', '1')).toBe('Write f(x, y), the right-hand side of y′ = f(x, y), for example x + y.');
    expect(e('x + z', '', 'adams', '0', '1', '0.1', '4', '1')).toMatch(/^f\(x, y\): "z" is not known/);
    expect(e('x + y', 'x + y', 'adams', '0', '1', '0.1', '4', '1')).toMatch(/^Exact solution: .* Leave it empty if you do not know it\.$/);
    expect(e('x + y', '', 'adams', 'a', '1', '0.1', '4', '1')).toBe('x₀ is a number, such as 0.');
    expect(e('x + y', '', 'adams', '0', '', '0.1', '4', '1')).toBe('y₀ is a number, such as 1.');
    expect(e('x + y', '', 'adams', '0', '1', '0', '4', '1')).toBe('The step h is a number more than 0 and at most 10.');
    expect(e('x + y', '', 'adams', '0', '1', '0.1', '3', '1')).toBe('The number of steps is a whole number from 4 to 30: three starting steps and at least one predict-and-correct step.');
    expect(e('x + y', '', 'adams', '0', '1', '0.1', '4.5', '1')).toContain('The number of steps');
    expect(e('x + y', '', 'adams', '0', '1', '0.1', '4', '6')).toBe('Apply the corrector 1 to 5 times at each step.');
  });
});
