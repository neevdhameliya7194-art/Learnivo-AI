import { describe, expect, it } from 'vitest';
import { parseShock, shockRatios, solveShock } from '../src/shock';

const run = (...a: Parameters<typeof parseShock>) => {
  const p = parseShock(...a);
  if (!p.values) throw new Error(p.error);
  return solveShock(p.values);
};

describe('Normal shock', () => {
  it('textbook table, γ = 1.4: M1 = 2 and M1 = 3', () => {
    const a = shockRatios(1.4, 2);
    expect(a.m2).toBeCloseTo(0.57735, 5);
    expect(a.pRatio).toBeCloseTo(4.5, 10);
    expect(a.rhoRatio).toBeCloseTo(2.6667, 4);
    expect(a.tRatio).toBeCloseTo(1.6875, 10);
    expect(a.p0Ratio).toBeCloseTo(0.72087, 5);
    const b = shockRatios(1.4, 3);
    expect(b.m2).toBeCloseTo(0.47519, 5);
    expect(b.pRatio).toBeCloseTo(10.333, 3);
    expect(b.tRatio).toBeCloseTo(2.6790, 4);
    expect(b.p0Ratio).toBeCloseTo(0.32834, 5);
  });

  it('a very weak shock changes nothing and loses no stagnation pressure', () => {
    const a = shockRatios(1.4, 1.000001);
    expect(a.m2).toBeCloseTo(1, 5);
    expect(a.pRatio).toBeCloseTo(1, 5);
    expect(a.p0Ratio).toBeCloseTo(1, 10);
  });

  it('absolute values for air at 100 kPa and 300 K, M1 = 2', () => {
    const r = run('1.4', '2', '100', '300', '287');
    expect(r.p2).toBeCloseTo(450, 8);
    expect(r.t2).toBeCloseTo(506.25, 8);
    expect(r.t0).toBeCloseTo(540, 8);
    expect(r.v1).toBeCloseTo(694.4, 1);
    expect(r.ds).toBeCloseTo(93.9, 1);
    expect(r.answer).toBe('M1 = 2 drops to M2 = 0.5774: pressure ×4.5, density ×2.667, temperature ×1.687, and 27.91% of the stagnation pressure is lost (p02/p01 = 0.7209).');
  });

  it('mass, momentum and energy are conserved, T0 is unchanged and Prandtl V1V2 = a*² holds (random cases)', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const g = 1.1 + rnd() * 0.57;
      const m1 = 1.01 + rnd() * 8.9;
      const R = 200 + rnd() * 2000;
      const T1 = 150 + rnd() * 1000;
      const P1 = 10 + rnd() * 500;
      const s = solveShock({ gamma: g, m1, p1: P1, t1: T1, r: R });
      const rho1 = (P1 * 1000) / (R * T1);
      const rho2 = (s.p2 * 1000) / (R * s.t2);
      const cp = (g * R) / (g - 1);
      expect(rho2 / rho1).toBeCloseTo(s.rhoRatio, 9);
      expect((rho2 * s.v2) / (rho1 * s.v1)).toBeCloseTo(1, 9);
      expect((s.p2 * 1000 + rho2 * s.v2 ** 2) / (P1 * 1000 + rho1 * s.v1 ** 2)).toBeCloseTo(1, 9);
      expect((cp * s.t2 + s.v2 ** 2 / 2) / (cp * T1 + s.v1 ** 2 / 2)).toBeCloseTo(1, 9);
      expect(s.t2 * (1 + ((g - 1) / 2) * s.m2 ** 2)).toBeCloseTo(s.t0, 6);
      const aStar2 = ((2 * g) / (g + 1)) * R * s.t0;
      expect((s.v1 * s.v2) / aStar2).toBeCloseTo(1, 9);
      expect(s.m2).toBeLessThan(1);
      expect(s.p0Ratio).toBeLessThan(1);
      expect(s.ds).toBeGreaterThan(0);
      // The entropy rise matches cp ln(T2/T1) − R ln(p2/p1).
      expect(cp * Math.log(s.tRatio) - R * Math.log(s.pRatio)).toBeCloseTo(s.ds, 6);
    }
  });

  it('M2 tends to √((γ − 1)/2γ) as M1 grows', () => {
    expect(shockRatios(1.4, 1e4).m2).toBeCloseTo(Math.sqrt(0.4 / 2.8), 6);
  });

  it('clear mistakes', () => {
    expect(parseShock('1', '2', '100', '300', '287').error).toBe('γ, the ratio of specific heats, is above 1 and at most 1.67 (1.4 for air).');
    expect(parseShock('1.4', 'x', '100', '300', '287').error).toBe('The upstream Mach number M1 is a number, such as 2.');
    expect(parseShock('1.4', '0.8', '100', '300', '287').error).toBe('A normal shock needs supersonic flow ahead of it: M1 must be above 1.');
    expect(parseShock('1.4', '12', '100', '300', '287').error).toBe('Keep M1 at most 10; beyond that air no longer behaves as a perfect gas with constant γ.');
    expect(parseShock('1.4', '2', '0', '300', '287').error).toBe('The upstream pressure p1 is a number of kPa above 0 and up to 100000.');
    expect(parseShock('1.4', '2', '100', '', '287').error).toBe('The upstream temperature T1 is a number of kelvin above 0 and up to 5000.');
    expect(parseShock('1.4', '2', '100', '300', '-1').error).toBe('The gas constant R is a number of J/kg·K above 0 and up to 10000 (287 for air).');
  });
});
