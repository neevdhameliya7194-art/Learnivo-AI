import { describe, expect, it } from 'vitest';
import { parsePfc, pfcFarads, solvePfc } from '../src/pfc';

const run = (...a: Parameters<typeof parsePfc>) => {
  const p = parsePfc(...a);
  if (!p.values) throw new Error(p.error);
  return solvePfc(p.values);
};

describe('Power factor correction', () => {
  it('single-phase motor: 5 kW at 0.7 lagging to 0.95 on 230 V, 50 Hz (textbook)', () => {
    const r = run('1', '5', '0.7', '0.95', '230', '50');
    expect(r.q1).toBeCloseTo(5.1012, 3);
    expect(r.q2).toBeCloseTo(1.6434, 3);
    expect(r.qc).toBeCloseTo(3.4578, 3);
    expect(r.c * 1e6).toBeCloseTo(208.07, 1);
    expect(r.i1).toBeCloseTo(31.056, 2);
    expect(r.i2).toBeCloseTo(22.883, 2);
    expect(r.cDelta).toBeNull();
    expect(r.answer).toBe('Raising the power factor from 0.7 to 0.95 at 5 kW needs 3.458 kVAR: a 208.1 µF capacitor. The line current falls from 31.06 A to 22.88 A, 26.32 % less.');
    expect(r.steps[0]).toBe('φ1 = cos⁻¹ 0.7 = 45.57°, so Q1 = P tan φ1 = 5 × 1.02 = 5.101 kVAR.');
  });

  it('three-phase: a star bank needs three times the capacitance of a delta bank', () => {
    const r = run('3', '100', '0.75', '0.95', '400', '50');
    expect(r.qc).toBeCloseTo(100 * (Math.tan(Math.acos(0.75)) - Math.tan(Math.acos(0.95))), 9);
    expect(r.cStar! / r.cDelta!).toBeCloseTo(3, 12);
    expect(r.c).toBe(r.cDelta);
    expect(r.i1).toBeCloseTo(100000 / 0.75 / (Math.sqrt(3) * 400), 9);
    expect(r.answer).toContain('per phase in delta');
  });

  it('independent check: each capacitor really supplies its share of Qc (V²ωC), and S² = P² + Q²', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const phases = rnd() < 0.5 ? '1' : '3';
      const p = 1 + Math.floor(rnd() * 500);
      const pf1 = Number((0.3 + rnd() * 0.6).toFixed(2));
      const pf2 = Math.min(1, Number((pf1 + 0.01 + rnd() * (1 - pf1)).toFixed(2)));
      if (pf2 <= pf1) continue;
      const v = [230, 400, 415, 11000][Math.floor(rnd() * 4)]!;
      const f = rnd() < 0.5 ? 50 : 60;
      const r = run(phases, String(p), String(pf1), String(pf2), String(v), String(f));
      const w = 2 * Math.PI * f;
      if (phases === '1') expect((v * v * w * r.c) / 1000).toBeCloseTo(r.qc, 6);
      else {
        expect((3 * v * v * w * r.cDelta!) / 1000).toBeCloseTo(r.qc, 6);
        expect((3 * (v / Math.sqrt(3)) ** 2 * w * r.cStar!) / 1000).toBeCloseTo(r.qc, 6);
      }
      expect(r.s1 ** 2).toBeCloseTo(p ** 2 + r.q1 ** 2, 4);
      expect(r.s2 ** 2).toBeCloseTo(p ** 2 + r.q2 ** 2, 4);
      expect(r.i2).toBeLessThan(r.i1);
      expect(r.drop).toBeCloseTo(100 * (1 - pf1 / pf2), 9);
    }
  });

  it('unity target removes all reactive power', () => {
    const r = run('1', '10', '0.8', '1', '230', '50');
    expect(r.q2).toBeCloseTo(0, 12);
    expect(r.qc).toBeCloseTo(7.5, 9);
  });

  it('formats capacitance', () => {
    expect(pfcFarads(2.0807e-4)).toBe('208.1 µF');
    expect(pfcFarads(0.25)).toBe('250 mF');
    expect(pfcFarads(4.7e-8)).toBe('47 nF');
  });

  it('clear mistakes', () => {
    expect(parsePfc('2', '5', '0.7', '0.95', '230', '50').error).toBe('Choose a single-phase or three-phase supply.');
    expect(parsePfc('1', '0', '0.7', '0.95', '230', '50').error).toBe('The load power must be above 0 and at most 100000 kW.');
    expect(parsePfc('1', '', '0.7', '0.95', '230', '50').error).toBe('The load power must be above 0 and at most 100000 kW.');
    expect(parsePfc('1', '5', '1', '0.95', '230', '50').error).toBe('The present power factor must be between 0 and 1 (lagging), such as 0.7.');
    expect(parsePfc('1', '5', 'x', '0.95', '230', '50').error).toBe('The present power factor must be between 0 and 1 (lagging), such as 0.7.');
    expect(parsePfc('1', '5', '0.7', '1.2', '230', '50').error).toBe('The target power factor must be above 0 and at most 1.');
    expect(parsePfc('1', '5', '0.9', '0.8', '230', '50').error).toBe('The target power factor must be higher than the present one, or no capacitor is needed.');
    expect(parsePfc('1', '5', '0.7', '0.95', '−230', '50').error).toBe('The voltage must be above 0 and at most 1000000 V.');
    expect(parsePfc('1', '5', '0.7', '0.95', '230', '0').error).toBe('The frequency must be above 0 and at most 1000 Hz.');
  });
});
