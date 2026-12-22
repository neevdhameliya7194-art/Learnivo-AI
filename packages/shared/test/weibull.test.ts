import { describe, expect, it } from 'vitest';
import { parseWeibull, showWeibull, solveWeibull, weibullReliability } from '../src/weibull';

const run = (times: string, mission = '50', age = '0') => {
  const p = parseWeibull({ times, mission, age });
  if (!p.values) throw new Error(p.error);
  return solveWeibull(p.values);
};

describe('Weibull life analysis', () => {
  it('the textbook sample 16, 34, 53, 75, 93, 120: rank regression on Y gives β ≈ 1.43 and η ≈ 76', () => {
    const r = run('93, 34, 16, 120, 53, 75');
    expect(r.points.map((p) => p.t)).toEqual([16, 34, 53, 75, 93, 120]);
    // Benard's ranks agree with the exact median ranks 10.91%, 26.44%, 42.14%, 57.86%, 73.56%, 89.10%.
    [0.1091, 0.2644, 0.4214, 0.5786, 0.7356, 0.891].forEach((v, i) => expect(r.points[i]!.rank).toBeCloseTo(v, 2));
    expect(r.shape).toBeCloseTo(1.43, 1);
    expect(r.scale).toBeGreaterThan(75);
    expect(r.scale).toBeLessThan(78);
    expect(Math.sqrt(r.r2)).toBeCloseTo(0.998, 2);
  });

  it('recovers the parameters when the points lie exactly on a Weibull curve', () => {
    for (const [beta, eta] of [[0.7, 500], [1, 80], [2.5, 1200], [3.6, 40]] as const) {
      const n = 9;
      const times = Array.from({ length: n }, (_, i) => eta * (-Math.log(1 - (i + 0.7) / (n + 0.4))) ** (1 / beta));
      const r = solveWeibull({ times, mission: eta, age: eta / 2 });
      expect(r.shape).toBeCloseTo(beta, 9);
      expect(r.scale).toBeCloseTo(eta, 6);
      expect(r.r2).toBeCloseTo(1, 10);
      expect(r.reliability).toBeCloseTo(Math.exp(-1), 9);
      expect(weibullReliability(beta, eta, r.b10)).toBeCloseTo(0.9, 9);
      expect(weibullReliability(beta, eta, r.median)).toBeCloseTo(0.5, 9);
      // Mean life is the area under R(t); the failure rate is −R′/R.
      let area = 0;
      const top = eta * 60 ** (1 / beta);
      for (let k = 0; k < 200000; k++) area += (weibullReliability(beta, eta, ((k + 0.5) * top) / 200000) * top) / 200000;
      expect(area / r.mean).toBeCloseTo(1, 3);
      const h = eta * 1e-6;
      expect((weibullReliability(beta, eta, eta - h) - weibullReliability(beta, eta, eta + h)) / (2 * h) / r.reliability / r.hazard).toBeCloseTo(1, 5);
      expect(r.conditional).toBeCloseTo(weibullReliability(beta, eta, 1.5 * eta) / weibullReliability(beta, eta, eta / 2), 9);
      // Age helps when the failure rate falls, hurts when it rises, and does nothing when it is constant.
      expect(Math.sign(Number((r.conditional - r.reliability).toFixed(9)))).toBe(beta < 1 ? 1 : beta > 1 ? -1 : 0);
    }
  });

  it('names the phase and shows tiny numbers', () => {
    expect(run('1, 10, 100').phase).toBe('falling');
    expect(run('90, 100, 110').phase).toBe('rising');
    expect(showWeibull(0.0000123)).toBe('1.23 × 10^−5');
    expect(run('16 34 53 75 93 120', '50', '40').lines).toHaveLength(7);
  });

  it('explains mistakes', () => {
    const e = (times: string, mission = '5', age = '0') => parseWeibull({ times, mission, age }).error;
    expect(e('5, 6')).toBe('Type 3 to 20 times to failure, separated by commas.');
    expect(e('5, 6, -7')).toBe('"-7" is not a time above 0.');
    expect(e('5, 5, 5')).toBe('All the times are the same, so no line can be fitted. At least two must differ.');
    expect(e('5, 6, 7', '0')).toBe('The mission time must be above 0.');
    expect(e('5, 6, 7', '5', 'x')).toBe('The age already survived must be 0 or more.');
  });
});
