import { describe, expect, it } from 'vitest';
import { contRvPoly, parseContRv, parseContRvPoly, showContRvPoly, solveContRv } from '../src/contrv';

const run = (...a: Parameters<typeof parseContRv>) => {
  const p = parseContRv(...a);
  if (!p.values) throw new Error(p.error);
  return solveContRv(p.values);
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Composite Simpson's rule: a numerical route to the same integrals. */
function simpson(f: (x: number) => number, a: number, b: number, n = 2000) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
}

describe('Continuous random variables', () => {
  it('textbook f(x) = 6x(1 − x) on [0, 1]: already a density, mean 1/2, variance 1/20', () => {
    const r = run('6x - 6x^2', '0', '1', '0', '0.5');
    expect(r.k).toBeCloseTo(1, 12);
    expect(r.mean).toBeCloseTo(0.5, 12);
    expect(r.variance).toBeCloseTo(0.05, 12);
    expect(r.prob).toBeCloseTo(0.5, 12);
    expect(r.median).toBeCloseTo(0.5, 9);
    expect(r.mode).toBeCloseTo(0.5, 6);
    expect(r.answer).toBe('k = 1, mean 0.5, variance 0.05, P(0 ≤ X ≤ 0.5) = 0.5.');
  });

  it('textbook f(x) = kx² on [0, 3]: k = 1/9, mean 9/4, median 3·(1/2)^(1/3)', () => {
    const r = run('x^2', '0', '3', '1', '2');
    expect(r.k).toBeCloseTo(1 / 9, 12);
    expect(r.mean).toBeCloseTo(2.25, 12);
    expect(r.variance).toBeCloseTo(5.4 - 2.25 ** 2, 12);
    expect(r.prob).toBeCloseTo(7 / 27, 12);
    expect(r.median).toBeCloseTo(3 * 0.5 ** (1 / 3), 9);
    expect(r.mode).toBeCloseTo(3, 9);
    expect(r.lines[0]).toBe('∫ from 0 to 3 of (x²) dx = 9, so k = 1/9 = 0.1111 and f(x) = 0.1111·(x²) on [0, 3], 0 elsewhere');
  });

  it('a constant shape is the uniform distribution, and intervals beyond [a, b] are clipped', () => {
    const r = run('1', '2', '6', '0', '3');
    expect(r.mean).toBeCloseTo(4, 12);
    expect(r.variance).toBeCloseTo(16 / 12, 12);
    expect(r.prob).toBeCloseTo(0.25, 12);
    expect(r.lines[6]).toBe('Mode: f is constant (a uniform distribution), so every x in the range is a mode');
  });

  it('reads and writes polynomials', () => {
    expect(parseContRvPoly('6x − 6x²').coeffs).toEqual([0, 6, -6]);
    expect(parseContRvPoly('x^4 + 0.5x^3 - x + 2').coeffs).toEqual([2, -1, 0, 0.5, 1]);
    expect(parseContRvPoly('3*x + x').coeffs).toEqual([0, 4]);
    expect(showContRvPoly([2, -1, 0, 0.5, 1])).toBe('x⁴ + 0.5x³ − x + 2');
    expect(showContRvPoly([0, 6, -6])).toBe('−6x² + 6x');
  });

  it('random positive polynomials: moments, probability and median agree with Simpson’s rule', () => {
    const r = rng(23);
    for (let i = 0; i < 150; i++) {
      const a = Math.round(r() * 4);
      const b = a + 1 + Math.round(r() * 4);
      const coeffs = Array.from({ length: 1 + Math.floor(r() * 5) }, () => Math.round(r() * 10));
      if (coeffs.every((x) => x === 0)) continue;
      const c = a + r() * (b - a);
      const d = c + r() * (b - c);
      const out = solveContRv({ coeffs, a, b, c, d });
      const p = (x: number) => contRvPoly(coeffs, x);
      const area = simpson(p, a, b);
      expect(out.k * area).toBeCloseTo(1, 8);
      expect(out.mean).toBeCloseTo(simpson((x) => x * p(x), a, b) / area, 8);
      expect(out.ex2).toBeCloseTo(simpson((x) => x * x * p(x), a, b) / area, 8);
      expect(out.prob).toBeCloseTo(simpson(p, c, d) / area, 8);
      expect(simpson(p, a, out.median) / area).toBeCloseTo(0.5, 8);
      expect(out.mean).toBeGreaterThanOrEqual(a);
      expect(out.mean).toBeLessThanOrEqual(b);
    }
  });

  it('rejects bad input with friendly messages', () => {
    const e = (...a: Parameters<typeof parseContRv>) => parseContRv(...a).error;
    expect(e('', '0', '1', '0', '1')).toBe('Enter the shape of f(x), such as 6x − 6x^2 or x^2.');
    expect(e('3y', '0', '1', '0', '1')).toBe('“3y” is not a term like 3x^2, −x or 4.');
    expect(e('x^5', '0', '1', '0', '1')).toBe('Use powers of x up to x^4.');
    expect(e('x', '', '1', '0', '1')).toBe('Enter the lower limit a as a number.');
    expect(e('x', '0', '5000', '0', '1')).toBe('Keep the upper limit b between −1000 and 1000.');
    expect(e('x', '0', '1', 'q', '1')).toBe('Enter c, the start of the interval asked about as a number.');
    expect(e('x', '1', '1', '0', '1')).toBe('The upper limit b must be greater than the lower limit a.');
    expect(e('x', '0', '1', '0.8', '0.2')).toBe('d must not be smaller than c.');
    expect(e('x - 1', '0', '2', '0', '1')).toBe('f(x) is negative at x = 0, so it cannot be a probability density on [0, 2].');
    expect(e('x - x', '0', '1', '0', '1')).toBe('The area under f(x) on [a, b] is 0, so no constant k can make it a density.');
  });
});
