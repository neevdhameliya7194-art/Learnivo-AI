import { describe, expect, it } from 'vitest';
import { parsePelton, peltonHydraulic, solvePelton } from '../src/pelton';

const base = { head: '400', flow: '0.5', rpm: '600', jets: '1', cv: '0.98', ku: '0.46', deflection: '165', k: '0.9', mech: '95' };
const run = (over: Partial<typeof base> = {}) => {
  const p = parsePelton({ ...base, ...over });
  if (!p.values) throw new Error(p.error);
  return solvePelton(p.values);
};

describe('Pelton wheel', () => {
  it('sizes by hand', () => {
    const r = run();
    // √(2 × 9.81 × 400) = 88.589 m/s.
    expect(r.v1).toBeCloseTo(86.817, 3);
    expect(r.u).toBeCloseTo(40.751, 3);
    expect(r.runner).toBeCloseTo(1.29714, 5);
    expect(r.jet).toBeCloseTo(0.08563, 5);
    expect(r.buckets).toBe(23);
    expect(r.warnings).toEqual([]);
  });

  it('power equals the change of angular momentum, and energy adds up', () => {
    let seed = 4;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    for (let t = 0; t < 500; t++) {
      const cv = rnd(0.9, 1);
      const input = { head: rnd(50, 1500), flow: rnd(0.01, 10), rpm: rnd(100, 1500), jets: 1 + Math.floor(rnd(0, 6)), cv, ku: rnd(0.2, 0.85) * cv, deflection: rnd(120, 180), k: rnd(0.7, 1), mech: rnd(80, 100) };
      const r = solvePelton(input);
      // Velocity triangles on their own: whirl in, whirl out, and what is lost.
      const beta = Math.PI - (input.deflection * Math.PI) / 180;
      const rel1 = r.v1 - r.u;
      const rel2 = input.k * rel1;
      const whirl2 = r.u - rel2 * Math.cos(beta);
      const flow2 = rel2 * Math.sin(beta);
      const m = 1000 * input.flow;
      expect(r.runnerPower / (m * (r.v1 - whirl2) * r.u)).toBeCloseTo(1, 9);
      const lost = (rel1 ** 2 - rel2 ** 2) / 2 + (whirl2 ** 2 + flow2 ** 2) / 2;
      expect((r.runnerPower / m + lost) / (r.v1 ** 2 / 2)).toBeCloseTo(1, 9);
      expect(r.hydraulic).toBeCloseTo(r.runnerPower / (0.5 * m * r.v1 ** 2), 9);
      expect(r.overall).toBeCloseTo((r.hydraulic * cv ** 2 * input.mech) / 100, 9);
      expect((input.jets * Math.PI * r.jet ** 2 * r.v1) / 4).toBeCloseTo(input.flow, 9);
      expect((Math.PI * r.runner * input.rpm) / 60).toBeCloseTo(r.u, 9);
      expect(r.hydraulic).toBeLessThanOrEqual(r.best + 1e-12);
    }
  });

  it('best speed is half the jet speed; a perfect bucket reaches 100%', () => {
    expect(peltonHydraulic(0.5, 1, 180)).toBeCloseTo(1, 12);
    expect(peltonHydraulic(0.5, 0.9, 165)).toBeCloseTo((1 + 0.9 * Math.cos(Math.PI / 12)) / 2, 12);
    expect(peltonHydraulic(0.4, 0.9, 165)).toBeCloseTo(peltonHydraulic(0.6, 0.9, 165), 12);
  });

  it('warns about a jet ratio out of range', () => {
    expect(run({ flow: '3' }).warnings[0]).toContain('is only 6.184. Below about 9');
    expect(run({ flow: '0.05' }).warnings[0]).toContain('is 47.9. The wheel is large');
  });

  it('clear mistakes', () => {
    const e = (over: Partial<typeof base>) => parsePelton({ ...base, ...over }).error;
    expect(e({ head: '5' })).toBe('The net head must be from 10 to 2000 m.');
    expect(e({ flow: '0' })).toBe('The flow must be from 0.001 to 100 m³/s.');
    expect(e({ rpm: 'x' })).toBe('The speed must be from 20 to 3600 rpm.');
    expect(e({ jets: '1.5' })).toBe('A Pelton wheel has 1 to 6 jets.');
    expect(e({ cv: '1.1' })).toBe('The nozzle coefficient Cv must be from 0.8 to 1.');
    expect(e({ ku: '0.98' })).toBe('The speed ratio Ku must be from 0.1 to less than Cv = 0.98, or the buckets run away from the jet.');
    expect(e({ deflection: '60' })).toBe('The buckets turn the jet by 90 to 180 degrees.');
    expect(e({ k: '0.2' })).toBe('The bucket factor k must be from 0.5 to 1.');
    expect(e({ mech: '120' })).toBe('The mechanical efficiency must be from 50 to 100 %.');
  });
});
