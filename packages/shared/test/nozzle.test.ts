import { describe, expect, it } from 'vitest';
import { parseNozzle, solveNozzle, type NozzleKind } from '../src/nozzle';

const run = (kind: NozzleKind, ...a: string[]) => {
  const p = parseNozzle(kind, ...(a as [string, string, string, string, string, string, string]));
  if (!p.values) throw new Error(p.error);
  return solveNozzle(p.values);
};

/** A/A* from the Mach number (isentropic tables). */
const areaRatio = (M: number, g: number) => (1 / M) * ((2 / (g + 1)) * (1 + ((g - 1) / 2) * M * M)) ** ((g + 1) / (2 * (g - 1)));

describe('Nozzle flow', () => {
  it('air: critical ratio 0.5283, T*/T0 = 0.8333 and M = 2 at p/p0 = 0.1278 with A/A* = 1.6875', () => {
    const pb = 1000 * 1.8 ** -3.5;
    const r = run('cd', '1.4', '287', '1000', '500', String(pb), '1', '100');
    expect(r.criticalRatio).toBeCloseTo(0.528282, 6);
    expect(r.throat.T / 500).toBeCloseTo(0.833333, 6);
    expect(r.throat.M).toBeCloseTo(1, 12);
    expect(r.exit.M).toBeCloseTo(2, 10);
    expect(r.areaRatio).toBeCloseTo(1.6875, 10);
    expect(r.cp).toBeCloseTo(1004.5, 9);
  });

  it('a worked convergent–divergent nozzle with every line', () => {
    const r = run('cd', '1.4', '287', '1000', '500', '100', '1', '100');
    expect(r.answer).toBe('Throat 5.532 cm², exit 10.68 cm² (Ae/A* = 1.931); exit velocity 695.9 m/s, M = 2.157.');
    expect(r.lines).toEqual([
      'cp = γR/(γ − 1) = 1.4 × 287 ÷ 0.4 = 1005 J/(kg·K)',
      'Critical pressure ratio p*/p0 = (2/(γ + 1))^(γ/(γ − 1)) = 0.5283, so p* = 528.3 kPa and T* = 416.7 K',
      'Throat (sonic, M = 1): V* = √(γRT*) = 409.2 m/s, ρ* = 4.418 kg/m³, A* = ṁ/(ρ*V*) = 5.532 cm²',
      'Exit: pe = 100 kPa, isentropic Te = T0 (pe/p0)^((γ − 1)/γ) = 259 K',
      'Ve = √(2 cp (T0 − Te)) = 695.9 m/s, ρe = 1.345 kg/m³, Me = 2.157, Ae = 10.68 cm²',
      'Area ratio Ae/A* = 1.931',
      'Most flow per m² of throat at these inlet conditions: ρ*V* = 1808 kg/(s·m²)',
    ]);
  });

  it('choked convergent nozzle: exit at p* and the textbook choked-flow formula', () => {
    const r = run('convergent', '1.4', '287', '500', '400', '100', '2', '100');
    expect(r.choked).toBe(true);
    expect(r.exit.p).toBeCloseTo(0.528282 * 500, 3);
    expect(r.exit.M).toBeCloseTo(1, 12);
    expect(r.notes[0]).toContain('is below p* = 264.1 kPa, so the convergent nozzle is choked');
    const g = 1.4;
    const mdot = r.exit.A * 500e3 * Math.sqrt(g / (287 * 400)) * (2 / (g + 1)) ** ((g + 1) / (2 * (g - 1)));
    expect(mdot).toBeCloseTo(2, 10);
    expect(r.fluxMax * r.throat.A).toBeCloseTo(2, 10);
  });

  it('back pressure above p*: subsonic, and the efficiency is not used', () => {
    const c = run('convergent', '1.4', '287', '200', '300', '150', '0.5', '90');
    expect(c.choked).toBe(false);
    expect(c.exit.p).toBe(150);
    expect(c.exit.M).toBeLessThan(1);
    expect(c.answer.startsWith('Not choked: exit at 150 kPa')).toBe(true);
    expect(c.notes).toEqual(['The efficiency is applied to the diverging part only, so it does not change a nozzle without one.']);
    const d = run('cd', '1.4', '287', '200', '300', '150', '0.5', '100');
    expect(d.notes[0]).toContain('a convergent nozzle is enough');
    expect(d.areaRatio).toBe(1);
  });

  it('nozzle efficiency lowers the exit velocity by √η and enlarges the exit', () => {
    const ideal = run('cd', '1.4', '287', '1000', '500', '100', '1', '100');
    const real = run('cd', '1.4', '287', '1000', '500', '100', '1', '90');
    expect(real.exit.V / ideal.exit.V).toBeCloseTo(Math.sqrt(0.9), 12);
    expect(real.throat.A).toBeCloseTo(ideal.throat.A, 14);
    expect(real.exit.A).toBeGreaterThan(ideal.exit.A);
  });

  it('random gases and pressures: energy balance, continuity and the area–Mach relation', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const g = 1.1 + rnd() * 0.57;
      const R = 100 + rnd() * 2000;
      const p0 = 100 + rnd() * 5000;
      const T0 = 300 + rnd() * 1500;
      const pb = p0 * (0.02 + rnd() * 0.95);
      const kind: NozzleKind = rnd() < 0.5 ? 'cd' : 'convergent';
      const r = run(kind, String(g), String(R), String(p0), String(T0), String(pb), '1', '100');
      const cp = (g * R) / (g - 1);
      for (const s of [r.throat, r.exit]) {
        expect(cp * s.T + (s.V * s.V) / 2).toBeCloseTo(cp * T0, 6);
        expect(s.rho * s.V * s.A).toBeCloseTo(1, 10);
      }
      if (r.choked) expect(r.areaRatio).toBeCloseTo(areaRatio(r.exit.M, g), 8);
      expect(r.exit.M).toBeLessThanOrEqual(kind === 'convergent' ? 1 + 1e-9 : 50);
    }
  });

  it('clear mistakes', () => {
    const ok = ['1.4', '287', '1000', '500', '100', '1', '100'];
    const w = (i: number, v: string) => parseNozzle('cd', ...(ok.map((x, j) => (j === i ? v : x)) as [string, string, string, string, string, string, string])).error;
    expect(w(0, '1')).toBe('γ (ratio of specific heats) must be above 1 and at most 1.7, such as 1.4 for air.');
    expect(w(1, '20')).toBe('R must be from 50 to 5000 J/(kg·K), such as 287 for air.');
    expect(w(2, '0')).toBe('The inlet (stagnation) pressure must be above 0 and at most 100000 kPa.');
    expect(w(3, '50')).toBe('The inlet (stagnation) temperature must be from 100 to 3000 K.');
    expect(w(4, '−5')).toBe('The back pressure must be above 0 kPa.');
    expect(w(4, '1000')).toBe('The back pressure must be below the inlet pressure, or nothing flows.');
    expect(w(5, '0')).toBe('The mass flow must be above 0 and at most 10000 kg/s.');
    expect(w(6, '40')).toBe('The nozzle efficiency must be from 50 to 100 %.');
  });
});
