import { describe, expect, it } from 'vitest';
import { GOVERNOR_G, governorSpeed, parseGovernor, solveGovernor } from '../src/governor';

const run = (...a: Parameters<typeof parseGovernor>) => {
  const p = parseGovernor(...a);
  if (!p.values) throw new Error(p.error);
  return solveGovernor(p.values);
};

describe('Porter governor', () => {
  it('textbook: 250 mm arms, 5 kg balls, 15 kg load, radius 150 to 200 mm gives 133.8 to 154.5 rpm', () => {
    const r = run('250', '5', '15', '0', '150', '200');
    expect(r.low.h).toBeCloseTo(200, 9);
    expect(r.high.h).toBeCloseTo(150, 9);
    expect(r.low.N).toBeCloseTo(133.76, 2);
    expect(r.high.N).toBeCloseTo(154.45, 2);
    expect(r.range).toBeCloseTo(20.69, 2);
    expect(r.lift).toBeCloseTo(100, 9);
    expect(r.low.angle).toBeCloseTo(36.87, 2);
    expect(r.low.Nwatt).toBeCloseTo(66.88, 2);
    expect(r.insensitiveness).toBe(0);
    expect(r.answer).toBe('Lowest position: h = √(250² − 150²) = 200 mm, N1 = 133.8 rpm. Highest position: h = 150 mm, N2 = 154.5 rpm. Range of speed 20.69 rpm (sensitiveness 0.1436), sleeve lift 100 mm.');
  });

  it('sleeve friction widens the speed band', () => {
    const r = run('250', '5', '15', '10', '150', '200');
    expect(r.low.Nrise).toBeCloseTo(137.1, 1);
    expect(r.low.Nfall).toBeCloseTo(130.3, 1);
    expect(r.high.Nrise).toBeCloseTo(158.3, 1);
    expect(r.rangeFriction).toBeCloseTo(28.03, 2);
    expect(r.answer).toContain('With 10 N of sleeve friction the sleeve starts to rise only at 137.1 rpm and reaches the top at 158.3 rpm; falling, it leaves the top at 150.5 rpm and reaches the bottom at 130.3 rpm, so the speed can wander over 28.03 rpm (coefficient of insensitiveness 0.05098 at the bottom).');
  });

  it('with no central load it is a Watt governor, and 895/h is the familiar shortcut', () => {
    const r = run('200', '3', '0', '0', '100', '150');
    expect(r.low.N).toBeCloseTo(r.low.Nwatt, 9);
    expect(r.high.N).toBeCloseTo(r.high.Nwatt, 9);
    // N² ≈ 895/h with h in metres.
    expect(r.low.N ** 2 / (895 / (r.low.h / 1000))).toBeCloseTo(1, 3);
  });

  it('agrees with a moment balance about the instantaneous centre on random governors', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 300; t++) {
      const l = 100 + rnd() * 400;
      const r1 = l * (0.1 + rnd() * 0.5);
      const r2 = r1 + (l - r1) * (0.1 + rnd() * 0.8);
      const m = 0.5 + rnd() * 10;
      const M = rnd() * 40;
      const F = rnd() * (m + M) * GOVERNOR_G * 0.5;
      const out = solveGovernor({ l, m, M, F, r1, r2 });
      for (const p of [out.low, out.high]) {
        // Ball: centrifugal force m·ω²·r about the top pivot balances weight m·g·r plus the lower-arm pull from the sleeve.
        // With equal arms the sleeve pull (M·g ± F)/2 per side acts with arm 2r about the instantaneous centre, height h:
        // m·ω²·r·h = m·g·r + (M·g + F)/2 · 2r.
        const w = (p.Nrise * 2 * Math.PI) / 60;
        const lhs = m * w * w * (p.r / 1000) * (p.h / 1000);
        const rhs = m * GOVERNOR_G * (p.r / 1000) + (M * GOVERNOR_G + F) * (p.r / 1000);
        expect(lhs / rhs).toBeCloseTo(1, 9);
        expect(p.Nfall).toBeLessThanOrEqual(p.N);
        expect(p.Nrise).toBeGreaterThanOrEqual(p.N);
        expect(p.N).toBeGreaterThanOrEqual(p.Nwatt);
        expect(p.h ** 2 + p.r ** 2).toBeCloseTo(l * l, 6);
      }
      // Speed rises as the balls fly out and the height falls.
      expect(out.high.N).toBeGreaterThan(out.low.N);
      expect(out.lift).toBeGreaterThan(0);
      // Sensitiveness does not depend on the masses: N ∝ 1/√h.
      expect(out.sensitiveness).toBeCloseTo(solveGovernor({ l, m: 1, M: 0, F: 0, r1, r2 }).sensitiveness, 9);
    }
    expect(governorSpeed(5, 15, 200)).toBeCloseTo(133.76, 2);
  });

  it('clear mistakes', () => {
    expect(parseGovernor('0', '5', '15', '0', '150', '200').error).toBe('The arm length is a number of millimetres, more than 0 and at most 5000.');
    expect(parseGovernor('x', '5', '15', '0', '150', '200').error).toBe('The arm length is a number of millimetres, more than 0 and at most 5000.');
    expect(parseGovernor('250', '0', '15', '0', '150', '200').error).toBe('The mass of each ball is a number of kilograms, more than 0 and at most 1000.');
    expect(parseGovernor('250', '5', '-1', '0', '150', '200').error).toBe('The central load on the sleeve is a number of kilograms, from 0 to 10000.');
    expect(parseGovernor('250', '5', '15', '', '150', '200').error).toBe('The sleeve friction is a number of newtons, from 0 to 100000.');
    expect(parseGovernor('250', '5', '15', '200', '150', '200').error).toBe('The sleeve friction must be less than the total weight of the balls and the load, (m + M)·g, or the sleeve could never fall.');
    expect(parseGovernor('250', '5', '15', '0', '250', '200').error).toBe('The lowest ball radius is a number of millimetres, more than 0 and less than the arm length.');
    expect(parseGovernor('250', '5', '15', '0', '150', '0').error).toBe('The highest ball radius is a number of millimetres, more than 0 and less than the arm length.');
    expect(parseGovernor('250', '5', '15', '0', '150', '150').error).toBe('The balls fly outwards as the speed rises, so the highest-position radius must be larger than the lowest-position radius.');
    expect(parseGovernor(' 250 ', '5.', '.5', '0', '150', '200').values).toEqual({ l: 250, m: 5, M: 0.5, F: 0, r1: 150, r2: 200 });
  });
});
