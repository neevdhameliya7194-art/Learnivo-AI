import { describe, expect, it } from 'vitest';
import { parseCurveFit, showFit, solveCurveFit, type CurveFitModel } from '../src/curvefit';

const run = (model: CurveFitModel, x: string, y: string, at = '') => solveCurveFit(parseCurveFit(model, x, y, at).values!);

describe('least-squares curve fitting', () => {
  it('straight line through x = 1..5, y = 2 4 5 4 5 (textbook)', () => {
    const r = run('line', '1 2 3 4 5', '2 4 5 4 5', '6');
    expect(r.a).toBeCloseTo(2.2, 10);
    expect(r.b).toBeCloseTo(0.6, 10);
    expect(r.r2).toBeCloseTo(0.6, 10);
    expect(r.sse).toBeCloseTo(2.4, 10);
    expect(r.equation).toBe('y = 2.2 + 0.6x');
    expect(r.normal).toEqual(['Σy = na + bΣx:  20 = 5a + 15b', 'Σxy = aΣx + bΣx²:  66 = 15a + 55b']);
    expect(r.rows.at(-1)).toEqual(['Σ 15', '20', '55', '66']);
    expect(r.answer).toBe('Best straight line: y = 2.2 + 0.6x (R² = 0.6); y(6) ≈ 5.8');
    expect(r.steps.at(-1)).toBe('At x = 6: ŷ = 5.8 (outside the data, so an extrapolation: trust it less).');
  });

  it('parabola (Grewal: x = 0..4, y = 1, 1.8, 1.3, 2.5, 6.3)', () => {
    const r = run('parabola', '0 1 2 3 4', '1 1.8 1.3 2.5 6.3');
    expect(r.a).toBeCloseTo(1.42, 10);
    expect(r.b).toBeCloseTo(-1.07, 10);
    expect(r.c!).toBeCloseTo(0.55, 10);
    expect(r.equation).toBe('y = 1.42 − 1.07x + 0.55x²');
    expect(r.normal[2]).toBe('Σx²y = aΣx² + bΣx³ + cΣx⁴:  130.3 = 30a + 100b + 354c');
  });

  it('exact exponential and power data are recovered', () => {
    const xs = [0, 1, 2, 3, 4];
    const e = run('exp', xs.join(' '), xs.map((x) => 2 * Math.exp(0.5 * x)).join(' '));
    expect(e.a).toBeCloseTo(2, 9);
    expect(e.b).toBeCloseTo(0.5, 9);
    expect(e.r2).toBeCloseTo(1, 9);
    expect(e.equation).toBe('y = 2·e^(0.5x)');
    const p = run('power', '1 2 3 4', '3 12 27 48', '5');
    expect(p.a).toBeCloseTo(3, 9);
    expect(p.b).toBeCloseTo(2, 9);
    expect(p.estimate!).toBeCloseTo(75, 8);
    expect(p.equation).toBe('y = 3·x^2');
    expect(p.header).toEqual(['x', 'y', 'X = ln x', 'Y = ln y', 'X²', 'XY']);
  });

  it('residuals satisfy the normal equations, and nudging any coefficient only makes the fit worse (random data)', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 60; t++) {
      const n = 4 + Math.floor(rnd() * 6);
      const xs = Array.from({ length: n }, (_, i) => i + Math.round(rnd() * 10) / 10);
      const ys = xs.map((x) => 1 + 2 * x - 0.3 * x * x + (rnd() - 0.5) * 3);
      for (const model of ['line', 'parabola'] as const) {
        const r = run(model, xs.join(' '), ys.join(' '));
        const res = r.residuals;
        expect(res.reduce((s, e) => s + e, 0)).toBeCloseTo(0, 8);
        expect(res.reduce((s, e, i) => s + e * xs[i]!, 0)).toBeCloseTo(0, 7);
        if (model === 'parabola') expect(res.reduce((s, e, i) => s + e * xs[i]! ** 2, 0)).toBeCloseTo(0, 6);
        const sse = (a: number, b: number, c: number) => xs.reduce((s, x, i) => s + (ys[i]! - a - b * x - c * x * x) ** 2, 0);
        const c = r.c ?? 0;
        for (const [da, db, dc] of [[0.01, 0, 0], [0, -0.01, 0], [0, 0, model === 'parabola' ? 0.001 : 0]] as const) expect(sse(r.a + da, r.b + db, c + dc)).toBeGreaterThanOrEqual(r.sse - 1e-9);
      }
      const pos = ys.map((y) => Math.abs(y) + 0.5);
      const e = run('exp', xs.join(' '), pos.join(' '));
      // In log space the residuals sum to zero.
      expect(pos.reduce((s, y, i) => s + Math.log(y) - Math.log(e.a) - e.b * xs[i]!, 0)).toBeCloseTo(0, 8);
    }
  });

  it('formats with four significant figures and a real minus sign', () => {
    expect(showFit(-0.000012345)).toBe('−0.00001234');
    expect(showFit(-0)).toBe('0');
    expect(showFit(123456)).toBe('123500');
    const r = run('line', '0 1 2', '5 3 1');
    expect(r.equation).toBe('y = 5 − 2x');
    expect(run('line', '1 2 3', '4 4 4').r2).toBe(1);
  });

  it('every error message', () => {
    expect(parseCurveFit('line', '', '1', '').error).toBe('Type the x values, separated by spaces or commas.');
    expect(parseCurveFit('line', '1 2', ' ', '').error).toBe('Type the y values, separated by spaces or commas.');
    expect(parseCurveFit('line', '1 a', '1 2', '').error).toBe('"a" in the x values is not a number.');
    expect(parseCurveFit('line', '1 2', '1 2 3', '').error).toBe('There are 2 x values but 3 y values; give one y for every x.');
    expect(parseCurveFit('line', Array(21).fill(1).join(' '), Array(21).fill(1).join(' '), '').error).toBe('Use at most 20 points.');
    expect(parseCurveFit('line', '2 2 2', '1 2 3', '').error).toBe('A straight line needs at least 2 different x values.');
    expect(parseCurveFit('parabola', '1 2 1', '1 2 3', '').error).toBe('A parabola needs at least 3 different x values.');
    expect(parseCurveFit('exp', '1 2 3', '1 0 3', '').error).toBe('An exponential curve takes ln y, so every y must be greater than 0.');
    expect(parseCurveFit('power', '0 2 3', '1 2 3', '').error).toBe('A power curve takes ln x, so every x must be greater than 0.');
    expect(parseCurveFit('line', '1 2', '1 2', 'x').error).toBe('The x to estimate at must be a number, or leave it empty.');
    expect(parseCurveFit('power', '1 2', '1 2', '−1').error).toBe('A power curve is only defined for x greater than 0, so estimate at a positive x.');
    expect(parseCurveFit('line', '1, −2; 3', '1 2 3', '').values?.xs).toEqual([1, -2, 3]);
  });
});
