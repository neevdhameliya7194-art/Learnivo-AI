import { describe, expect, it } from 'vitest';
import { evalOverfit, looMeanOverfit, parseOverfit, polyFitOverfit, showOverfit, showPolyOverfit, solveOverfit } from '../src/overfit';

const PARABOLA = '0 2.3\n1 −0.2\n2 −1.6\n3 −2.7\n4 −1.9\n5 −0.6\n6 1.8\n7 6.1\n8 9.8\n9 14.9';

function solve(points: string, deg: string, folds: string) {
  const p = parseOverfit(points, deg, folds);
  expect(p.error).toBeUndefined();
  return solveOverfit(p.values!);
}

describe('overfitting and cross-validation', () => {
  it('picks degree 2 for a noisy parabola and shows overfitting above it', () => {
    const r = solve(PARABOLA, '6', '5');
    expect(r.best).toBe(2);
    expect(r.answer).toBe('Pick degree 2: its 5-fold cross-validation error 0.1767 is the lowest. Training error keeps falling to 0.03889 at degree 6, but cross-validation error rises to 3.819: higher degrees overfit.');
    expect(showPolyOverfit(r.degrees[2]!.coeffs)).toBe('y = 0.4947x² − 3.018x + 2.271');
    expect(showOverfit(r.degrees[0]!.train)).toBe('29.98');
  });

  it('labels k = n as leave-one-out', () => {
    const r = solve('0 1\n1 2.2\n2 2.8\n3 4.1\n4 4.9\n5 6.2', '3', '6');
    expect(r.looLabel).toBe('leave-one-out');
    expect(r.best).toBe(1);
  });

  it('training error never rises with degree (nested models)', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 30; t++) {
      const n = 8 + Math.floor(rnd() * 10);
      const pts = Array.from({ length: n }, (_, i) => `${i} ${(rnd() * 20 - 10).toFixed(2)}`).join('\n');
      const r = solve(pts, '4', '3');
      for (let d = 1; d <= 4; d++) expect(r.degrees[d]!.train).toBeLessThanOrEqual(r.degrees[d - 1]!.train + 1e-9);
    }
  });

  it('recovers an exact polynomial', () => {
    const pts = [-2, -1, 0, 1, 2, 3].map((x) => ({ x, y: 2 * x ** 3 - x + 5 }));
    const c = polyFitOverfit(pts, 3);
    expect(c[0]).toBeCloseTo(5, 8);
    expect(c[1]).toBeCloseTo(-1, 8);
    expect(c[2]).toBeCloseTo(0, 8);
    expect(c[3]).toBeCloseTo(2, 8);
    expect(evalOverfit(c, 10)).toBeCloseTo(1995, 6);
  });

  it('matches the closed-form straight line and the leave-one-out shortcut for the mean', () => {
    const pts = [
      { x: 1, y: 3.2 },
      { x: 2, y: 4.9 },
      { x: 4, y: 9.1 },
      { x: 7, y: 14.9 },
      { x: 8, y: 17.1 },
    ];
    const n = pts.length;
    const sx = pts.reduce((s, p) => s + p.x, 0);
    const sy = pts.reduce((s, p) => s + p.y, 0);
    const sxx = pts.reduce((s, p) => s + p.x * p.x, 0);
    const sxy = pts.reduce((s, p) => s + p.x * p.y, 0);
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    const a = (sy - b * sx) / n;
    const c = polyFitOverfit(pts, 1);
    expect(c[0]).toBeCloseTo(a, 9);
    expect(c[1]).toBeCloseTo(b, 9);
    const r = solveOverfit({ points: pts, maxDegree: 1, folds: n });
    expect(r.degrees[0]!.cv).toBeCloseTo(looMeanOverfit(pts.map((p) => p.y)), 9);
    // Brute-force leave-one-out for the line.
    let sse = 0;
    for (let i = 0; i < n; i++) {
      const rest = pts.filter((_, j) => j !== i);
      sse += (pts[i]!.y - evalOverfit(polyFitOverfit(rest, 1), pts[i]!.x)) ** 2;
    }
    expect(r.degrees[1]!.cv).toBeCloseTo(sse / n, 9);
  });

  it('puts point i in fold i mod k', () => {
    const r = solve(PARABOLA, '2', '3');
    expect(r.degrees[0]!.folds.map((f) => f.held)).toEqual([
      [0, 3, 6, 9],
      [1, 4, 7],
      [2, 5, 8],
    ]);
  });

  it('says when no overfitting is seen', () => {
    const r = solve('-3 -14.6\n-2 0.3\n-1 2.8\n0 0.2\n1 -3.1\n2 -0.2\n3 15.3', '1', '7');
    expect(r.best).toBe(1);
    expect(r.answer).toContain('no sign of overfitting up to degree 1.');
  });

  it('formats numbers with a real minus sign', () => {
    expect(showOverfit(-0.00007692)).toBe('−7.692e−5');
    expect(showOverfit(-12.3456)).toBe('−12.35');
    expect(showOverfit(0)).toBe('0');
    expect(showPolyOverfit([0])).toBe('y = 0');
    expect(showPolyOverfit([-2, 1])).toBe('y = x − 2');
  });

  it('rejects mistakes with friendly messages', () => {
    expect(parseOverfit('1 2\n3', '1', '2').error).toBe('"3" should be two numbers: x then y.');
    expect(parseOverfit('1 2\na b', '1', '2').error).toBe('"a b" should be two numbers: x then y.');
    expect(parseOverfit('1 2\n2000 3', '1', '2').error).toBe('Keep x between −1000 and 1000 and y between −1000000 and 1000000.');
    expect(parseOverfit('1 2\n2 3\n3 4', '1', '2').error).toBe('Type at least 4 points, one per line: x then y.');
    expect(parseOverfit(Array.from({ length: 21 }, (_, i) => `${i} 1`).join('\n'), '1', '2').error).toBe('Use at most 20 points.');
    expect(parseOverfit(PARABOLA, '7', '5').error).toBe('The highest degree is a whole number from 1 to 6.');
    expect(parseOverfit(PARABOLA, '0', '5').error).toBe('The highest degree is a whole number from 1 to 6.');
    expect(parseOverfit(PARABOLA, '2', '11').error).toBe('The number of folds is a whole number from 2 to 10 (the number of points; 10 is leave-one-out).');
    expect(parseOverfit(PARABOLA, '2', '1').error).toBe('The number of folds is a whole number from 2 to 10 (the number of points; 10 is leave-one-out).');
    expect(parseOverfit('1 1\n2 2\n3 3\n4 4', '3', '2').error).toBe('Degree 3 needs at least 4 different x values in every training set, but leaving out fold 1 leaves 2. Lower the degree, add points or use more folds.');
  });
});
