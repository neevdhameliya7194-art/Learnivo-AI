import { describe, expect, it } from 'vitest';
import { HYDJUMP_G, jumpType, parseHydJump, solveHydJump, specificEnergy } from '../src/hydjump';

const run = (...a: Parameters<typeof parseHydJump>) => {
  const p = parseHydJump(...a);
  if (!p.values) throw new Error(p.error);
  return solveHydJump(p.values);
};

describe('Hydraulic jump', () => {
  it('q = 2 m²/s at 0.25 m: a steady jump to 1.685 m losing half the energy', () => {
    const r = run('1', '2', '0.25');
    expect(r.q).toBe(2);
    expect(r.v1).toBe(8);
    expect(r.fr1).toBeCloseTo(5.1084, 4);
    expect(r.y2).toBeCloseTo(1.6854, 4);
    expect(r.type).toBe('steady');
    expect(r.answer).toBe('q = 2 / 1 = 2 m²/s, V1 = 8 m/s, Fr1 = 5.108 (supercritical), so a jump forms: y2 = 0.25/2 × (√(1 + 8 × 5.108²) − 1) = 1.685 m, where Fr2 = 0.2918. It loses hL = 1.755 m of head (49.97% of E1 = 3.512 m), that is 34.43 kW. It is a steady jump, 1.435 m high and roughly 8.612 m long.');
  });

  it('a wide channel: q = 4.5 m²/s gives an oscillating jump', () => {
    const r = run('4', '18', '0.5');
    expect(r.type).toBe('oscillating');
    expect(r.y2).toBeCloseTo(2.634, 3);
    expect(r.power).toBeCloseTo(325.9, 1);
  });

  it('subcritical flow forms no jump', () => {
    const r = run('2', '3', '1.5');
    expect(r.jump).toBe(false);
    expect(r.hl).toBe(0);
    expect(r.yc).toBeCloseTo(0.6121, 4);
    expect(r.answer).toBe('q = 3 / 2 = 1.5 m²/s, V1 = 1 m/s, Fr1 = 0.2607. The flow is not supercritical (Fr1 ≤ 1; y1 = 1.5 m is not below the critical depth 0.6121 m), so no hydraulic jump forms. A jump needs fast, shallow flow upstream.');
  });

  it('classifies jumps by the upstream Froude number', () => {
    expect([0.5, 1, 1.2, 1.7, 2, 2.5, 4, 4.5, 9, 9.5].map(jumpType)).toEqual(['none', 'none', 'undular', 'weak', 'weak', 'oscillating', 'oscillating', 'steady', 'steady', 'strong']);
  });

  it('agrees with momentum and energy on random jumps', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const g = HYDJUMP_G;
    for (let t = 0; t < 300; t++) {
      const b = 0.5 + rnd() * 10;
      const Q = 0.1 + rnd() * 100;
      const y1 = 0.05 + rnd() * 3;
      const r = solveHydJump({ b, Q, y1 });
      const q = Q / b;
      const yc = Math.cbrt((q * q) / g);
      expect(r.jump).toBe(y1 < yc);
      // Critical depth is where specific energy is least.
      expect(specificEnergy(q, yc)).toBeCloseTo(r.emin, 9);
      expect(specificEnergy(q, yc * 1.01)).toBeGreaterThan(r.emin);
      if (!r.jump) continue;
      // The momentum function q²/(g·y) + y²/2 is the same on both sides.
      const M = (y: number) => (q * q) / (g * y) + (y * y) / 2;
      expect(M(r.y2)).toBeCloseTo(M(y1), 6);
      // The loss formula equals the drop in specific energy, and the flow leaves subcritical.
      expect(r.hl).toBeCloseTo(r.e1 - r.e2, 9);
      expect(r.hl).toBeGreaterThan(0);
      expect(r.y2).toBeGreaterThan(yc);
      expect(r.fr2).toBeLessThan(1);
      expect(r.e2).toBeGreaterThanOrEqual(r.emin - 1e-9);
    }
  });

  it('clear mistakes', () => {
    expect(parseHydJump('0', '2', '0.25').error).toBe('The channel width is a number of metres, more than 0 and at most 100.');
    expect(parseHydJump('x', '2', '0.25').error).toBe('The channel width is a number of metres, more than 0 and at most 100.');
    expect(parseHydJump('1', '', '0.25').error).toBe('The discharge Q is a number of m³/s, more than 0 and at most 10000.');
    expect(parseHydJump('1', '20000', '0.25').error).toBe('The discharge Q is a number of m³/s, more than 0 and at most 10000.');
    expect(parseHydJump('1', '2', '-1').error).toBe('The depth before the jump is a number of metres, more than 0 and at most 50.');
    expect(parseHydJump('1', '2', '0').error).toBe('The depth before the jump is a number of metres, more than 0 and at most 50.');
    expect(parseHydJump(' 1 ', '2.', '.25').values).toEqual({ b: 1, Q: 2, y1: 0.25 });
  });
});
