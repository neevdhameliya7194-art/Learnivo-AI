import { describe, expect, it } from 'vitest';
import { NPSH_G, parseNpsh, solveNpsh, waterAt } from '../src/npsh';

const base = { patm: '101.3', temp: '20', lift: '3', flow: '20', diameter: '150', length: '8', f: '0.02', k: '2.5', required: '3' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseNpsh({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveNpsh(p.values);
};

describe('NPSH and cavitation', () => {
  it('values worked by hand', () => {
    const r = run();
    // V = 0.08/(π·0.0225) = 1.1318 m/s, V²/2g = 0.06529; losses = (1.0667 + 2.5)·0.06529 = 0.2329
    expect(r.velocity).toBeCloseTo(1.1318, 4);
    expect(r.loss).toBeCloseTo(0.23285, 4);
    expect(r.air).toBeCloseTo(101300 / (998.2 * 9.81), 9); // 10.345
    expect(r.vapour).toBeCloseTo(0.2389, 4);
    expect(r.available).toBeCloseTo(6.873, 3);
    expect(r.maxLift).toBeCloseTo(6.873, 3);
    expect(r.cavitates).toBe(false);
  });

  it('water values between the table points agree with Antoine’s equation', () => {
    expect(waterAt(20)).toEqual({ pv: 2.3392, rho: 998.2 });
    expect(waterAt(100).pv).toBeCloseTo(101.42, 9);
    expect(waterAt(25).pv).toBeCloseTo(3.17, 2);
    expect(waterAt(85).pv).toBeCloseTo(57.87, 1);
    for (let t = 1; t < 100; t++) {
      const antoine = 10 ** (8.07131 - 1730.63 / (233.426 + t)) * 0.133322;
      expect(Math.abs(waterAt(t).pv / antoine - 1)).toBeLessThan(0.015);
      expect(waterAt(t).pv).toBeGreaterThan(waterAt(t - 1).pv);
    }
  });

  it('boiling water has no head to spare: the pump must be below the tank', () => {
    const r = run({ temp: '100', patm: '101.42', lift: '-4' });
    expect(r.available).toBeCloseTo(4 - r.loss, 9);
    expect(run({ temp: '100', patm: '101.42' }).answer).toMatch(/^Cavitation: −3\.\d+ m of NPSH is available, but the pump needs 3 m\. It must sit at least 3\.\d+ m below the water level\.$/);
  });

  it('at the highest place the pump is just safe, and an energy balance agrees (random)', () => {
    let seed = 9;
    const u = (a: number, b: number) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 300; i++) {
      const input = { patm: u(60, 110), temp: u(0, 100), lift: u(-8, 8), flow: u(5, 60), diameter: u(100, 300), length: u(0, 40), f: u(0.01, 0.04), k: u(0, 6), required: u(1, 6) };
      const r = solveNpsh(input);
      const edge = solveNpsh({ ...input, lift: r.maxLift });
      expect(edge.available).toBeCloseTo(input.required, 9);
      expect(edge.cavitates).toBe(false);
      expect(solveNpsh({ ...input, lift: r.maxLift + 0.01 }).cavitates).toBe(true);
      // Definition at the inlet: (p + ρV²/2 − pv)/ρg.
      expect((r.inlet * 1000 + (r.rho * r.velocity ** 2) / 2 - r.pv * 1000) / (r.rho * NPSH_G)).toBeCloseTo(r.available, 9);
      expect(solveNpsh({ ...input, flow: input.flow * 1.1 }).available).toBeLessThanOrEqual(r.available);
    }
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof base>) => parseNpsh({ ...base, ...o }).error;
    expect(e({ patm: '10' })).toBe('The air pressure must be 20 to 200 kPa.');
    expect(e({ temp: '101' })).toBe('The water temperature must be 0 to 100 °C.');
    expect(e({ lift: 'x' })).toBe('The height of the pump must be −50 to 50 m; use a minus sign below the water.');
    expect(e({ flow: '0' })).toBe('The flow must be 0.01 to 5000 L/s.');
    expect(e({ diameter: '5' })).toBe('The pipe diameter must be 10 to 3000 mm.');
    expect(e({ length: '-1' })).toBe('The pipe length must be 0 to 1000 m.');
    expect(e({ f: '0.2' })).toBe('The friction factor must be 0 to 0.1.');
    expect(e({ k: '' })).toBe('The sum of the loss factors K must be 0 to 100.');
    expect(e({ required: '0' })).toBe('The required NPSH must be 0.1 to 50 m.');
    expect(e({ flow: '500' })).toBe('The water would move at 28.29 m/s. Use a wider pipe or less flow (up to 15 m/s).');
    expect(parseNpsh({ ...base, lift: '−2' }).values!.lift).toBe(-2);
  });
});
