import { describe, expect, it } from 'vitest';
import { evalExact, parseExact, showExact, showExactTerms, solveExact } from '../src/exactode';

const run = (m: string, n: string, x0 = '1', y0 = '1') => {
  const p = parseExact({ m, n, x0, y0 });
  if (!p.values) throw new Error(p.error);
  return solveExact(p.values);
};
const error = (m: string, n = 'x', x0 = '1', y0 = '1') => parseExact({ m, n, x0, y0 }).error;

describe('Exact differential equations', () => {
  it('(2xy + 3) dx + (x² + 4y) dy = 0 gives x²y + 3x + 2y² = C', () => {
    const r = run('2xy + 3', 'x^2 + 4y');
    expect(r.exact).toBe(true);
    expect(showExactTerms(r.F)).toBe('x²y + 3x + 2y²');
    expect([r.C, r.slope]).toEqual([6, -1]);
    expect(r.answer).toBe('Exact. Solution: x²y + 3x + 2y² = C, with C = 6 through (1, 1).');
  });

  it('factors in x alone, in y alone, and with logarithms', () => {
    // (3xy + y²) dx + (x² + xy) dy: factor x, giving x³y + x²y²/2
    const r = run('3xy + y^2', 'x^2 + xy');
    expect(r.factor).toEqual({ a: 1, b: 0 });
    expect(showExactTerms(r.F)).toBe('x³y + (1/2)x²y²');
    // y dx − x dy: factor x⁻², giving −y/x
    const q = run('y', '-x');
    expect(q.factor).toEqual({ a: -2, b: 0 });
    expect(showExactTerms(q.F)).toBe('−x⁻¹y');
    // (x² + y² + x) dx + xy dy: the textbook factor x
    expect(run('x^2 + y^2 + x', 'xy').factor).toEqual({ a: 1, b: 0 });
    // y² dx + (xy + 1) dy: factor 1/y gives xy + ln y
    const l = run('y^2', 'xy + 1');
    expect(l.factor).toEqual({ a: 0, b: -1 });
    expect(showExactTerms(l.F)).toBe('xy + ln y');
    // (x + y) dx − x dy: factor x⁻² gives ln x − y/x
    expect(showExactTerms(run('x + y', '-x').F)).toBe('ln x − x⁻¹y');
  });

  it('a factor in both variables: (y² + 2x²y) dx + (2x³ − xy) dy, textbook x^(−5/2)·y^(−1/2)', () => {
    const r = run('y^2 + 2x^2y', '2x^3 - xy');
    expect(r.factor!.a).toBeCloseTo(-2.5, 12);
    expect(r.factor!.b).toBeCloseTo(-0.5, 12);
    expect(r.answer).toContain('x^(−5/2)y^(−1/2) makes it exact');
  });

  it('says so when no such factor exists, or the point is outside the solution', () => {
    const r = run('y + 1', 'x^2 + y');
    expect([r.factor, r.exact]).toEqual([null, false]);
    expect(r.answer).toBe('Not exact, and no integrating factor x^a·y^b exists. Another method is needed.');
    expect(run('y', '-x', '0', '1').C).toBeNull();
    expect(run('x', 'y', '1', '0').lines.at(-1)).toContain('where the curve is vertical');
    expect(run('x', 'y', '0', '0').lines.at(-1)).toContain('the direction is not fixed');
  });

  it('F built from random polynomials is found again, and its gradient is the multiplied equation', () => {
    let seed = 21;
    const rnd = (a: number, b: number) => a + (seed = (seed * 1103515245 + 12345) % 2147483648) % 1000003 % (b - a + 1);
    let factored = 0;
    for (let t = 0; t < 500; t++) {
      // F = Σ c x^p y^q with p, q ≥ 1, divided by a common power of x and y.
      const F = Array.from({ length: 3 }, () => ({ coef: rnd(1, 5), px: rnd(1, 4), py: rnd(1, 4) }));
      const M = F.map((f) => ({ coef: f.coef * f.px, px: f.px - 1, py: f.py }));
      const N = F.map((f) => ({ coef: f.coef * f.py, px: f.px, py: f.py - 1 }));
      const [cx, cy] = [rnd(0, Math.min(...M.map((m) => m.px))), rnd(0, Math.min(...N.map((n) => n.py)))];
      const poly = (ts: { coef: number; px: number; py: number }[]) => ts.map((x) => `${x.coef}x^${x.px - cx}y^${x.py - cy}`).join('+');
      const r = run(poly(M), poly(N), '1', '1');
      expect(r.factor).not.toBeNull();
      if (!r.exact) factored += 1;
      for (const [x, y] of [[1.3, 0.7], [0.6, 1.9]] as const) {
        const h = 1e-5;
        const mu = x ** r.factor!.a * y ** r.factor!.b;
        const gx = (evalExact(r.F, x + h, y) - evalExact(r.F, x - h, y)) / (2 * h);
        const gy = (evalExact(r.F, x, y + h) - evalExact(r.F, x, y - h)) / (2 * h);
        const [m, n] = [mu * evalExact(r.input.M, x, y), mu * evalExact(r.input.N, x, y)];
        expect(Math.abs(gx - m)).toBeLessThan(1e-5 * (1 + Math.abs(m)));
        expect(Math.abs(gy - n)).toBeLessThan(1e-5 * (1 + Math.abs(n)));
      }
    }
    expect(factored).toBeGreaterThan(50);
  });

  it('numbers and mistakes', () => {
    expect([showExact(-2.5), showExact(1 / 3), showExact(0), showExact(Math.PI)]).toEqual(['−5/2', '1/3', '0', '3.142']);
    expect(error('')).toBe('M should be a sum of terms like 3x^2y - 2y + 5.');
    expect(error('sin x')).toBe('M should be a sum of terms like 3x^2y - 2y + 5.');
    expect(error('x', 'x +')).toBe('N should be a sum of terms like 3x^2y - 2y + 5.');
    expect(error('x+y+1+x^2+y^2+xy+x^3')).toBe('M may have at most 6 terms.');
    expect(error('x^7')).toBe('Powers in M may be at most 6.');
    expect(error('x', 'y - y')).toBe('N is zero. Both parts are needed.');
    expect(error('x', 'y', '11')).toBe('The starting point must have x and y from −10 to 10.');
  });
});
