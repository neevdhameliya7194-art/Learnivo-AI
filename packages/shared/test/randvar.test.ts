import { describe, expect, it } from 'vitest';
import { parseRandVar, showRandVar, solveRandVar } from '../src/randvar';

const run = (...a: Parameters<typeof parseRandVar>) => {
  const p = parseRandVar(...a);
  if (!p.values) throw new Error(p.error);
  return solveRandVar(p.values);
};

describe('Discrete random variable', () => {
  it('textbook PMF 0, 1, 2, 3 with 0.1, 0.3, 0.4, 0.2', () => {
    const r = run('0 1 2 3', '0.1 0.3 0.4 0.2', '1', '2');
    expect(r.mean).toBeCloseTo(1.7, 12);
    expect(r.ex2).toBeCloseTo(3.7, 12);
    expect(r.variance).toBeCloseTo(0.81, 12);
    expect(r.sd).toBeCloseTo(0.9, 12);
    expect(r.pRange).toBeCloseTo(0.7, 12);
    expect(r.median).toBe(2);
    expect(r.modes).toEqual([2]);
    expect(r.rows.map((x) => Number(x.cdf.toFixed(10)))).toEqual([0.1, 0.4, 0.8, 1]);
    expect(r.answer).toBe('E[X] = 1.7, Var(X) = 0.81, P(1 ≤ X ≤ 2) = 0.7');
  });

  it('a fair die with fractions: mean 3.5 and variance 35/12', () => {
    const r = run('1 2 3 4 5 6', '1/6 1/6 1/6 1/6 1/6 1/6', '2', '4');
    expect(r.mean).toBeCloseTo(3.5, 12);
    expect(r.variance).toBeCloseTo(35 / 12, 12);
    expect(r.pRange).toBeCloseTo(0.5, 12);
    expect(r.median).toBe(3);
    expect(r.modes).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('sorts values, accepts negatives with either minus sign, and reports an empty range', () => {
    const r = run('50 −10 0', '0.05 0.7 0.25', '1', '40');
    expect(r.input.xs).toEqual([-10, 0, 50]);
    expect(r.input.ps).toEqual([0.7, 0.25, 0.05]);
    expect(r.mean).toBeCloseTo(-4.5, 12);
    expect(r.pRange).toBe(0);
    expect(r.lines[5]).toBe('P(1 ≤ X ≤ 40) = 0: no value of X lies in that range.');
    expect(r.lines[3]).toBe('Variance: Var(X) = E[X²] − (E[X])² = 195 − (−4.5)² = 174.8, so the standard deviation σ = √174.8 = 13.22');
    expect(r.answer).toBe('E[X] = −4.5, Var(X) = 174.8, P(1 ≤ X ≤ 40) = 0');
  });

  it('variance equals E[(X − μ)²] and stays the same under a shift, on random PMFs', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 150; t++) {
      const k = 1 + Math.floor(rnd() * 8);
      const xs = [...new Set(Array.from({ length: k }, () => Math.floor(rnd() * 41) - 20))];
      const w = xs.map(() => 1 + Math.floor(rnd() * 9));
      const total = w.reduce((s, v) => s + v, 0);
      const ps = w.map((v) => v / total);
      const r = solveRandVar(parseRandVar(xs.join(' '), ps.map(String).join(' '), '-5', '5').values!);
      const mu = xs.reduce((s, x, i) => s + x * ps[i]!, 0);
      const direct = xs.reduce((s, x, i) => s + (x - mu) ** 2 * ps[i]!, 0);
      expect(r.mean).toBeCloseTo(mu, 9);
      expect(r.variance).toBeCloseTo(direct, 8);
      expect(r.rows.at(-1)!.cdf).toBeCloseTo(1, 9);
      for (let i = 1; i < r.rows.length; i++) expect(r.rows[i]!.cdf).toBeGreaterThanOrEqual(r.rows[i - 1]!.cdf);
      const shifted = solveRandVar(parseRandVar(xs.map((x) => x + 7).join(' '), ps.map(String).join(' '), '0', '1').values!);
      expect(shifted.mean).toBeCloseTo(mu + 7, 9);
      expect(shifted.variance).toBeCloseTo(r.variance, 8);
      const inRange = xs.reduce((s, x, i) => s + (x >= -5 && x <= 5 ? ps[i]! : 0), 0);
      expect(r.pRange).toBeCloseTo(inRange, 12);
    }
  });

  it('formats numbers', () => {
    expect(showRandVar(180.25)).toBe('180.3');
    expect(showRandVar(-0.5)).toBe('−0.5');
    expect(showRandVar(1 / 3)).toBe('0.3333');
  });

  it('clear mistakes', () => {
    expect(parseRandVar('', '1', '0', '1').error).toBe('Type the values X can take, such as 0 1 2 3.');
    expect(parseRandVar('0 1 2 3 4 5 6 7 8 9 10 11 12', '1', '0', '1').error).toBe('Use at most 12 values.');
    expect(parseRandVar('0 a', '0.5 0.5', '0', '1').error).toBe('"a" is not a value: use numbers such as 2, −1 or 0.5.');
    expect(parseRandVar('1 2 1', '0.2 0.3 0.5', '0', '1').error).toBe('The value 1 is listed twice: give each value once.');
    expect(parseRandVar('0 1', '', '0', '1').error).toBe('Type a probability for each value, such as 0.1 0.3 0.4 0.2 or 1/6.');
    expect(parseRandVar('0 1 2', '0.5 0.5', '0', '1').error).toBe('There are 3 values but 2 probabilities: give one probability for each value.');
    expect(parseRandVar('0 1', '1.5 -0.5', '0', '1').error).toBe('"1.5" is not a probability: use a number from 0 to 1, or a fraction such as 1/6.');
    expect(parseRandVar('0 1', '0.5 0.4', '0', '1').error).toBe('The probabilities add up to 0.9, not 1.');
    expect(parseRandVar('0 1', '0.5 0.5', '', '1').error).toBe('Type the lower limit a of P(a ≤ X ≤ b) as a number.');
    expect(parseRandVar('0 1', '0.5 0.5', '0', 'x').error).toBe('Type the upper limit b of P(a ≤ X ≤ b) as a number.');
    expect(parseRandVar('0 1', '0.5 0.5', '2', '1').error).toBe('The lower limit a must not be more than the upper limit b.');
  });
});
