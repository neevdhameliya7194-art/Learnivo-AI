import { describe, expect, it } from 'vitest';
import { bayes, binomial, checkBinomial, checkNormal, checkPoisson, choose, erf, normalProbability, parseNumbers, parsePairs, phi, poisson, regression, showP, summarise } from '../src/statlab';

describe('data summary', () => {
  it('the classic eight values', () => {
    const s = summarise(parseNumbers('2, 4, 4, 4, 5, 5, 7, 9').values!);
    expect(s).toMatchObject({ n: 8, sum: 40, mean: 5, median: 4.5, modes: [4], min: 2, max: 9, range: 7, squares: 32, popVariance: 4, popSd: 2, q1: 4, q3: 6, iqr: 2 });
    expect(s.sampleVariance).toBeCloseTo(32 / 7, 12);
    expect(s.steps[1]).toBe('Mean = Σx ÷ n = 40 ÷ 8 = 5.');
    expect(s.steps[2]).toBe('Median = the mean of the two middle values (positions 4 and 5) = (4 + 5) ÷ 2 = 4.5.');
    expect(s.steps[3]).toBe('Mode = 4 (it appears 3 times).');
    expect(s.steps[5]).toBe('Population variance σ² = 32 ÷ 8 = 4, so σ = 2.');
  });
  it('odd count, unsorted, several modes, no mode, one value', () => {
    const s = summarise([9, 1, 5, 3, 7]);
    expect(s).toMatchObject({ median: 5, q1: 2, q3: 8, modes: [] });
    expect(s.steps[2]).toBe('Median = the middle value (position 3 of 5) = 5.');
    expect(s.steps[3]).toBe('No mode: every value appears once.');
    expect(summarise([1, 1, 2, 2, 3]).modes).toEqual([1, 2]);
    const one = summarise([4]);
    expect(one).toMatchObject({ mean: 4, median: 4, popVariance: 0, sampleVariance: null, q1: null });
    expect(summarise([-2.5, 2.5]).mean).toBe(0);
  });
  it('reads numbers and names the bad one', () => {
    expect(parseNumbers('1 2,3;4\n5.5 -6 .5').values).toEqual([1, 2, 3, 4, 5.5, -6, 0.5]);
    expect(parseNumbers('1, two, 3').error).toBe('"two" is not a number.');
    expect(parseNumbers('  ').error).toMatch(/Type the values/);
    expect(parseNumbers(Array(201).fill('1').join(' ')).error).toMatch(/at most 200/);
  });
});

describe('correlation and regression', () => {
  it('a textbook data set', () => {
    const r = regression(parsePairs('1, 2\n2, 4\n3, 5\n4, 4\n5, 5').pairs!);
    expect(r).toMatchObject({ n: 5, sx: 15, sy: 20, sxy: 66, sxx: 55, syy: 86, meanX: 3, meanY: 4 });
    expect(r.r).toBeCloseTo(0.774597, 6);
    expect(r.yOnX!.text).toBe('y = 2.2 + 0.6x');
    expect(r.xOnY!.text).toBe('x = -1 + 1y');
    expect(r.strength).toBe('Moderate positive linear relationship.');
    expect(r.rows[1]).toEqual(['2', '4', '8', '4', '16']);
    expect(r.steps[2]).toBe('r = (nΣxy − ΣxΣy) ÷ √[(nΣx² − (Σx)²)(nΣy² − (Σy)²)] = 30 ÷ √(50 × 30) = 0.7746.');
  });
  it('perfect lines, and the product of the slopes is r²', () => {
    expect(regression([[1, 3], [2, 5], [3, 7]])).toMatchObject({ r: 1, strength: 'Perfect positive linear relationship.' });
    const down = regression([[1, 10], [2, 8], [3, 6]]);
    expect(down.r).toBe(-1);
    expect(down.yOnX!.text).toBe('y = 12 − 2x');
    const r = regression([[1, 2], [2, 4], [3, 5], [4, 4], [5, 5], [6, 9]]);
    expect(r.yOnX!.b * r.xOnY!.b).toBeCloseTo(r.r! ** 2, 12);
  });
  it('a variable that does not vary', () => {
    const r = regression([[2, 1], [2, 5], [2, 9]]);
    expect(r).toMatchObject({ r: null, yOnX: null });
    expect(r.xOnY!.text).toBe('x = 2 + 0y');
    expect(r.steps[3]).toBe('Every x is the same, so there is no line of y on x.');
  });
  it('reads pairs', () => {
    expect(parsePairs('(1, 2)\n3 4; 5,6').pairs).toEqual([[1, 2], [3, 4], [5, 6]]);
    expect(parsePairs('1, 2').error).toMatch(/at least two pairs/);
    expect(parsePairs('1, 2\n3').error).toBe('Line 2 must be two numbers, x and y, but it is "3".');
  });
});

describe('binomial and Poisson', () => {
  it('binomial(10, 0.5): exact values', () => {
    const b = binomial(10, 0.5, 3);
    expect(b.exactly).toBeCloseTo(120 / 1024, 12);
    expect(b.atMost).toBeCloseTo(176 / 1024, 12);
    expect(b.atLeast).toBeCloseTo(1 - 56 / 1024, 12);
    expect(b).toMatchObject({ mean: 5, variance: 2.5 });
    expect(b.steps[1]).toBe('C(10, 3) = 120.');
    expect(b.steps[2]).toBe('P(X = 3) = 120 × 0.5^3 × 0.5^7 = 0.1172.');
    expect(b.table[0]).toEqual(['0', '0.001', '0.001']);
    expect(b.table[3]).toEqual(['3', '0.1172', '0.1719']);
  });
  it('edges and large n', () => {
    expect(binomial(5, 0.2, 0).exactly).toBeCloseTo(0.32768, 12);
    expect(binomial(5, 0.2, 0).atLeast).toBe(1);
    expect(binomial(4, 1, 4).exactly).toBe(1);
    expect(binomial(4, 0, 0).exactly).toBe(1);
    let sum = 0;
    for (let k = 0; k <= 1000; k += 1) sum += binomial(1000, 0.3, k).exactly;
    expect(sum).toBeCloseTo(1, 9);
    expect(binomial(1000, 0.3, 300).atMost).toBeCloseTo(0.5154, 3);
    expect(choose(52, 5)).toBe(2598960n);
    expect(choose(5, 0)).toBe(1n);
  });
  it('Poisson(2)', () => {
    const p = poisson(2, 3);
    expect(p.exactly).toBeCloseTo(0.180447, 6);
    expect(p.atMost).toBeCloseTo(0.857123, 6);
    expect(p.atLeast).toBeCloseTo(1 - 0.676676, 6);
    expect(p.steps[2]).toBe('P(X = 3) = 0.1353 × 2^3 ÷ 3! = 0.1804.');
    expect(poisson(4.5, 0).exactly).toBeCloseTo(Math.exp(-4.5), 12);
  });
  it('checks the inputs', () => {
    expect(checkBinomial(10, 0.5, 3)).toBeNull();
    expect(checkBinomial(0, 0.5, 0)).toMatch(/trials n must be a whole number from 1 to 1000/);
    expect(checkBinomial(10, 1.2, 3)).toMatch(/p must be from 0 to 1/);
    expect(checkBinomial(10, 0.5, 11)).toMatch(/from 0 to n \(10\)/);
    expect(checkPoisson(0, 1)).toMatch(/λ must be above 0/);
    expect(checkPoisson(2, 1.5)).toMatch(/k must be a whole number/);
    expect(showP(1e-9)).toBe('1.000e-9');
    expect(showP(0)).toBe('0');
  });
});

describe('normal distribution', () => {
  it('Φ matches the table', () => {
    expect(phi(0)).toBeCloseTo(0.5, 12);
    expect(phi(1)).toBeCloseTo(0.8413447461, 9);
    expect(phi(-1)).toBeCloseTo(0.1586552539, 9);
    expect(phi(1.96)).toBeCloseTo(0.9750021049, 9);
    expect(phi(2.575)).toBeCloseTo(0.994988, 6);
    expect(phi(3.5)).toBeCloseTo(0.9997673709, 9);
    expect(phi(-4)).toBeCloseTo(0.0000316712, 9);
    expect(erf(0.5)).toBeCloseTo(0.5204998778, 9);
    // The two formulas meet smoothly at |x| = 3.
    expect(erf(3.0000001) - erf(2.9999999)).toBeLessThan(1e-9);
    expect(erf(3.0000001)).toBeGreaterThanOrEqual(erf(2.9999999));
  });
  it('probabilities with the working', () => {
    const r = normalProbability(70, 10, 60, 80);
    expect(r.probability).toBeCloseTo(0.6826894921, 9);
    expect(r.label).toBe('P(60 < X < 80)');
    expect(r.steps).toEqual([
      'Standardise with z = (x − μ) ÷ σ, where μ = 70 and σ = 10.',
      'x = 60: z = (60 − 70) ÷ 10 = -1, and Φ(-1) = 0.1587.',
      'x = 80: z = (80 − 70) ÷ 10 = 1, and Φ(1) = 0.8413.',
      'P(60 < X < 80) = Φ(1) − Φ(-1) = 0.8413 − 0.1587 = 0.6827.',
    ]);
    expect(normalProbability(100, 15, 130, null)).toMatchObject({ label: 'P(X > 130)' });
    expect(normalProbability(100, 15, 130, null).probability).toBeCloseTo(0.0227501, 6);
    expect(normalProbability(0, 1, null, 1.645).probability).toBeCloseTo(0.95, 3);
  });
  it('checks the inputs', () => {
    expect(checkNormal(0, 1, null, 1)).toBeNull();
    expect(checkNormal(0, 0, null, 1)).toMatch(/σ must be greater than 0/);
    expect(checkNormal(0, 1, null, null)).toMatch(/lower value, an upper value, or both/);
    expect(checkNormal(0, 1, 2, 1)).toMatch(/lower value must be less/);
  });
});

describe("Bayes' theorem", () => {
  it('three machines, in exact fractions', () => {
    const r = bayes([
      { name: 'A', prior: '25%', likelihood: '5%' },
      { name: 'B', prior: '35%', likelihood: '4%' },
      { name: 'C', prior: '40%', likelihood: '2%' },
    ]).result!;
    expect(r.total).toBe('69/2000');
    expect(r.rows.map((x) => x.posterior)).toEqual(['25/69', '28/69', '16/69']);
    expect(r.rows[0]).toMatchObject({ prior: '1/4', likelihood: '1/20', joint: '1/80' });
    expect(r.steps[0]).toBe('Total probability of the evidence: P(E) = Σ P(case) × P(E | case) = 1/4 × 1/20 + 7/20 × 1/25 + 2/5 × 1/50 = 69/2000 ≈ 0.0345.');
    expect(r.steps[1]).toBe('P(A | E) = P(A) × P(E | A) ÷ P(E) = 1/80 ÷ 69/2000 = 25/69 ≈ 0.3623.');
  });
  it('the medical test: a positive result is still usually a false alarm', () => {
    const r = bayes([
      { name: 'Ill', prior: '0.01', likelihood: '0.99' },
      { name: 'Healthy', prior: '0.99', likelihood: '0.05' },
    ]).result!;
    expect(r.rows[0]!.posterior).toBe('1/6');
    expect(r.rows[0]!.posteriorDecimal).toBeCloseTo(1 / 6, 12);
  });
  it('explains what is wrong', () => {
    expect(bayes([{ name: 'A', prior: '0.5', likelihood: '0.1' }]).error).toMatch(/at least two cases/);
    expect(bayes([{ name: 'A', prior: '0.5', likelihood: '0.1' }, { name: 'B', prior: '0.4', likelihood: '0.2' }]).error).toBe('The probabilities of the cases must add up to 1, but they add up to 9/10 (0.9).');
    expect(bayes([{ name: 'A', prior: '1.5', likelihood: '0.1' }, { name: 'B', prior: '0.4', likelihood: '0.2' }]).error).toMatch(/^A: the probability must be from 0 to 1/);
    expect(bayes([{ name: '', prior: '1/2', likelihood: 'x' }, { name: '', prior: '1/2', likelihood: '0.2' }]).error).toMatch(/^Case 1: the chance of the evidence/);
    expect(bayes([{ name: 'A', prior: '1/2', likelihood: '0' }, { name: 'B', prior: '1/2', likelihood: '0' }]).error).toMatch(/probability 0 in every case/);
  });
});
