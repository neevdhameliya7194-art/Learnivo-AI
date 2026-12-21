import { describe, expect, it } from 'vitest';
import { parseKalman, solveKalman } from '../src/kalman';

const run = (...a: Parameters<typeof parseKalman>) => {
  const p = parseKalman(...a);
  if (!p.values) throw new Error(p.error);
  return solveKalman(p.values);
};

describe('One-dimensional Kalman filter', () => {
  it('works the first steps by hand', () => {
    const r = run('0', '1', '0', '1', '2 4');
    // Step 1: P⁻ = 1, K = 0.5, x = 1, P = 0.5. Step 2: P⁻ = 0.5, K = 1/3, x = 1 + (4 − 1)/3 = 2, P = 1/3.
    expect(r.rows[0]).toMatchObject({ pPrior: 1, gain: 0.5, x: 1, p: 0.5, innovation: 2 });
    expect(r.rows[1]!.gain).toBeCloseTo(1 / 3, 12);
    expect(r.rows[1]!.x).toBeCloseTo(2, 12);
    expect(r.rows[1]!.p).toBeCloseTo(1 / 3, 12);
    expect(r.kInf).toBeNull();
    expect(r.answer).toBe('After 2 measurements the estimate is 2 with variance 0.3333 (σ = 0.5774); the last gain was 0.3333, falling towards 0 because Q = 0.');
  });

  it('with Q = 0 equals the precision-weighted average of the guess and the measurements', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 50; t++) {
      const x0 = rnd() * 20 - 10;
      const p0 = 0.1 + rnd() * 10;
      const rr = 0.1 + rnd() * 5;
      const z = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => rnd() * 20 - 10);
      const res = solveKalman({ x0, p0, q: 0, r: rr, z });
      const w = 1 / p0 + z.length / rr;
      const expected = (x0 / p0 + z.reduce((s, v) => s + v, 0) / rr) / w;
      expect(res.rows.at(-1)!.x).toBeCloseTo(expected, 9);
      expect(res.rows.at(-1)!.p).toBeCloseTo(1 / w, 9);
    }
  });

  it('the gain settles at the steady-state value when Q > 0', () => {
    const r = solveKalman({ x0: 0, p0: 1000, q: 0.01, r: 1, z: Array(30).fill(5) });
    // P⁻ = (0.01 + √(0.0001 + 0.04)) / 2 = 0.1051249…, K = P⁻/(P⁻ + 1) = 0.0951249…
    expect(r.kInf).toBeCloseTo(0.0951249, 6);
    expect(r.rows.at(-1)!.gain).toBeCloseTo(r.kInf!, 3);
    expect(r.pInf).toBeCloseTo((1 - r.kInf!) * 0.1051249, 6);
    expect(r.rows.at(-1)!.x).toBeCloseTo(5, 3);
    expect(r.mean).toBe(5);
  });

  it('a huge P₀ trusts the first measurement almost completely; a big R trusts it little', () => {
    expect(solveKalman({ x0: 100, p0: 1e8, q: 0, r: 1, z: [3] }).rows[0]!.x).toBeCloseTo(3, 5);
    expect(solveKalman({ x0: 100, p0: 1, q: 0, r: 1e6, z: [3] }).rows[0]!.x).toBeCloseTo(100, 2);
  });

  it('accepts the minus sign and one measurement', () => {
    const r = run('−1', '4', '1', '5', '−2');
    expect(r.rows[0]!.gain).toBe(0.5);
    expect(r.rows[0]!.x).toBe(-1.5);
    expect(r.answer).toContain('After 1 measurement the estimate is −1.5 with variance 2.5');
  });

  it('rejects bad input', () => {
    expect(parseKalman('a', '1', '0', '1', '1').error).toBe('Type the first guess x₀ as a number.');
    expect(parseKalman('0', '0', '0', '1', '1').error).toBe('The first guess variance P₀ must be a number above 0 (large when you are unsure).');
    expect(parseKalman('0', '1', '-1', '1', '1').error).toBe('The process noise Q must be 0 or more.');
    expect(parseKalman('0', '1', '0', '0', '1').error).toBe('The measurement noise R must be a number above 0.');
    expect(parseKalman('0', '1', '0', '1', ' ').error).toBe('Type the measurements, such as 10.2 9.8 10.4.');
    expect(parseKalman('0', '1', '0', '1', Array(31).fill('1').join(' ')).error).toBe('Use at most 30 measurements.');
    expect(parseKalman('0', '1', '0', '1', '1 x').error).toBe('"x" is not a number.');
    expect(parseKalman('0', '1', '0', '1', '1e10').error).toBe('Keep every number below 10⁹ in size.');
  });
});
