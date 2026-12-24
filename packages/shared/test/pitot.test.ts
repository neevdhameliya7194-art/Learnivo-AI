import { describe, expect, it } from 'vitest';
import { parsePitot, pitotShow, pitotVelocity, solvePitot } from '../src/pitot';

const run = (...a: Parameters<typeof parsePitot>) => {
  const p = parsePitot(...a);
  if (!p.values) throw new Error(p.error);
  return solvePitot(p.values);
};

describe('Pitot-static tube', () => {
  it('water in a pipe with a mercury manometer (textbook: x = 12.6·h)', () => {
    const r = run('1000', '13600', '50', '0.98');
    expect(r.head).toBeCloseTo(0.63, 10); // 0.05 × (13.6 − 1)
    expect(r.dp).toBeCloseTo(6180.3, 6);
    expect(r.ideal).toBeCloseTo(Math.sqrt(2 * 9.81 * 0.63), 10);
    expect(r.v).toBeCloseTo(3.4455, 3);
    expect(r.mach).toBeNull();
    expect(r.steps).toHaveLength(4);
    expect(r.answer).toBe('Velocity at the tip = 3.445 m/s. The manometer shows a dynamic pressure of 6180 Pa, a velocity head of 0.63 m of the flowing fluid.');
  });

  it('air in a duct with a water manometer, with the Mach check', () => {
    const r = run('1.2', '1000', '12', '1');
    expect(r.dp).toBeCloseTo(998.8 * 9.81 * 0.012, 9);
    expect(r.v).toBeCloseTo(14.0, 1);
    expect(r.mach).toBeCloseTo(r.v / 343, 12);
    expect(r.steps[4]).toContain('below 0.3, so treating the gas as incompressible is fine.');
    const fast = run('1.2', '13600', '80', '1');
    expect(fast.mach!).toBeGreaterThan(0.3);
    expect(fast.steps[4]).toContain('above 0.3');
  });

  it('obeys Bernoulli: stagnation pressure rise equals ½ρv² for C = 1, and v grows as √h', () => {
    let seed = 99;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 200; i++) {
      const rho = 0.5 + rnd() * 1500;
      const rhoM = rho + 1 + rnd() * 12000;
      const h = 1 + rnd() * 500;
      const r = solvePitot({ rho, rhoM, h, c: 1 });
      expect(0.5 * rho * r.v * r.v).toBeCloseTo(r.dp, 6);
      expect(r.head).toBeCloseTo((r.v * r.v) / (2 * 9.81), 9);
      expect(pitotVelocity(rho, rhoM, 4 * h, 1)).toBeCloseTo(2 * r.v, 9);
      const c = 0.9;
      expect(solvePitot({ rho, rhoM, h, c }).v).toBeCloseTo(c * r.v, 9);
    }
  });

  it('draws a curve from zero to twice the reading that passes through the answer', () => {
    const r = run('1000', '13600', '50', '0.98');
    expect(r.curve).toHaveLength(41);
    expect(r.curve[0]).toEqual({ h: 0, v: 0 });
    expect(r.curve[20]!.h).toBeCloseTo(50, 12);
    expect(r.curve[20]!.v).toBeCloseTo(r.v, 12);
    expect(r.curve[40]!.h).toBeCloseTo(100, 12);
    expect(pitotShow(-0.012345)).toBe('−0.01235');
    expect(pitotShow(0)).toBe('0');
  });

  it('explains every mistake', () => {
    expect(parsePitot('', '1000', '12', '1').error).toBe('The density of the flowing fluid is a number from 0.05 to 20000 kg/m³ (air is about 1.2, water 1000).');
    expect(parsePitot('0', '1000', '12', '1').error).toContain('density of the flowing fluid');
    expect(parsePitot('1.2', 'x', '12', '1').error).toBe('The density of the manometer liquid is a number up to 20000 kg/m³ (water 1000, mercury 13600).');
    expect(parsePitot('1000', '800', '12', '1').error).toBe('The manometer liquid must be denser than the flowing fluid, or it would not stay at the bottom of the U-tube.');
    expect(parsePitot('1000', '1000', '12', '1').error).toContain('must be denser');
    expect(parsePitot('1.2', '1000', '0', '1').error).toBe('The manometer reading is more than 0 and at most 2000 mm.');
    expect(parsePitot('1.2', '1000', '2001', '1').error).toContain('at most 2000 mm');
    expect(parsePitot('1.2', '1000', '12', '1.1').error).toBe('The coefficient of the tube is a number from 0.5 to 1 (a good tube is 0.98 to 1).');
    expect(parsePitot('1.2', '1000', '12', '').error).toContain('coefficient of the tube');
  });
});
