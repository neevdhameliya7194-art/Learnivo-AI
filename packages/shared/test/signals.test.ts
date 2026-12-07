import { describe, expect, it } from 'vitest';
import { convolve, parseCoefficients, parseSequence, polyRoots, routh, showPoly } from '../src/signals';

const rhp = (coeffs: number[]) => polyRoots(coeffs).filter((z) => z.re > 1e-6).length;

describe('Routh–Hurwitz', () => {
  it('a stable cubic', () => {
    const r = routh([1, 6, 11, 6]);
    expect(r.polynomial).toBe('s³ + 6s² + 11s + 6 = 0');
    expect(r.rows.map((x) => [x.power, ...x.cells])).toEqual([[3, '1', '11'], [2, '6', '6'], [1, '10', '0'], [0, '6', '0']]);
    expect(r).toMatchObject({ signChanges: 0, verdict: 'stable', auxiliary: null });
    expect(r.rootsText).toEqual(['−1', '−2', '−3']);
  });
  it('two roots in the right half-plane', () => {
    const r = routh([1, 2, 3, 4, 5]);
    expect(r.rows.map((x) => x.cells)).toEqual([['1', '3', '5'], ['2', '4', '0'], ['1', '5', '0'], ['−6', '0', '0'], ['5', '0', '0']]);
    expect(r).toMatchObject({ signChanges: 2, verdict: 'unstable' });
    expect(r.message).toBe('Unstable: the first column changes sign 2 times, so 2 roots are in the right half-plane.');
    expect(rhp([1, 2, 3, 4, 5])).toBe(2);
  });
  it('a zero in the first column: ε', () => {
    // Nise: s⁵ + 2s⁴ + 3s³ + 6s² + 5s + 3 has two right half-plane roots.
    const r = routh([1, 2, 3, 6, 5, 3]);
    expect(r.rows[2]!.cells[0]).toBe('ε');
    expect(r.rows[2]!.note).toMatch(/replaced by a small positive number ε/);
    expect(r.rows[3]!.cells[0]).toBe('−∞');
    expect(r).toMatchObject({ signChanges: 2, verdict: 'unstable' });
    expect(r.notes[0]).toMatch(/ε is a very small positive number/);
    expect(rhp([1, 2, 3, 6, 5, 3])).toBe(2);
  });
  it('a row of zeros: auxiliary polynomial', () => {
    const r = routh([1, 2, 1, 2]);
    expect(r.auxiliary).toBe('2s² + 2 = 0');
    expect(r.rows[2]!.cells).toEqual(['4', '0']);
    expect(r.rows[2]!.note).toBe('This row was all zeros. It is replaced by the derivative of the auxiliary polynomial 2s² + 2 from the row above.');
    expect(r).toMatchObject({ signChanges: 0, verdict: 'marginal' });
    expect(r.rootsText).toEqual(['0 + 1j', '0 − 1j', '−2']);
    // Dorf: s⁵ + s⁴ + 4s³ + 24s² + 3s + 63, auxiliary 21s² + 63, two right half-plane roots.
    const d = routh([1, 1, 4, 24, 3, 63]);
    expect(d.auxiliary).toBe('21s² + 63 = 0');
    expect(d).toMatchObject({ signChanges: 2, verdict: 'unstable' });
    expect(rhp([1, 1, 4, 24, 3, 63])).toBe(2);
    // s⁴ + 5s² + 4 has only imaginary roots (±j, ±2j).
    expect(routh([1, 0, 5, 0, 4])).toMatchObject({ signChanges: 0, verdict: 'marginal', auxiliary: 's⁴ + 5s² + 4 = 0' });
  });
  it('the sign-change count equals the number of right half-plane roots', () => {
    const polys = [[1, 3, 3, 1], [1, 1, 2, 24], [1, 2, 8, 4, 3], [2, 1, 3, 5, 10], [1, -2, 5], [1, 3, -4], [1, 4, 6, 4, 5], [1, 1, 3, 1, 2, 4], [3, 5, 6, 3, 2, 1], [1, 2, 2, 4, 11, 10], [1, 10, 35, 50, 24], [1, 1, -2], [-1, -6, -11, -6], [1, 4, 8, 12, 20, 6, 3]];
    for (const p of polys) expect(routh(p).signChanges, p.join(' ')).toBe(rhp(p));
    expect(routh([1, -2, 5]).notes[0]).toMatch(/necessary condition/);
  });
  it('reads and writes polynomials', () => {
    expect(parseCoefficients('1, 6 11; 6').coeffs).toEqual([1, 6, 11, 6]);
    expect(parseCoefficients('1 −2 0.5').coeffs).toEqual([1, -2, 0.5]);
    expect(parseCoefficients('5').error).toMatch(/highest power down/);
    expect(parseCoefficients('0 1 2').error).toBe('The first coefficient (the highest power) cannot be 0.');
    expect(parseCoefficients('1 x 2').error).toBe('"x" is not a number.');
    expect(parseCoefficients(Array(12).fill('1').join(' ')).error).toMatch(/degree 10 or less/);
    expect(showPoly([1, 0, -2.5, 1])).toBe('s³ − 2.5s + 1');
    expect(showPoly([-1, 1])).toBe('−s + 1');
  });
});

describe('roots', () => {
  it('finds real and complex roots', () => {
    const r = polyRoots([1, -6, 11, -6]);
    expect(r.map((z) => Math.round(z.re * 1e6) / 1e6)).toEqual([3, 2, 1]);
    const c = polyRoots([1, 2, 5]);
    expect(c[0]!.re).toBeCloseTo(-1, 9);
    expect(Math.abs(c[0]!.im)).toBeCloseTo(2, 9);
  });
});

describe('discrete convolution', () => {
  it('the textbook x = {1, 2, 3}, h = {1, 1, 1}', () => {
    const r = convolve([1, 2, 3], 0, [1, 1, 1], 0);
    expect(r.y).toEqual([1, 3, 6, 5, 3]);
    expect(r).toMatchObject({ start: 0, end: 4, sequence: '{1↑, 3, 6, 5, 3}' });
    expect(r.steps[2]).toBe('y[2] = 1×1 + 2×1 + 3×1 = 6');
    expect(r.table).toEqual([['', '1', '2', '3'], ['1', '1', '2', '3'], ['1', '1', '2', '3'], ['1', '1', '2', '3']]);
    expect(r.checks).toEqual(['Length = 3 + 3 − 1 = 5 samples, from n = 0 to n = 4.', 'Check: sum of y = 18, which equals (sum of x) × (sum of h) = 6 × 3.']);
  });
  it('sequences that start before n = 0', () => {
    const r = convolve([1, 2, 3, 4], -1, [2, -1, 1], -1);
    expect(r.y).toEqual([2, 3, 5, 7, -1, 4]);
    expect(r).toMatchObject({ start: -2, end: 3, sequence: '{2, 3, 5↑, 7, −1, 4}' });
    expect(r.steps[0]).toBe('y[−2] = 1×2 = 2');
  });
  it('is commutative and an impulse copies the signal', () => {
    expect(convolve([3, -1, 2], 0, [1, 4], 0).y).toEqual(convolve([1, 4], 0, [3, -1, 2], 0).y);
    expect(convolve([3, -1, 2], 2, [1], 0)).toMatchObject({ y: [3, -1, 2], start: 2 });
    expect(convolve([0.5, 0.25], 0, [0.2, 0.4], 0).y).toEqual([0.1, 0.25, 0.1]);
  });
  it('reads sequences', () => {
    expect(parseSequence('{1, 2, −3}', 'x[n]').values).toEqual([1, 2, -3]);
    expect(parseSequence('', 'x[n]').error).toBe('Type the samples of x[n], separated by spaces or commas.');
    expect(parseSequence('1 a', 'h[n]').error).toBe('"a" in h[n] is not a number.');
    expect(parseSequence(Array(17).fill('1').join(' '), 'x[n]').error).toMatch(/at most 16 samples/);
  });
});
