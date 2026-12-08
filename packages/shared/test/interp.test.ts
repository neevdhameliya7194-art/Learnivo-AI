import { describe, expect, it } from 'vitest';
import { interpolate, parseInterpPoints, showQDecimal } from '../src/interp';
import { parseQ, q, showQ } from '../src/mathlab';

const run = (points: string, x: string) => interpolate(parseInterpPoints(points).points!, parseQ(x)!);

describe('polynomial interpolation', () => {
  it('four points of x³: the table, both forms and a value', () => {
    const r = run('(1, 1), (2, 8), (3, 27), (4, 64)', '2.5');
    expect(r.columns.map((col) => col.map(showQ))).toEqual([['1', '8', '27', '64'], ['7', '19', '37'], ['6', '9'], ['1']]);
    expect(r.newtonForm).toBe('P(x) = 1 + 7(x − 1) + 6(x − 1)(x − 2) + (x − 1)(x − 2)(x − 3)');
    expect(r.polynomial).toBe('P(x) = x^3');
    expect(r.degree).toBe(3);
    expect(showQ(r.value)).toBe('125/8');
    expect(showQDecimal(r.value)).toBe('125/8 ≈ 15.625');
    expect(r.spacing && showQ(r.spacing)).toBe('1');
    expect(r.notes).toEqual(['The x values are equally spaced (h = 1), so the Newton forward or backward difference formula would give the same polynomial.']);
  });
  it('Lagrange terms with the numbers in', () => {
    const r = run('0, 1\n1, 3\n3, 55', '2');
    expect(r.lagrange.map((t) => t.working)).toEqual([
      'L0 = (2 − 1)(2 − 3) / (0 − 1)(0 − 3) = -1 / 3 = -1/3',
      'L1 = (2 − 0)(2 − 3) / (1 − 0)(1 − 3) = -2 / -2 = 1',
      'L2 = (2 − 0)(2 − 1) / (3 − 0)(3 − 1) = 2 / 6 = 1/3',
    ]);
    expect(r.valueText).toBe('P(2) = 1 × (-1/3) + 3 × 1 + 55 × 1/3 = 21');
    expect(r.polynomial).toBe('P(x) = 8x^2 − 6x + 1');
    expect(r.newtonForm).toBe('P(x) = 1 + 2x + 8x(x − 1)');
    expect(r.spacing).toBeNull();
    expect(r.notes).toEqual([]);
  });
  it('fractions, negative x values, a lower degree and extrapolation', () => {
    const line = run('1, 2\n2, 4\n3, 6', '10');
    expect(line.polynomial).toBe('P(x) = 2x');
    expect(line.degree).toBe(1);
    expect(line.notes[0]).toBe('3 points could need degree 2, but these lie on a polynomial of degree 1: the higher divided differences are 0.');
    expect(line.notes[1]).toBe('x = 10 is outside the given points (1 to 3), so this is extrapolation and may be far from the true value.');
    const f = run('-1, 1/2\n0, 0\n2, 2', '1');
    expect(f.polynomial).toBe('P(x) = (1/2)x^2');
    expect(f.newtonForm).toBe('P(x) = (1/2) − (1/2)(x + 1) + (1/2)(x + 1)x');
    expect(showQ(f.value)).toBe('1/2');
    const two = run('2, 5\n4, 9', '3');
    expect(two.polynomial).toBe('P(x) = 2x + 1');
    expect(showQ(two.value)).toBe('7');
    const flat = run('1, 4\n2, 4', '7');
    expect(flat.polynomial).toBe('P(x) = 4');
    expect(run('0, 0\n1, 0', '5').polynomial).toBe('P(x) = 0');
    expect(run('0, 0\n1, -1\n2, -4', '3').polynomial).toBe('P(x) = −x^2');
  });
  it('explains mistakes', () => {
    expect(parseInterpPoints('').error).toBe('Type the points, one per line, like 1, 1.');
    expect(parseInterpPoints('1, 2').error).toBe('Give at least 2 points.');
    expect(parseInterpPoints('1, 2\n3').error).toBe('"3" is not a point. Write each point as x, y.');
    expect(parseInterpPoints('1, 2\n3, a').error).toBe('"3, a" has something that is not a number. Use numbers like 2, -1.5 or 3/4.');
    expect(parseInterpPoints('1, 2\n1.0, 5').error).toBe('x = 1 is given twice. Each x can have only one y.');
    expect(parseInterpPoints('1,1\n2,2\n3,3\n4,4\n5,5\n6,6\n7,7\n8,8').error).toBe('Use at most 7 points.');
    expect(parseInterpPoints('1 2; 3 4').points).toHaveLength(2);
  });
  it('random points: the polynomial passes through every point and all three forms agree', () => {
    let seed = 13;
    const rnd = (lo: number, hi: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return lo + (seed % (hi - lo + 1));
    };
    const evalPoly = (c: ReturnType<typeof run>['coefficients'], x: ReturnType<typeof q>) => {
      let acc = q(0);
      for (let k = c.length - 1; k >= 0; k--) acc = q(acc.n * x.n * c[k]!.d + c[k]!.n * acc.d * x.d, acc.d * x.d * c[k]!.d);
      return acc;
    };
    for (let t = 0; t < 300; t++) {
      const n = rnd(2, 7);
      const xs = new Set<number>();
      while (xs.size < n) xs.add(rnd(-8, 8));
      const pts = [...xs].map((x) => ({ x: q(x, rnd(1, 3)), y: q(rnd(-20, 20), rnd(1, 4)) }));
      // Dividing by different numbers can make two x values equal; skip those.
      if (new Set(pts.map((p) => showQ(p.x))).size !== n) continue;
      const at = q(rnd(-30, 30), rnd(1, 5));
      const r = interpolate(pts, at);
      for (const p of pts) {
        expect(showQ(evalPoly(r.coefficients, p.x))).toBe(showQ(p.y));
        expect(showQ(interpolate(pts, p.x).value)).toBe(showQ(p.y));
      }
      expect(showQ(evalPoly(r.coefficients, at))).toBe(showQ(r.value));
      expect(r.degree).toBeLessThanOrEqual(n - 1);
      // Lagrange basis values always add up to 1.
      const sum = r.lagrange.reduce((acc, term) => q(acc.n * term.basis.d + term.basis.n * acc.d, acc.d * term.basis.d), q(0));
      expect(showQ(sum)).toBe('1');
    }
  });
});
