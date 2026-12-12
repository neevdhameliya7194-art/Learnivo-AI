import { describe, expect, it } from 'vitest';
import { parsePsychro, psychroSatPressure, solvePsychro, type PsychroMode } from '../src/psychro';

const run = (mode: PsychroMode, t: string, x: string, p = '101.325') => {
  const q = parsePsychro(mode, t, x, p);
  if (!q.values) throw new Error(q.error);
  return solvePsychro(q.values);
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Psychrometry', () => {
  it('saturation pressure matches steam tables', () => {
    expect(psychroSatPressure(0.01)).toBeCloseTo(0.6117, 3);
    expect(psychroSatPressure(20)).toBeCloseTo(2.339, 3);
    expect(psychroSatPressure(25)).toBeCloseTo(3.17, 2);
    expect(psychroSatPressure(50)).toBeCloseTo(12.35, 1);
    expect(psychroSatPressure(100)).toBeCloseTo(101.42, 1);
  });

  it('40 °C dry bulb, 20 °C wet bulb: hand-worked ASHRAE relations', () => {
    const r = run('wb', '40', '20');
    const ws20 = (0.621945 * psychroSatPressure(20)) / (101.325 - psychroSatPressure(20));
    const w = ((2501 - 2.326 * 20) * ws20 - 1.006 * 20) / (2501 + 1.86 * 40 - 4.186 * 20);
    expect(r.w).toBeCloseTo(w, 12);
    expect(r.w).toBeCloseTo(0.0064, 4);
    expect(r.h).toBeCloseTo(1.006 * 40 + w * (2501 + 1.86 * 40), 9);
    expect(r.rh).toBeGreaterThan(13);
    expect(r.rh).toBeLessThan(15);
  });

  it('saturated air: dew point and wet bulb equal the dry bulb', () => {
    const r = run('rh', '25', '100');
    expect(r.dew).toBeCloseTo(25, 6);
    expect(r.wb!).toBeCloseTo(25, 6);
    expect(r.mu).toBeCloseTo(1, 12);
  });

  it('round trip: relative humidity → wet bulb → relative humidity, with Tdew ≤ Twb ≤ T', () => {
    const r = rng(5);
    let checked = 0;
    for (let i = 0; i < 80; i++) {
      const t = 5 + 50 * r();
      const rh = 20 + 80 * r();
      const p = 70 + 40 * r();
      const a = run('rh', String(t), String(rh), String(p));
      if (a.wb === null) continue;
      checked++;
      if (a.dew !== null) {
        expect(psychroSatPressure(a.dew)).toBeCloseTo(a.pv, 9);
        expect(a.dew).toBeLessThanOrEqual(a.wb + 1e-9);
      } else expect(a.pv).toBeLessThan(psychroSatPressure(0));
      expect(a.wb!).toBeLessThanOrEqual(t + 1e-9);
      const b = run('wb', String(t), String(a.wb), String(p));
      expect(b.rh).toBeCloseTo(rh, 6);
      expect(b.w).toBeCloseTo(a.w, 9);
      expect(b.h).toBeCloseTo(a.h, 6);
    }
    expect(checked).toBeGreaterThan(70);
  });

  it('dry, cold air: dew point below 0 °C is reported, not invented', () => {
    const r = run('rh', '5', '10');
    expect(r.dew).toBeNull();
    expect(r.steps[3]).toContain('below 0 °C (a frost point, not computed here)');
    expect(r.answer).toContain('dew point below 0 °C');
  });

  it('lower pressure holds more moisture for the same relative humidity', () => {
    expect(run('rh', '30', '50', '80').w).toBeGreaterThan(run('rh', '30', '50', '101.325').w);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parsePsychro('rh', '', '50', '101.325').error).toBe('Type the dry-bulb temperature in °C.');
    expect(parsePsychro('rh', '70', '50', '101.325').error).toBe('Keep the dry-bulb temperature between 0 and 60 °C.');
    expect(parsePsychro('rh', '30', '50', 'x').error).toBe('Type the total pressure in kPa (101.325 at sea level).');
    expect(parsePsychro('rh', '30', '50', '200').error).toBe('Keep the pressure between 50 and 110 kPa.');
    expect(parsePsychro('rh', '30', '', '101.325').error).toBe('Type the relative humidity in %.');
    expect(parsePsychro('rh', '30', '0', '101.325').error).toBe('The relative humidity must be more than 0 and at most 100 %.');
    expect(parsePsychro('wb', '30', 'a', '101.325').error).toBe('Type the wet-bulb temperature in °C.');
    expect(parsePsychro('wb', '30', '32', '101.325').error).toBe('The wet bulb cannot be warmer than the dry bulb.');
    expect(parsePsychro('wb', '30', '-1', '101.325').error).toBe('Keep the wet bulb at 0 °C or above (below that the wick freezes).');
    expect(parsePsychro('wb', '60', '1', '101.325').error).toBe('That wet bulb is too low for this dry bulb: the air would need negative moisture.');
  });
});
