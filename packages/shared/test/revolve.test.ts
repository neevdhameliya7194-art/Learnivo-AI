import { describe, expect, it } from 'vitest';
import { contRvPoly } from '../src/contrv';
import { parseRevolve, showRevolvePoly, solveRevolve, type RevolveAxis } from '../src/revolve';

const run = (poly: string, a: string, b: string, axis: RevolveAxis) => {
  const p = parseRevolve(poly, a, b, axis);
  if (!p.values) throw new Error(p.error);
  return solveRevolve(p.values);
};

/** Brute force: a midpoint sum with many slices, independent of the exact integration. */
function bruteVolume(coeffs: number[], a: number, b: number, axis: RevolveAxis, n = 200000) {
  const h = (b - a) / n;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const x = a + (i + 0.5) * h;
    const y = contRvPoly(coeffs, x);
    s += axis === 'x' ? Math.PI * y * y * h : 2 * Math.PI * x * Math.abs(y) * h;
  }
  return s;
}

describe('Solids of revolution', () => {
  it('a cone: f = x on [0, 1] about the x-axis gives V = π/3, S = π√2 and L = √2', () => {
    const r = run('x', '0', '1', 'x');
    expect(r.volume).toBeCloseTo(Math.PI / 3, 12);
    expect(r.surface).toBeCloseTo(Math.PI * Math.SQRT2, 9);
    expect(r.arcLength).toBeCloseTo(Math.SQRT2, 9);
    expect(r.area).toBeCloseTo(0.5, 12);
    expect(r.answer).toBe('About the x-axis by discs: V = 0.3333π = 1.047 cubic units; curved surface S = 4.443 square units; arc length L = 1.414.');
    expect(r.lines[1]).toBe('Disc method: a slice at x is a disc of radius |f(x)|, so V = π ∫ f(x)² dx with f(x)² = x².');
  });

  it('a cylinder: f = 2 on [0, 3] gives V = 12π and a curved surface 2π r h = 12π', () => {
    const r = run('2', '0', '3', 'x');
    expect(r.vOverPi).toBeCloseTo(12, 12);
    expect(r.surface).toBeCloseTo(12 * Math.PI, 9);
    expect(r.arcLength).toBeCloseTo(3, 12);
    // About the y-axis the same rectangle gives a cylinder of radius 3 and height 2: 18π.
    expect(run('2', '0', '3', 'y').vOverPi).toBeCloseTo(18, 12);
  });

  it('shells: x² on [0, 2] about the y-axis gives 8π, and the surface is (π/6)(17^1.5 − 1)', () => {
    const r = run('x^2', '0', '2', 'y');
    expect(r.vOverPi).toBeCloseTo(8, 12);
    expect(r.surface).toBeCloseTo((Math.PI / 6) * (17 ** 1.5 - 1), 8);
    expect(r.arcLength).toBeCloseTo(4.6467837, 6);
    expect(r.answer).toBe('About the y-axis by shells: V = 8π = 25.13 cubic units; curved surface S = 36.18 square units; arc length L = 4.647.');
    expect(r.lines[2]).toBe('∫ x |f(x)| dx from 0 to 2 = 4, so V = 2π × 4 = 8π = 25.13.');
  });

  it('the arch 4x − x² about the x-axis: V = 512π/15 and Pappus agrees', () => {
    const r = run('4x − x^2', '0', '4', 'x');
    expect(r.vOverPi).toBeCloseTo(512 / 15, 10);
    expect(r.area).toBeCloseTo(32 / 3, 10);
    expect(r.centroidDist).toBeCloseTo(1.6, 10);
    expect(2 * Math.PI * r.centroidDist * r.area).toBeCloseTo(r.volume, 10);
    expect(r.lines[1]).toBe('Disc method: a slice at x is a disc of radius |f(x)|, so V = π ∫ f(x)² dx with f(x)² = x⁴ − 8x³ + 16x².');
  });

  it('splits the area where f changes sign', () => {
    const r = run('x^2 − 1', '0', '2', 'x');
    expect(r.roots).toHaveLength(1);
    expect(r.roots[0]).toBeCloseTo(1, 10);
    expect(r.area).toBeCloseTo(2, 10);
    expect(r.vOverPi).toBeCloseTo(46 / 15, 10);
    expect(r.lines[3]).toBe('f changes sign at x = 1, so the area is added piece by piece: A = ∫ |f(x)| dx = 2.');
    expect(run('x^2 − 1', '0', '2', 'y').vOverPi).toBeCloseTo(5, 10);
  });

  it('matches a brute-force slice sum on random polynomials', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 25; k++) {
      const coeffs: number[] = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => Math.round(rnd() * 10 - 5));
      if (!coeffs.some((c) => c !== 0)) coeffs[0] = 1;
      const axis: RevolveAxis = rnd() < 0.5 ? 'x' : 'y';
      const a = axis === 'y' ? Math.round(rnd() * 3) : Math.round(rnd() * 6 - 3);
      const b = a + 1 + Math.round(rnd() * 3);
      const r = solveRevolve({ coeffs, a, b, axis });
      const brute = bruteVolume(coeffs, a, b, axis);
      expect(Math.abs(r.volume - brute)).toBeLessThan(1e-6 * Math.max(1, brute));
      expect(2 * Math.PI * r.centroidDist * r.area).toBeCloseTo(r.volume, 6);
      // Arc length is at least the chord.
      const chord = Math.hypot(b - a, contRvPoly(coeffs, b) - contRvPoly(coeffs, a));
      expect(r.arcLength).toBeGreaterThanOrEqual(chord - 1e-9);
    }
  });

  it('shows polynomials up to x⁸', () => {
    expect(showRevolvePoly([1, 0, -2, 0, 1])).toBe('x⁴ − 2x² + 1');
    expect(showRevolvePoly([0, 0, 0, 0, 0, 0, 0, 0, 0.5])).toBe('0.5x⁸');
    expect(showRevolvePoly([0])).toBe('0');
  });

  it('gives a friendly message for every mistake', () => {
    expect(parseRevolve(' ', '0', '1', 'x').error).toBe('Enter f(x), such as 4x − x^2.');
    expect(parseRevolve('x^5', '0', '1', 'x').error).toBe('Use powers of x up to x^4.');
    expect(parseRevolve('x + y', '0', '1', 'x').error).toBe('“+y” is not a term like 3x^2, −x or 4.');
    expect(parseRevolve('200x', '0', '1', 'x').error).toBe('Keep each coefficient between −100 and 100.');
    expect(parseRevolve('x − x', '0', '1', 'x').error).toBe('f(x) is 0 everywhere, so there is no region to turn.');
    expect(parseRevolve('x', '', '1', 'x').error).toBe('Enter a, the start of the interval, as a number.');
    expect(parseRevolve('x', '0', 'two', 'x').error).toBe('Enter b, the end of the interval, as a number.');
    expect(parseRevolve('x', '0', '11', 'x').error).toBe('Keep a and b between −10 and 10.');
    expect(parseRevolve('x', '2', '2', 'x').error).toBe('b must be greater than a.');
    expect(parseRevolve('x', '−1', '2', 'y').error).toBe('For the y-axis keep a ≥ 0, so the region lies on one side of the axis.');
    expect(parseRevolve('x', '−1', '2', 'x').values).toEqual({ coeffs: [0, 1], a: -1, b: 2, axis: 'x' });
  });
});
