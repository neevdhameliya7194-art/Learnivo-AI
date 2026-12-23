import { describe, expect, it } from 'vitest';
import { NUMDIFF_FUNCTIONS, numDiffShow, parseNumDiff, solveNumDiff } from '../src/numdiff';

const run = (fn: string, x: string, h: string) => {
  const p = parseNumDiff(fn, x, h);
  if (!p.values) throw new Error(p.error);
  return solveNumDiff(p.values);
};

describe('Numerical differentiation', () => {
  it('sin x at 1 with h = 0.1: textbook forward and central values', () => {
    const r = run('sin', '1', '0.1');
    expect(r.estimates[0]!.value).toBeCloseTo(0.4973637525, 9);
    expect(r.estimates[2]!.value).toBeCloseTo(0.5394022522, 9);
    expect(r.answer).toBe('f′(1) = cos x = 0.54030231. With h = 0.1, the central difference gives 0.53940225 (error 9.001 × 10^−4) and the forward difference 0.49736375 (error 0.04294).');
    expect(r.sweepNote).toBe('Over h = 10^−1 to 10^−12 the forward difference is most accurate at h = 10^−8 (error 2.97 × 10^−9) and the central difference at h = 10^−5 (error 1.114 × 10^−11). Smaller steps lose more to round-off than they gain.');
  });

  it('x³: central error is exactly h² and the second difference is exact', () => {
    const r = run('cube', '2', '0.1');
    expect(r.estimates[2]!.error).toBeCloseTo(0.01, 12);
    expect(r.estimates[0]!.error).toBeCloseTo(0.61, 12); // 3x²h + h² = 0.6 + 0.01
    expect(r.second).toBeCloseTo(12, 10);
  });

  it('halving h divides the error by about 2 (one-sided) or 4 (central) for every function', () => {
    const points: Record<string, number> = { sin: 0.7, exp: 0.3, ln: 2, cube: 1.5, sqrt: 3, recip: 2 };
    for (const F of NUMDIFF_FUNCTIONS) {
      const r = run(F.id, String(points[F.id]), '0.001');
      expect(r.estimates[0]!.ratio).toBeGreaterThan(1.9);
      expect(r.estimates[0]!.ratio).toBeLessThan(2.1);
      expect(r.estimates[1]!.ratio).toBeGreaterThan(1.9);
      expect(r.estimates[1]!.ratio).toBeLessThan(2.1);
      expect(r.estimates[2]!.ratio).toBeGreaterThan(3.8);
      expect(r.estimates[2]!.ratio).toBeLessThan(4.2);
      // Leading error terms: forward ≈ (h/2)|f''|.
      expect(r.estimates[0]!.error).toBeCloseTo(Math.abs((0.001 / 2) * F.d2(points[F.id]!)), 4);
    }
  });

  it('the sweep shows the V: truncation for large h, round-off for tiny h', () => {
    for (const F of NUMDIFF_FUNCTIONS) {
      const r = run(F.id, F.id === 'ln' || F.id === 'sqrt' || F.id === 'recip' ? '2' : '1', '0.01');
      expect(r.sweep).toHaveLength(12);
      expect(r.bestCentral.h).toBeGreaterThanOrEqual(1e-7);
      expect(r.bestCentral.h).toBeLessThanOrEqual(1e-4);
      expect(r.bestForward.h).toBeGreaterThanOrEqual(1e-9);
      expect(r.bestForward.h).toBeLessThanOrEqual(1e-6);
      expect(r.sweep[11]!.central).toBeGreaterThan(r.bestCentral.central * 10);
    }
  });

  it('formats numbers with 4 significant figures and a real minus sign', () => {
    expect(numDiffShow(-0.000123456)).toBe('−1.235 × 10^−4');
    expect(numDiffShow(12.3456)).toBe('12.35');
    expect(numDiffShow(0)).toBe('0');
  });

  it('clear mistakes', () => {
    expect(parseNumDiff('tan', '1', '0.1').error).toBe('Choose one of the functions.');
    expect(parseNumDiff('sin', 'one', '0.1').error).toBe('Type the point x as a number, such as 1 or 0.5.');
    expect(parseNumDiff('ln', '−1', '0.1').error).toBe('ln x is used here only for x > 0.');
    expect(parseNumDiff('sin', '1', 'h').error).toBe('Type the step h as a number, such as 0.1 or 1e-4.');
    expect(parseNumDiff('sin', '1', '2').error).toBe('Use a step h from 10^−12 to 1.');
    expect(parseNumDiff('sin', '1', '0').error).toBe('Use a step h from 10^−12 to 1.');
    expect(parseNumDiff('ln', '0.5', '0.5').error).toBe('x − h and x + h must stay where ln x is defined (x > 0): use a smaller h.');
    expect(parseNumDiff('recip', '0.2', '0.5').error).toBe('x − h and x + h must stay where 1/x is defined (x ≠ 0): use a smaller h.');
  });
});
