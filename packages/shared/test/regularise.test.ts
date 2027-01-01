import { describe, expect, it } from 'vitest';
import { REGULARISE_LIMITS, parseRegularise, regulariseLine, regulariseShow, solveRegularise } from '../src/regularise';
import { practiceSet } from '../src/labPractice';

const run = (x: string, y: string, lambda: string) => {
  const p = parseRegularise(x, y, lambda);
  if (!p.values) throw new Error(p.error);
  return solveRegularise(p.values);
};

describe('Ridge and lasso: shrinking a slope', () => {
  it('five points with λ = 4', () => {
    const r = run('1 2 3 4 5', '2 3 5 4 7', '4');
    expect(r.meanX).toBe(3);
    expect(r.meanY).toBeCloseTo(4.2, 9);
    expect(r.sxx).toBe(10);
    expect(r.sxy).toBe(11);
    expect(r.ols.slope).toBe(1.1);
    expect(r.ols.intercept).toBe(0.9);
    expect(r.ols.sse).toBeCloseTo(2.7, 8);
    expect(r.ridge.slope).toBeCloseTo(11 / 14, 8);
    expect(r.lasso.slope).toBe(0.9);
    expect(r.lasso.intercept).toBe(1.5);
    expect(r.lassoZeroAt).toBe(22);
    expect(r.lassoIsZero).toBe(false);
    expect(r.answer).toBe('With λ = 4 the least-squares slope 1.1 shrinks to 0.7857 under ridge (L2) and to 0.9 under lasso (L1). Lines: least squares y = 1.1x + 0.9; ridge y = 0.7857x + 1.843; lasso y = 0.9x + 1.5. Lasso would switch this feature off completely once λ reaches 22.');
    expect(r.steps).toEqual([
      'Means: x̄ = 3, ȳ = 4.2 (5 points).',
      'Sxx = Σ(x − x̄)² = 10; Sxy = Σ(x − x̄)(y − ȳ) = 11.',
      'Least squares: w = Sxy/Sxx = 11/10 = 1.1; b = ȳ − w·x̄ = 0.9; squared error 2.7.',
      'Ridge: w = Sxy/(Sxx + λ) = 11/14 = 0.7857; b = 1.843; squared error 3.688.',
      'Lasso: w = sign(Sxy) × max(|Sxy| − λ/2, 0)/Sxx = max(11 − 2, 0)/10 = 0.9; b = 1.5; squared error 3.1.',
      'Shrinkage: ridge keeps 71.43% of the least-squares slope and lasso keeps 81.82%. Lasso reaches exactly 0 at λ = 2|Sxy| = 22; ridge never does.',
    ]);
  });

  it('a large λ makes lasso exactly 0 while ridge stays above 0', () => {
    const r = run('1 2 3 4 5', '2 3 5 4 7', '25');
    expect(r.lasso.slope).toBe(0);
    expect(r.lassoIsZero).toBe(true);
    expect(r.lasso.line).toBe('y = 4.2');
    expect(r.lasso.sse).toBeCloseTo(r.syy, 9);
    expect(r.ridge.slope).toBeGreaterThan(0);
    expect(r.answer).toBe('With λ = 25 the least-squares slope 1.1 shrinks to 0.3143 under ridge (L2) and to exactly 0 under lasso (L1), which switches the feature off because λ is at least 2|Sxy| = 22. Lines: least squares y = 1.1x + 0.9; ridge y = 0.3143x + 3.257; lasso y = 4.2.');
    expect(run('1 2 3 4 5', '2 3 5 4 7', '22').lassoIsZero).toBe(true);
    expect(run('1 2 3 4 5', '2 3 5 4 7', '21.9').lassoIsZero).toBe(false);
  });

  it('a falling line keeps its sign', () => {
    const r = run('0 1 2 3', '9 6 5 2', '5');
    expect(r.ols.slope).toBe(-2.2);
    expect(r.ridge.slope).toBe(-1.1);
    expect(r.lasso.slope).toBe(-1.7);
    expect(r.steps[4]).toBe('Lasso: w = sign(Sxy) × max(|Sxy| − λ/2, 0)/Sxx = −max(11 − 2.5, 0)/5 = −1.7; b = 8.05; squared error 2.05.');
    expect(r.answer).toBe('With λ = 5 the least-squares slope −2.2 shrinks to −1.1 under ridge (L2) and to −1.7 under lasso (L1). Lines: least squares y = −2.2x + 8.8; ridge y = −1.1x + 7.15; lasso y = −1.7x + 8.05. Lasso would switch this feature off completely once λ reaches 22.');
  });

  it('λ = 0 and a zero slope are explained', () => {
    expect(run('1 2 3 4 5', '2 3 5 4 7', '0').answer).toBe('With λ = 0 there is no penalty, so ridge and lasso both give the least-squares line y = 1.1x + 0.9. Lasso would switch this feature off completely once λ reaches 22.');
    const flat = run('1 2 3', '4 1 4', '3');
    expect(flat.answer).toBe('The least-squares slope is already 0 (x and y do not rise or fall together), so no penalty changes it: all three lines are y = 3.');
    expect(flat.steps[5]).toBe('The least-squares slope is already 0, so there is nothing to shrink.');
  });

  it('matches a brute-force search for the minimum of each penalised cost', () => {
    let seed = 2024;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let t = 0; t < 60; t++) {
      const n = 3 + Math.floor(rnd() * 6);
      const xs = Array.from({ length: n }, (_, i) => i + Math.floor(rnd() * 3));
      const ys = Array.from({ length: n }, () => Math.floor(rnd() * 21) - 10);
      if (xs.every((v) => v === xs[0])) continue;
      const lambda = Math.floor(rnd() * 30);
      const r = solveRegularise({ xs, ys, lambda });
      // Cost with the best intercept for a given slope (b = ȳ − w·x̄).
      const cost = (w: number, penalty: (w: number) => number) => xs.reduce((s, x, i) => s + (ys[i]! - r.meanY - w * (x - r.meanX)) ** 2, 0) + penalty(w);
      const best = (penalty: (w: number) => number) => {
        let lo = -50;
        let hi = 50;
        for (let k = 0; k < 200; k++) {
          const a = lo + (hi - lo) / 3;
          const b = hi - (hi - lo) / 3;
          if (cost(a, penalty) < cost(b, penalty)) hi = b;
          else lo = a;
        }
        return (lo + hi) / 2;
      };
      expect(r.ols.slope).toBeCloseTo(best(() => 0), 5);
      expect(r.ridge.slope).toBeCloseTo(best((w) => lambda * w * w), 5);
      expect(r.lasso.slope).toBeCloseTo(best((w) => lambda * Math.abs(w)), 5);
      expect(Math.abs(r.ridge.slope)).toBeLessThanOrEqual(Math.abs(r.ols.slope) + 1e-9);
      expect(Math.abs(r.lasso.slope)).toBeLessThanOrEqual(Math.abs(r.ols.slope) + 1e-9);
      expect(r.ridge.sse).toBeGreaterThanOrEqual(r.ols.sse - 1e-6);
      expect(r.lasso.sse).toBeGreaterThanOrEqual(r.ols.sse - 1e-6);
      // The reported squared error is the real one.
      for (const f of [r.ols, r.ridge, r.lasso]) expect(f.sse).toBeCloseTo(xs.reduce((s, x, i) => s + (ys[i]! - f.slope * x - f.intercept) ** 2, 0), 4);
    }
  });

  it('writes lines and numbers cleanly', () => {
    expect(regulariseLine(1.1, 0.9)).toBe('y = 1.1x + 0.9');
    expect(regulariseLine(-2, -3)).toBe('y = −2x − 3');
    expect(regulariseLine(1, 0)).toBe('y = x');
    expect(regulariseLine(-1, 2)).toBe('y = −x + 2');
    expect(regulariseLine(0, 4.2)).toBe('y = 4.2');
    expect(regulariseShow(-11 / 14)).toBe('−0.7857');
    expect(regulariseShow(0.1 + 0.2)).toBe('0.3');
  });

  it('accepts commas, a proper minus sign and decimals', () => {
    expect(parseRegularise('−1, 0, 1', '-2; 0; 2', '1.5').values).toEqual({ xs: [-1, 0, 1], ys: [-2, 0, 2], lambda: 1.5 });
    expect(parseRegularise('1 2 3', '1 2 3', '−0').values!.lambda).toBe(0);
    expect(parseRegularise(Array.from({ length: REGULARISE_LIMITS.maxPoints }, (_, i) => i).join(' '), Array.from({ length: 10 }, () => 1).join(' '), '1').values!.xs).toHaveLength(10);
  });

  it('explains every mistake', () => {
    const lam = 'Type the penalty λ as a number from 0 to 10000, such as 4 or 0.5.';
    expect(parseRegularise('1 2', '1 2', '1').error).toBe('Type 3 to 10 x values separated by spaces, such as 1 2 3 4 5.');
    expect(parseRegularise('1 2 3 4 5 6 7 8 9 10 11', '1', '1').error).toBe('Type 3 to 10 x values separated by spaces, such as 1 2 3 4 5.');
    expect(parseRegularise('1 2 a', '1 2 3', '1').error).toBe('"a" in the x values is not a number. Use numbers such as 3, −1.5 or 0.25.');
    expect(parseRegularise('1 2 3', '1 b 3', '1').error).toBe('"b" in the y values is not a number. Use numbers such as 3, −1.5 or 0.25.');
    expect(parseRegularise('1 2 3', '1 2', '1').error).toBe('There are 3 x values but 2 y values. Every point needs one of each.');
    expect(parseRegularise('1 2 3', '1', '1').error).toBe('There are 3 x values but 1 y value. Every point needs one of each.');
    expect(parseRegularise('2 2 2', '1 2 3', '1').error).toBe('All the x values are equal, so no slope can be fitted. Use at least two different x values.');
    expect(parseRegularise('1 2 5000', '1 2 3', '1').error).toBe('Keep every x value between −1000 and 1000.');
    expect(parseRegularise('1 2 3', '1 2 -5000', '1').error).toBe('Keep every y value between −1000 and 1000.');
    expect(parseRegularise('1 2 3', '1 2 3', '-1').error).toBe(lam);
    expect(parseRegularise('1 2 3', '1 2 3', 'x').error).toBe(lam);
    expect(parseRegularise('1 2 3', '1 2 3', '').error).toBe(lam);
    expect(parseRegularise('1 2 3', '1 2 3', '20000').error).toBe(lam);
  });

  it('practice questions are answerable and match the formulas', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const q of practiceSet(seed, 5, ['regularise'])) {
        if (q.kind !== 'number' || q.value === undefined || q.tolerance === undefined) throw new Error('not a numeric question');
        expect(Math.abs(Number(q.answer) - q.value)).toBeLessThanOrEqual(q.tolerance);
        const pts = [...q.prompt[0]!.matchAll(/\((−?\d+), (−?\d+)\)/g)].map((m) => [Number(m[1]!.replace('−', '-')), Number(m[2]!.replace('−', '-'))] as const);
        expect(pts.length).toBeGreaterThanOrEqual(4);
        const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        const sxx = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
        const sxy = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0);
        const lam = Number(q.prompt[1]!.match(/λ = (\d+)/)?.[1] ?? 0);
        const expected = q.ask.startsWith('Ridge') ? sxy / (sxx + lam) : q.ask.startsWith('Lasso') ? (Math.sign(sxy) * Math.max(Math.abs(sxy) - lam / 2, 0)) / sxx : q.ask.startsWith('Smallest') ? 2 * Math.abs(sxy) : sxy / sxx;
        expect(q.value).toBeCloseTo(expected, 6);
      }
    }
  });
});
