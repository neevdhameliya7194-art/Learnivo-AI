import { describe, expect, it } from 'vitest';
import { cdfKs, kolmogorovQ, parseKs, showKs, solveKs, type KsDist } from '../src/kstest';

function solve(data: string, dist: KsDist, a: string, b: string, alpha: 0.1 | 0.05 | 0.01 = 0.05) {
  const p = parseKs(data, dist, a, b, alpha);
  expect(p.error).toBeUndefined();
  return solveKs(p.values!);
}

/** sup |Fn − F| by counting, at every data point and just to its left. */
function bruteD(data: number[], dist: KsDist, p1: number, p2: number): number {
  const n = data.length;
  let best = 0;
  for (const x of data) {
    const at = data.filter((v) => v <= x).length / n;
    const left = data.filter((v) => v < x).length / n;
    const f = cdfKs(dist, p1, p2, x);
    best = Math.max(best, Math.abs(at - f), Math.abs(left - f));
  }
  return best;
}

describe('Kolmogorov–Smirnov test', () => {
  it('accepts uniform random numbers, with D found by hand', () => {
    const r = solve('0.05 0.12 0.18 0.31 0.37 0.44 0.52 0.61 0.73 0.88', 'uniform', '0', '1');
    expect(r.d).toBeCloseTo(0.19, 12);
    expect(r.side).toBe('plus');
    expect(r.rows[r.at]!.x).toBe(0.61);
    expect(r.reject).toBe(false);
    expect(r.answer).toBe('D = 0.19 at x = 0.61 (n = 10). It is below the critical value 0.4094 at α = 0.05, so do not reject: the data are consistent with U(0, 1) (p ≈ 0.8219).');
  });

  it('rejects data that sit far from an exponential model', () => {
    const r = solve('1.8 2.1 2.3 2.4 2.6 2.9 3.1 3.2 3.4 3.8', 'exponential', '0.5', '');
    expect(r.side).toBe('minus');
    expect(r.d).toBeCloseTo(1 - Math.exp(-0.9), 12);
    expect(r.reject).toBe(true);
    expect(r.answer).toContain('so reject: the data do not fit Exp(λ = 0.5) (p ≈ 0.0008619).');
  });

  it('checks exam marks against a normal model', () => {
    const r = solve('45 52 55 58 60 61 63 65 66 70 72 48 57 59 62 68 74 53 64 67', 'normal', '60', '10');
    expect(r.answer).toBe('D = 0.1321 at x = 57 (n = 20). It is below the critical value 0.2941 at α = 0.05, so do not reject: the data are consistent with N(60, 10²) (p ≈ 0.851).');
  });

  it('matches a brute-force supremum on random data, ties included', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const dists: [KsDist, number, number][] = [
      ['normal', 0, 1],
      ['uniform', 2, 5],
      ['exponential', 1.5, 0],
    ];
    for (let t = 0; t < 300; t++) {
      const [dist, p1, p2] = dists[t % 3]!;
      const n = 5 + Math.floor(rnd() * 26);
      const data = Array.from({ length: n }, () => Number((dist === 'normal' ? rnd() * 6 - 3 : dist === 'uniform' ? 1.5 + rnd() * 4 : rnd() * 3).toFixed(1)));
      const r = solveKs({ data, dist, p1, p2, alpha: 0.05 });
      expect(r.d).toBeCloseTo(bruteD(data, dist, p1, p2), 12);
      expect(r.reject).toBe(r.d > r.critical);
    }
  });

  it('uses the Kolmogorov tail and Stephens critical values', () => {
    expect(kolmogorovQ(1.358)).toBeCloseTo(0.05, 3);
    expect(kolmogorovQ(1.224)).toBeCloseTo(0.1, 3);
    expect(kolmogorovQ(1.628)).toBeCloseTo(0.01, 3);
    expect(kolmogorovQ(0.1)).toBe(1);
    const r = solve('1 2 3 4 5', 'uniform', '0', '6', 0.01);
    expect(r.critical).toBeCloseTo(1.628 / (Math.sqrt(5) + 0.12 + 0.11 / Math.sqrt(5)), 12);
  });

  it('formats numbers and the model names', () => {
    expect(showKs(-0.00001234)).toBe('−1.234e−5');
    expect(showKs(0)).toBe('0');
    expect(solve('−1 0 1 2 3', 'normal', '−0.5', '2').model).toBe('N(−0.5, 2²)');
  });

  it('rejects mistakes with friendly messages', () => {
    expect(parseKs('1 2 x 4 5', 'normal', '0', '1', 0.05).error).toBe('"x" is not a number.');
    expect(parseKs('1 2 3 4', 'normal', '0', '1', 0.05).error).toBe('Type at least 5 data values.');
    expect(parseKs(Array.from({ length: 31 }, (_, i) => i).join(' '), 'normal', '0', '1', 0.05).error).toBe('Use at most 30 data values.');
    expect(parseKs('1 2 3 4 5', 'normal', '', '1', 0.05).error).toBe('Type a number for mean μ.');
    expect(parseKs('1 2 3 4 5', 'normal', '0', 'a', 0.05).error).toBe('Type a number for standard deviation σ.');
    expect(parseKs('1 2 3 4 5', 'normal', '0', '0', 0.05).error).toBe('The standard deviation σ must be more than 0.');
    expect(parseKs('1 2 3 4 5', 'uniform', '3', '3', 0.05).error).toBe('The highest value b must be more than the lowest a.');
    expect(parseKs('1 2 3 4 5', 'uniform', '0', '', 0.05).error).toBe('Type a number for highest b.');
    expect(parseKs('1 2 3 4 5', 'exponential', '0', '', 0.05).error).toBe('The rate λ must be more than 0.');
    expect(parseKs('1 2 3 4 5', 'exponential', 'x', '', 0.05).error).toBe('Type a number for rate λ.');
    expect(parseKs('1 2 −3 4 5', 'exponential', '1', '', 0.05).error).toBe('Exponential data cannot be negative.');
  });
});
