import { describe, expect, it } from 'vitest';
import { OPTIMISER_KEYS, parseOptimisers, showOptimiser, solveOptimisers } from '../src/optimisers';

const form = { a: '1', b: '20', x0: '-4', y0: '2', rate: '0.05', beta: '0.9', steps: '30' };
const run = (f: Partial<typeof form> = {}) => {
  const p = parseOptimisers({ ...form, ...f });
  if (!p.values) throw new Error(p.error);
  return solveOptimisers(p.values);
};

describe('Optimisers', () => {
  it('gradient descent follows its closed form (1 − ηa)ⁿ', () => {
    const r = run({ rate: '0.03' });
    r.runs.sgd.rows.forEach((row, n) => {
      expect(row.x).toBeCloseTo(-4 * 0.97 ** n, 10);
      expect(row.y).toBeCloseTo(2 * 0.4 ** n, 10);
    });
    expect(r.limit).toBeCloseTo(0.1, 12);
    expect(r.condition).toBe(20);
  });

  it('momentum obeys w(n+1) = (1 + β − ηa)·w(n) − β·w(n−1)', () => {
    const { rows } = run().runs.momentum;
    for (let n = 1; n + 1 < rows.length; n++) {
      expect(rows[n + 1]!.x).toBeCloseTo((1.9 - 0.05) * rows[n]!.x - 0.9 * rows[n - 1]!.x, 9);
      expect(rows[n + 1]!.y).toBeCloseTo((1.9 - 1) * rows[n]!.y - 0.9 * rows[n - 1]!.y, 9);
    }
    const plain = run({ beta: '0' });
    plain.runs.momentum.rows.forEach((row, n) => expect(row.x).toBeCloseTo(plain.runs.sgd.rows[n]!.x, 12));
  });

  it('the first Adam step is η in every direction, and the first RMSProp step η/√0.1', () => {
    for (const [a, b] of [['1', '20'], ['0.01', '900']] as const) {
      const r = run({ a, b });
      expect(r.runs.adam.rows[1]!.dx).toBeCloseTo(0.05, 6);
      expect(r.runs.adam.rows[1]!.dy).toBeCloseTo(-0.05, 6);
      expect(r.runs.rmsprop.rows[1]!.dx).toBeCloseTo(0.05 / Math.sqrt(0.1), 5);
    }
  });

  it('two Adam steps by hand', () => {
    const { rows } = run({ a: '2', b: '2', x0: '1', y0: '0', rate: '0.1' }).runs.adam;
    expect(rows[1]!.x).toBeCloseTo(0.9, 7);
    const m = 0.9 * 0.2 + 0.1 * 1.8;
    const v = 0.999 * 0.004 + 0.001 * 3.24;
    expect(rows[2]!.x).toBeCloseTo(0.9 - (0.1 * (m / 0.19)) / Math.sqrt(v / (1 - 0.999 ** 2)), 6);
    expect(rows[2]!.y).toBe(0);
  });

  it('gradient descent diverges just above 2/b and converges just below', () => {
    const over = run({ rate: '0.11', steps: '200' });
    expect(over.runs.sgd.diverged).toBe(true);
    expect(over.runs.sgd.rows.length).toBeLessThan(200);
    expect(over.answer).toContain('Gradient descent blows up');
    const under = run({ rate: '0.09', steps: '200' });
    expect(under.runs.sgd.diverged).toBe(false);
    expect(under.runs.sgd.rows.at(-1)!.f).toBeLessThan(1e-6);
    for (const k of OPTIMISER_KEYS) expect(under.runs[under.best].rows.at(-1)!.f).toBeLessThanOrEqual(under.runs[k].rows.at(-1)!.f);
  });

  it('shows small and negative numbers readably', () => {
    expect([0, -1.23456, 0.00012345, 12345678].map(showOptimiser)).toEqual(['0', '−1.235', '1.23 × 10^−4', '1.23 × 10^7']);
  });

  it('explains mistakes', () => {
    const e = (f: Partial<typeof form>) => parseOptimisers({ ...form, ...f }).error;
    expect(e({ a: '0' })).toBe('Both curvatures must be above 0 and at most 1000.');
    expect(e({ x0: '101' })).toBe('The start must have x and y between −100 and 100.');
    expect(e({ x0: '0', y0: '0' })).toBe('The start is already at the minimum, (0, 0). Start somewhere else.');
    expect(e({ rate: '0' })).toBe('The learning rate must be above 0 and at most 10.');
    expect(e({ beta: '1' })).toBe('β must be at least 0 and less than 1. The usual value is 0.9.');
    expect(e({ steps: '2.5' })).toBe('The number of steps must be a whole number from 1 to 200.');
    expect(e({ x0: '−4' })).toBeUndefined();
  });
});
