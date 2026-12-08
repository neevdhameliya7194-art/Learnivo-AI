import { describe, expect, it } from 'vitest';
import { costOf, gradientDescent, parseGdPoints, parseGdSettings, showG } from '../src/gradient';

const line: [number, number][] = [[1, 2], [2, 4], [3, 6]];

describe('gradient descent for a line', () => {
  it('first step on y = 2x from w = 0, b = 0 with rate 0.1 (1/2n cost)', () => {
    const r = gradientDescent(line, { w: 0, b: 0, rate: 0.1, steps: 2, form: 'half' });
    const s = r.steps[0]!;
    expect(s.rows.map((x) => x.error)).toEqual([-2, -4, -6]);
    expect(s.cost).toBeCloseTo(56 / 6, 12);
    expect(s.dw).toBeCloseTo(-28 / 3, 12);
    expect(s.db).toBeCloseTo(-4, 12);
    expect(s.newW).toBeCloseTo(0.93333, 4);
    expect(s.newB).toBeCloseTo(0.4, 12);
    expect(s.working).toEqual(['∂J/∂w = (1/3) × Σ(ŷ − y)x = (1/3) × −28 = −9.3333', '∂J/∂b = (1/3) × Σ(ŷ − y) = (1/3) × −12 = −4', 'w = 0 − 0.1 × (−9.3333) = 0.9333', 'b = 0 − 0.1 × (−4) = 0.4']);
    expect(r.steps[1]!.w).toBeCloseTo(0.93333, 4);
    expect(r.cost).toBeLessThan(s.cost);
    expect(r.best).toEqual({ w: 2, b: expect.closeTo(0, 12), cost: expect.closeTo(0, 12) });
    expect(r.diverged).toBe(false);
  });
  it('the mean-squared-error form doubles the gradient', () => {
    const half = gradientDescent(line, { w: 0, b: 0, rate: 0.1, steps: 1, form: 'half' }).steps[0]!;
    const mean = gradientDescent(line, { w: 0, b: 0, rate: 0.1, steps: 1, form: 'mean' }).steps[0]!;
    expect(mean.dw).toBeCloseTo(2 * half.dw, 12);
    expect(mean.cost).toBeCloseTo(2 * half.cost, 12);
    expect(mean.working[0]).toBe('∂J/∂w = (2/3) × Σ(ŷ − y)x = (2/3) × −28 = −18.6667');
  });
  it('converges to the least-squares line, and says so', () => {
    const data: [number, number][] = [[1, 3], [2, 5], [3, 7], [4, 9]];
    const r = gradientDescent(data, { w: 0, b: 0, rate: 0.1, steps: 50, form: 'half' });
    expect(r.best!.w).toBeCloseTo(2, 12);
    expect(r.best!.b).toBeCloseTo(1, 12);
    expect(r.cost).toBeLessThan(0.02);
    const long = gradientDescent([[0, 1], [1, 3]], { w: 0, b: 0, rate: 1, steps: 50, form: 'half' });
    expect(long.notes).toEqual(['The line has reached the least-squares line (to 2 decimal places), so more steps change almost nothing.']);
  });
  it('a learning rate that is too large is reported, and a tiny one too', () => {
    const big = gradientDescent(line, { w: 0, b: 0, rate: 1, steps: 5, form: 'half' });
    expect(big.diverged).toBe(true);
    expect(big.notes[0]).toContain('learning rate is too large');
    const huge = gradientDescent([[100, 1], [200, 5]], { w: 0, b: 0, rate: 10, steps: 50, form: 'mean' });
    expect(huge.diverged).toBe(true);
    expect(huge.steps.length).toBeLessThan(50);
    const tiny = gradientDescent(line, { w: 0, b: 0, rate: 0.0001, steps: 3, form: 'half' });
    expect(tiny.notes).toEqual(['The cost has fallen by less than 1%: the learning rate is very small, so many more steps are needed.']);
    const flat = gradientDescent([[2, 1], [2, 3]], { w: 0, b: 0, rate: 0.01, steps: 2, form: 'half' });
    expect(flat.best).toBeNull();
    expect(flat.notes).toContain('Every x is the same, so many lines fit equally well and there is no single best line.');
  });
  it('reads points and settings, and explains mistakes', () => {
    expect(parseGdPoints('(1, 2), (2,4)').pairs).toEqual([[1, 2], [2, 4]]);
    expect(parseGdPoints('1 2\n-2, .5').pairs).toEqual([[1, 2], [-2, 0.5]]);
    expect(parseGdPoints('').error).toContain('Type the data points');
    expect(parseGdPoints('(1, 2), (3)').error).toBe('"3" is not a point. Write each point as x, y.');
    expect(parseGdPoints('(1, 2)').error).toBe('Type at least 2 points.');
    expect(parseGdSettings('0', '0', '0.1', '3', 'half').settings).toEqual({ w: 0, b: 0, rate: 0.1, steps: 3, form: 'half' });
    expect(parseGdSettings('x', '0', '0.1', '3', 'half').error).toBe('The starting w must be a number, like 0.');
    expect(parseGdSettings('0', '', '0.1', '3', 'half').error).toBe('The starting b must be a number, like 0.');
    expect(parseGdSettings('0', '0', '0', '3', 'half').error).toBe('The learning rate must be more than 0.');
    expect(parseGdSettings('0', '0', '0.1', '0', 'half').error).toBe('Use at least 1 step.');
    expect(parseGdSettings('0', '0', '0.1', '51', 'half').error).toBe('Use at most 50 steps.');
    expect(parseGdSettings('0', '0', '0.1', '2.5', 'half').error).toBe('The number of steps must be a whole number, like 3.');
    expect(showG(-0.00001)).toBe('0');
    expect(showG(-9.33333)).toBe('−9.3333');
    expect(showG(Infinity)).toBe('too large');
  });
  it('random data with a safe rate: the cost never rises, and the gradient matches a numerical slope', () => {
    let seed = 13;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 6);
      const data: [number, number][] = Array.from({ length: n }, () => [Math.floor(rnd() * 9) - 4, Math.floor(rnd() * 21) - 10]);
      const form = t % 2 ? 'half' : 'mean';
      const sumXX = data.reduce((s, p) => s + p[0] * p[0] + 1, 0);
      const rate = n / (2 * sumXX + 1); // below 1/L for both forms
      const r = gradientDescent(data, { w: rnd() * 4 - 2, b: rnd() * 4 - 2, rate, steps: 10, form });
      for (let i = 1; i < r.steps.length; i++) expect(r.steps[i]!.cost).toBeLessThanOrEqual(r.steps[i - 1]!.cost + 1e-9);
      expect(r.diverged).toBe(false);
      const s = r.steps[0]!;
      const h = 1e-6;
      expect((costOf(data, s.w + h, s.b, form) - costOf(data, s.w - h, s.b, form)) / (2 * h)).toBeCloseTo(s.dw, 4);
      expect((costOf(data, s.w, s.b + h, form) - costOf(data, s.w, s.b - h, form)) / (2 * h)).toBeCloseTo(s.db, 4);
    }
  });
});
