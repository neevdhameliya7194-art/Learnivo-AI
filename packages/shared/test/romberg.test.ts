import { describe, expect, it } from 'vitest';
import { parseRomberg, romFix, solveRomberg } from '../src/romberg';

const run = (...a: Parameters<typeof parseRomberg>) => {
  const p = parseRomberg(...a);
  if (!p.values) throw new Error(p.error);
  return solveRomberg(p.values);
};

describe('Romberg integration', () => {
  it('textbook: ∫ 1/(1 + x) from 0 to 1 = ln 2', () => {
    const r = run('1/(1+x)', '0', '1', '3');
    expect(r.table[0]![0]).toBeCloseTo(0.75, 12);
    expect(r.table[1]![0]).toBeCloseTo(0.708333333, 8);
    expect(r.table[1]![1]).toBeCloseTo(0.694444444, 8);
    expect(r.table[2]![0]).toBeCloseTo(0.697023810, 8);
    expect(r.table[2]![2]).toBeCloseTo(0.693174603, 8);
    expect(Math.abs(r.best - Math.LN2)).toBeLessThan(2e-6);
    expect(r.evaluations).toBe(9);
    expect(r.lines[0]).toBe('R(0,0) = (b − a)/2 · (f(a) + f(b)) = 1/2 · (1.000000 + 0.500000) = 0.750000');
    expect(r.lines[1]).toBe('R(1,0) = R(0,0)/2 + h·(sum of the 1 new midpoints) = 0.750000/2 + 0.5 × 0.666667 = 0.708333');
    expect(r.lines[2]).toBe('R(1,1) = R(1,0) + (R(1,0) − R(0,0))/3 = 0.708333 + (0.708333 − 0.750000)/3 = 0.694444');
    expect(r.answer).toBe('∫ f(x) dx from 0 to 1 ≈ 0.693147 (Romberg R(3,3) from 9 function values; the trapezoidal rule with the same 8 strips gives 0.694122).');
  });

  it('R(1,1) is Simpson’s rule and R(2,2) is Boole’s rule', () => {
    const f = (x: number) => Math.exp(x) * Math.sin(x);
    const r = run('exp(x)*sin(x)', '0', '2', '2');
    const h1 = 1;
    expect(r.table[1]![1]).toBeCloseTo((h1 / 3) * (f(0) + 4 * f(1) + f(2)), 12);
    const h2 = 0.5;
    expect(r.table[2]![2]).toBeCloseTo(((2 * h2) / 45) * (7 * f(0) + 32 * f(0.5) + 12 * f(1) + 32 * f(1.5) + 7 * f(2)), 12);
  });

  it('is exact for cubics from R(1,1) and quintics from R(2,2)', () => {
    const c = run('x^3 - 2x + 1', '−1', '2', '1');
    expect(c.best).toBeCloseTo((16 / 4 - 4 + 2) - (1 / 4 - 1 - 1), 12);
    const q = run('x^5', '0', '1', '2');
    expect(q.best).toBeCloseTo(1 / 6, 12);
  });

  it('first column matches a direct trapezoidal rule, and errors shrink fast on random smooth integrals', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 40; t++) {
      const k = 1 + Math.floor(rnd() * 3);
      const a = Math.round(rnd() * 20 - 10) / 10;
      const b = a + 0.5 + Math.round(rnd() * 20) / 10;
      const r = run(`sin(${k}x) + x^2`, String(a), String(b), '5');
      const exact = (Math.cos(k * a) - Math.cos(k * b)) / k + (b ** 3 - a ** 3) / 3;
      for (let i = 0; i <= 5; i++) {
        const n = 2 ** i;
        const hh = (b - a) / n;
        let s = 0;
        for (let m = 0; m <= n; m++) s += (m === 0 || m === n ? 0.5 : 1) * (Math.sin(k * (a + m * hh)) + (a + m * hh) ** 2);
        expect(r.table[i]![0]).toBeCloseTo(s * hh, 10);
      }
      expect(Math.abs(r.best - exact)).toBeLessThan(1e-7);
      expect(Math.abs(r.best - exact)).toBeLessThan(Math.abs(r.table[5]![0]! - exact));
    }
  });

  it('accepts pi in the limits and shows minus signs', () => {
    const r = run('sin(x)', '0', 'pi', '4');
    expect(r.best).toBeCloseTo(2, 6);
    expect(romFix(-1.5)).toBe('−1.500000');
    expect(romFix(-0.0000001)).toBe('0.000000');
  });

  it('clear mistakes', () => {
    expect(parseRomberg('', '0', '1', '3').error).toBe('Write a function of x, for example x^3 - 2x - 5.');
    expect(parseRomberg('foo(x)', '0', '1', '3').error).toContain('is not known');
    expect(parseRomberg('x', '', '1', '3').error).toBe('Type the lower limit, such as 0, 1 or pi/2.');
    expect(parseRomberg('x', '0', 'x', '3').error).toBe('The upper limit must be a number (it cannot use x).');
    expect(parseRomberg('x', '0', '2000', '3').error).toBe('Keep the limits between −1000 and 1000.');
    expect(parseRomberg('x', '1', '1', '3').error).toBe('The lower limit must be less than the upper limit.');
    expect(parseRomberg('x', '0', '1', '7').error).toBe('Use 1 to 6 levels of halving (a whole number).');
    expect(parseRomberg('x', '0', '1', '').error).toBe('Use 1 to 6 levels of halving (a whole number).');
    expect(parseRomberg('1/x', '0', '1', '2').error).toBe('f(x) is not a finite number at x = 0. Pick limits where the function is defined, or fewer levels.');
    expect(parseRomberg('x', '0', '1', '2').values).toEqual({ f: 'x', a: 0, b: 1, levels: 2 });
  });
});
