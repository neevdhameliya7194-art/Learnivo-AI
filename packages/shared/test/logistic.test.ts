import { describe, expect, it } from 'vitest';
import { crossEntropy, parseLogistic, sigmoid, solveLogistic } from '../src/logistic';

const run = (...a: Parameters<typeof parseLogistic>) => {
  const p = parseLogistic(...a);
  if (!p.values) throw new Error(p.error);
  return solveLogistic(p.values);
};

const HOURS = '0.5 0\n1 0\n1.5 0\n2 0\n2.5 1\n3 0\n3.5 1\n4 1\n4.5 1\n5 1';

describe('Logistic regression', () => {
  it('sigmoid and loss basics', () => {
    expect(sigmoid(0)).toBe(0.5);
    expect(sigmoid(800)).toBe(1);
    expect(sigmoid(-800)).toBe(0);
    expect(crossEntropy([{ x: 1, y: 1 }, { x: 2, y: 0 }], 0, 0)).toBeCloseTo(Math.LN2, 12);
  });

  it('the loss never rises with a small learning rate, and the boundary sits between the classes', () => {
    const r = run(HOURS, '0.1', '2000');
    for (let i = 1; i < r.history.length; i++) expect(r.history[i]!.loss).toBeLessThanOrEqual(r.history[i - 1]!.loss + 1e-12);
    expect(r.w).toBeGreaterThan(0);
    expect(r.boundary!).toBeGreaterThan(2);
    expect(r.boundary!).toBeLessThan(3.5);
    expect(r.correct).toBe(8);
    expect(r.separable).toBe(false);
  });

  it('matches the gradient: at the trained point the gradient is close to zero', () => {
    const r = run(HOURS, '0.5', '5000');
    const pts = r.input.points;
    let gw = 0;
    let gb = 0;
    for (const p of pts) {
      gw += (sigmoid(r.w * p.x + r.b) - p.y) * p.x;
      gb += sigmoid(r.w * p.x + r.b) - p.y;
    }
    expect(Math.abs(gw / pts.length)).toBeLessThan(1e-3);
    expect(Math.abs(gb / pts.length)).toBeLessThan(1e-3);
  });

  it('separable data and clear mistakes', () => {
    expect(run('1 0\n2 0\n3 1\n4 1', '1', '500').separable).toBe(true);
    expect(parseLogistic('1 0', '0.1', '10').error).toBe('Type at least two points, one per line, as x and then 0 or 1 (such as 2.5 1).');
    expect(parseLogistic('1 0\n2 2', '0.1', '10').error).toBe('Line 2 ("2 2") should be a number x and a class 0 or 1, such as 2.5 1.');
    expect(parseLogistic('1 0\n2 0', '0.1', '10').error).toBe('Include at least one point of each class, 0 and 1.');
    expect(parseLogistic('1 0\n2 1', '0', '10').error).toBe('The learning rate must be more than 0 and at most 10, such as 0.1.');
    expect(parseLogistic('1 0\n2 1', '0.1', '0').error).toBe('Train for 1 to 5000 epochs (a whole number).');
  });
});
