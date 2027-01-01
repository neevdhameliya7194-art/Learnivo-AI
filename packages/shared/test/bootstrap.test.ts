import { describe, expect, it } from 'vitest';
import { bootRanks, bootStatistic, parseBootstrap, solveBootstrap } from '../src/bootstrap';

const DATA = [12, 15, 9, 20, 17, 11, 14, 18, 10, 16];

describe('Bootstrap confidence interval', () => {
  it('the same seed gives the same answer and a different seed a different one', () => {
    const a = solveBootstrap({ data: DATA, stat: 'mean', b: 1000, conf: 95, seed: 1 });
    const b = solveBootstrap({ data: DATA, stat: 'mean', b: 1000, conf: 95, seed: 1 });
    const c = solveBootstrap({ data: DATA, stat: 'mean', b: 1000, conf: 95, seed: 2 });
    expect(a.answer).toBe(b.answer);
    expect(a.stats).toEqual(b.stats);
    expect(c.stats).not.toEqual(a.stats);
    expect(a.estimate).toBe(14.2);
  });

  it('the bootstrap SE of the mean is close to the ideal σ̂/√n and the interval to the t interval', () => {
    const r = solveBootstrap({ data: DATA, stat: 'mean', b: 5000, conf: 95, seed: 7 });
    // σ̂² = Σ(x − 14.2)²/10 = 119.6/10, ideal SE = √11.96/√10 = 1.0936
    expect(r.idealSe).toBeCloseTo(Math.sqrt(11.96 / 10), 10);
    expect(Math.abs(r.se / r.idealSe! - 1)).toBeLessThan(0.05);
    expect(Math.abs(r.bias)).toBeLessThan(0.05);
    // t(0.025, 9) = 2.262, s = √(115.6/9)
    expect(r.tUpper! - 14.2).toBeCloseTo((2.2622 * Math.sqrt(119.6 / 9)) / Math.sqrt(10), 2);
    expect(r.lower).toBeLessThan(14.2);
    expect(r.upper).toBeGreaterThan(14.2);
    expect(r.lower).toBeGreaterThan(r.tLower! - 0.5);
    expect(r.upper).toBeLessThan(r.tUpper! + 0.5);
  });

  it('the interval ends are the right order statistics', () => {
    expect(bootRanks(1000, 95)).toEqual({ lowerRank: 25, upperRank: 975 });
    expect(bootRanks(20, 90)).toEqual({ lowerRank: 1, upperRank: 19 });
    expect(bootRanks(200, 80)).toEqual({ lowerRank: 20, upperRank: 180 });
    const r = solveBootstrap({ data: DATA, stat: 'median', b: 400, conf: 90, seed: 3 });
    const sorted = [...r.stats].sort((x, y) => x - y);
    expect(r.stats).toEqual(sorted);
    expect(r.lower).toBe(sorted[19]);
    expect(r.upper).toBe(sorted[379]);
    expect(r.idealSe).toBeNull();
    expect(r.bins.reduce((s, x) => s + x.count, 0)).toBe(400);
  });

  it('medians and means of small samples', () => {
    expect(bootStatistic([3, 1, 2], 'median')).toBe(2);
    expect(bootStatistic([4, 1, 3, 2], 'median')).toBe(2.5);
    expect(bootStatistic([1, 2, 6], 'mean')).toBe(3);
    // Every median of a resample of {5, 5, 5} is 5.
    const r = solveBootstrap({ data: [5, 5, 5], stat: 'median', b: 50, conf: 95, seed: 0 });
    expect([r.se, r.lower, r.upper, r.bias]).toEqual([0, 5, 5, 0]);
    expect(r.answer).toBe('The sample median is 5; from 50 resamples the bootstrap standard error is 0 and the 95 % percentile interval is 5 to 5.');
  });

  it('parses and rejects bad input', () => {
    expect(parseBootstrap('1, −2 3', 'mean', '100', '95', '1').values!.data).toEqual([1, -2, 3]);
    expect(parseBootstrap('1', 'mean', '100', '95', '1').error).toBe('Type at least 2 data values, separated by spaces or commas.');
    expect(parseBootstrap(Array(61).fill('1').join(' '), 'mean', '100', '95', '1').error).toBe('Use at most 60 data values.');
    expect(parseBootstrap('1 x', 'mean', '100', '95', '1').error).toBe('"x" is not a number.');
    expect(parseBootstrap('1 2e10', 'mean', '100', '95', '1').error).toBe('Keep every value below 10⁹ in size.');
    expect(parseBootstrap('1 2', 'mean', '10', '95', '1').error).toBe('The number of resamples B must be a whole number from 20 to 5000.');
    expect(parseBootstrap('1 2', 'mean', '100', '100', '1').error).toBe('The confidence level must be at least 50 % and below 100 %.');
    expect(parseBootstrap('1 2', 'mean', '100', '95', '1.5').error).toBe('The seed must be a whole number from 0 to 10⁹.');
  });
});
