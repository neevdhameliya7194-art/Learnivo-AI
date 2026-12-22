import { describe, expect, it } from 'vitest';
import { parsePlate, plateSpeed, showPlate, solvePlate } from '../src/plateflow';

const base = { h: '2', U: '0', G: '6000', mu: '0.1', rho: '900' };
const run = (f: Partial<typeof base>) => {
  const p = parsePlate({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solvePlate(p.values);
};
const error = (f: Partial<typeof base>) => parsePlate({ ...base, ...f }).error;

describe('Flow between parallel plates', () => {
  it('fixed plates: q = G·h³/12μ, the fastest speed is 1.5 times the mean, in the middle', () => {
    const r = run({});
    expect(r.q).toBeCloseTo((6000 * 0.002 ** 3) / 1.2, 14);
    expect(r.max.u / r.mean).toBeCloseTo(1.5, 12);
    expect(r.max.y).toBeCloseTo(0.001, 14);
    expect([r.shearLow, r.shearHigh]).toEqual([6, -6]);
    expect(r.answer).toBe('Each metre of width carries 0.04 litres a second at a mean speed of 0.02 m/s.');
  });

  it('moving plate without a pressure drop: a straight line, the same shear everywhere', () => {
    const r = run({ U: '1', G: '0' });
    expect(r.mean).toBeCloseTo(0.5, 12);
    expect([r.shearLow, r.shearHigh]).toEqual([50, 50]);
    expect(r.max).toEqual({ u: 1, y: 0.002 });
    expect(r.lines[2]).toBe('du/dy is never 0 between the plates, so the fastest fluid is at the moving plate.');
  });

  it('back flow starts at 2μU/h², and the discharge stops at 6μU/h²', () => {
    // 2·0.1·1/0.002² = 50000 and 150000 Pa/m
    expect(run({ U: '1', G: '-49000' }).backTo).toBeNull();
    expect(run({ U: '1', G: '-51000' }).backTo).toBeGreaterThan(0);
    const r = run({ U: '1', G: '-150000' });
    expect(r.stopG).toBeCloseTo(-150000, 6);
    expect(r.q).toBeCloseTo(0, 15);
    expect(plateSpeed(r.input, r.backTo!)).toBeCloseTo(0, 12);
    expect(r.min.u).toBeLessThan(0);
  });

  it('warns above the laminar limit', () => {
    const r = run({ h: '10', U: '5', G: '0', mu: '0.001', rho: '1000' });
    expect(r.laminar).toBe(false);
    expect(r.answer).toContain('do not trust these numbers');
  });

  it('against adding up thin layers and balancing forces, for random cases', () => {
    let seed = 3;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    for (let t = 0; t < 300; t++) {
      const input = { h: rnd(0.0005, 0.01), U: rnd(0, 3), G: rnd(-20000, 20000), mu: rnd(0.01, 1), rho: 900 };
      const r = solvePlate(input);
      const n = 4000;
      let [q, hi, lo, back] = [0, 0, 0, 0];
      for (let i = 0; i < n; i++) {
        const y = ((i + 0.5) * input.h) / n;
        const u = plateSpeed(input, y);
        q += (u * input.h) / n;
        hi = Math.max(hi, u);
        lo = Math.min(lo, u);
        if (u < 0) back = y;
      }
      const scale = Math.max(hi, -lo);
      expect(Math.abs(q - r.q)).toBeLessThan(1e-6 * scale * input.h);
      expect(Math.abs(hi - r.max.u)).toBeLessThan(2e-3 * scale);
      expect(Math.abs(lo - r.min.u)).toBeLessThan(2e-3 * scale);
      expect(Math.abs((r.backTo ?? 0) - back)).toBeLessThan((2 * input.h) / n);
      // The pressure drop over the gap is carried by the two plates.
      expect(r.shearLow - r.shearHigh).toBeCloseTo(input.G * input.h, 8);
      expect(plateSpeed(input, 0)).toBe(0);
      expect(plateSpeed(input, input.h)).toBeCloseTo(input.U, 12);
    }
  });

  it('numbers and mistakes', () => {
    expect([showPlate(-0.00004), showPlate(0.25), showPlate(2.5e7)]).toEqual(['−4 × 10⁻⁵', '0.25', '2.5 × 10⁷']);
    expect(error({ h: '0' })).toBe('The gap must be 0.01 to 100 mm.');
    expect(error({ U: '-1' })).toBe('The plate speed must be 0 to 50 m/s.');
    expect(error({ G: '' })).toBe('The pressure drop must be from −10000000 to 10000000 Pa for each metre.');
    expect(error({ mu: '0' })).toBe('The viscosity must be 0.00001 to 100 Pa·s.');
    expect(error({ rho: '0' })).toBe('The density must be 0.1 to 20000 kg/m³.');
    expect(error({ G: '0' })).toBe('Nothing moves the fluid. Give the plate a speed or the fluid a pressure drop.');
  });
});
