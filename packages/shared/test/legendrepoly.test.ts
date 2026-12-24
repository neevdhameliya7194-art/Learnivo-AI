import { describe, expect, it } from 'vitest';
import { gaussLegendre } from '../src/gaussquad';
import { legendreCoefs, legendreValues, legFracText, parseLegendrePoly, solveLegendrePoly } from '../src/legendrepoly';

const run = (n: string, x: string, f: string) => {
  const p = parseLegendrePoly(n, x, f);
  if (!p.values) throw new Error(p.error);
  return solveLegendrePoly(p.values);
};
const at = (cs: readonly number[], x: number) => cs.reduceRight((a, c) => a * x + c, 0);
const P = (n: number, x: number) => {
  const { coefs, denom } = legendreCoefs(n);
  return at(coefs, x) / denom;
};

describe('Legendre polynomials', () => {
  it('the table in every textbook', () => {
    const polys = [0, 1, 2, 3, 4, 5, 6].map((n) => run(String(n), '0', '1').poly);
    expect(polys).toEqual(['1', 'x', '(3x² − 1)/2', '(5x³ − 3x)/2', '(35x⁴ − 30x² + 3)/8', '(63x⁵ − 70x³ + 15x)/8', '(231x⁶ − 315x⁴ + 105x² − 5)/16']);
  });

  it('values by recurrence, and the standard series', () => {
    const r = run('3', '0.5', '1 0 0 0');
    expect(r.answer).toBe('P3(x) = (5x³ − 3x)/2, and P3(0.5) = −0.4375.');
    expect(r.recurrence[2]).toBe('P2 = (3·x·P1 − 1·P0)/2 = (3 × 0.5 × 0.5 − 1 × 1)/2 = −0.125.');
    expect(r.seriesText).toBe('(2/5)P3 + (3/5)P1');
    expect(legFracText(r.norm)).toBe('2/7');
    expect(run('2', '0', '1 0 0').seriesText).toBe('(2/3)P2 + (1/3)P0');
    expect(run('2', '0', '4 6 7 2').seriesText).toBe('(8/5)P3 + 4P2 + (47/5)P1 + 4P0');
    expect(run('2', '0', '-1 0').seriesText).toBe('−P1');
    expect(run('2', '0', '0').seriesText).toBe('0');
  });

  it('coefficients and recurrence agree; P(1) = 1; parity', () => {
    for (let n = 0; n <= 8; n++) {
      for (let x = -1; x <= 1.0001; x += 0.125) {
        expect(P(n, x)).toBeCloseTo(legendreValues(n, x)[n]!, 10);
        expect(P(n, -x)).toBeCloseTo((n % 2 ? -1 : 1) * P(n, x), 10);
      }
      expect(P(n, 1)).toBeCloseTo(1, 12);
    }
  });

  it('orthogonal with norm 2/(2n + 1), by quadrature', () => {
    const g = gaussLegendre(5);
    const integral = (f: (x: number) => number) => {
      // Five points on each of 20 panels.
      let sum = 0;
      for (let p = 0; p < 20; p++) g.t.forEach((t, i) => (sum += (g.w[i]! * f(-1 + 0.1 * p + 0.05 * (t + 1))) / 20));
      return sum;
    };
    for (let m = 0; m <= 8; m++) for (let n = 0; n <= m; n++) expect(integral((x) => P(m, x) * P(n, x))).toBeCloseTo(m === n ? 2 / (2 * n + 1) : 0, 9);
  });

  it('random polynomials are rebuilt from their series', () => {
    let seed = 3;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    for (let k = 0; k < 300; k++) {
      const f = Array.from({ length: 1 + rnd(7) }, () => rnd(199) - 99);
      const r = solveLegendrePoly({ n: 2, x: 0, f });
      for (const x of [-1, -0.7, 0.2, 0.9]) expect(r.series.reduce((a, c, i) => a + (c.p / c.q) * P(i, x), 0)).toBeCloseTo(at(f, x), 8);
    }
  });

  it('clear mistakes', () => {
    const e = (n: string, x: string, f: string) => parseLegendrePoly(n, x, f).error;
    for (const n of ['9', '-1', '1.5', '']) expect(e(n, '0', '1')).toBe('n is a whole number from 0 to 8.');
    for (const x of ['1.1', '', 'a']) expect(e('2', x, '1')).toBe('x is a number from −1 to 1.');
    expect(e('2', '0', ' ')).toBe('Type the coefficients of f, highest power first, such as 1 0 0 for x².');
    for (const f of ['1.5', '100', 'x']) expect(e('2', '0', f)).toBe('The coefficients of f are whole numbers from −99 to 99.');
    expect(e('2', '0', '1 0 0 0 0 0 0 0')).toBe('f can have degree 6 at most.');
    expect(parseLegendrePoly('2', '0', '0 0 1 2').values!.f).toEqual([2, 1]);
  });
});
