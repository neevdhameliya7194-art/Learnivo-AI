import { describe, expect, it } from 'vitest';
import { analyseProcess, carnot, checkProcess, diesel, GASES, otto, sig4, type ProcessInput } from '../src/thermo';

const base: ProcessInput = { gas: GASES.air, mass: 1, p1: 100, t1: 300, process: 'isothermal', n: 1.3, end: 'P', value: 500 };

describe('ideal gas processes', () => {
  it('isothermal compression of 1 kg of air from 100 to 500 kPa at 300 K', () => {
    const r = analyseProcess(base);
    expect(r.v1).toBeCloseTo(0.861, 4);
    expect(r.v2).toBeCloseTo(0.1722, 4);
    expect(r.work).toBeCloseTo(-138.57, 1);
    expect(r.dU).toBe(0);
    expect(r.heat).toBeCloseTo(r.work, 9);
    expect(r.dS).toBeCloseTo(-0.4619, 3);
    expect(r.steps[0]).toBe('V₁ = mRT₁ ÷ P₁ = 1 × 0.287 × 300 ÷ 100 = 0.861 m³.');
  });
  it('isobaric heating: W = mR ΔT and Q = m cp ΔT', () => {
    const r = analyseProcess({ ...base, process: 'isobaric', end: 'T', value: 600 });
    expect(r.v2).toBeCloseTo(1.722, 4);
    expect(r.work).toBeCloseTo(86.1, 6);
    expect(r.heat).toBeCloseTo(1.005 * 300, 6);
    expect(r.dH).toBeCloseTo(r.heat, 9);
  });
  it('isochoric heating: no work, Q = m cv ΔT', () => {
    const r = analyseProcess({ ...base, process: 'isochoric', end: 'P', value: 200 });
    expect(r.t2).toBeCloseTo(600, 9);
    expect(r.work).toBe(0);
    expect(r.heat).toBeCloseTo(0.718 * 300, 6);
    expect(r.dS).toBeCloseTo(0.718 * Math.log(2), 6);
  });
  it('reversible adiabatic compression to one tenth of the volume', () => {
    const r = analyseProcess({ ...base, process: 'adiabatic', end: 'V', value: 0.0861 });
    expect(r.gamma).toBeCloseTo(1.3997, 3);
    expect(r.t2).toBeCloseTo(300 * 10 ** (r.gamma - 1), 4);
    expect(r.heat).toBe(0);
    expect(r.work).toBeCloseTo(-r.dU, 6);
    expect(r.dS).toBe(0);
  });
  it('polytropic n = 1.3, given the final temperature', () => {
    const r = analyseProcess({ ...base, process: 'polytropic', end: 'T', value: 450 });
    expect(r.work).toBeCloseTo((0.287 * (300 - 450)) / 0.3, 6);
    expect(r.p2 * r.v2 ** 1.3).toBeCloseTo(r.p1 * r.v1 ** 1.3, 6);
    expect(r.heat).toBeCloseTo(r.dU + r.work, 9);
  });
  it('state 2 always obeys PV = mRT, and the first law always balances', () => {
    for (const process of ['isothermal', 'isobaric', 'isochoric', 'adiabatic', 'polytropic'] as const)
      for (const end of ['P', 'V', 'T'] as const)
        for (const gas of Object.values(GASES)) {
          const x: ProcessInput = { gas, mass: 2, p1: 150, t1: 320, process, n: 1.25, end, value: end === 'P' ? 400 : end === 'V' ? 0.5 : 450 };
          if (checkProcess(x)) continue;
          const r = analyseProcess(x);
          expect(r.p2 * r.v2).toBeCloseTo(2 * gas.R * r.t2, 6);
          expect(r.heat).toBeCloseTo(r.dU + r.work, 6);
          expect(r.curve[24]!.p).toBeCloseTo(r.p2, 6);
        }
  });
  it('explains impossible inputs', () => {
    expect(checkProcess({ ...base, end: 'T' })).toBe('In an isothermal process the temperature does not change, so give one of the other two for the final state.');
    expect(checkProcess({ ...base, process: 'polytropic', n: 1 })).toBe('n = 1 is the isothermal process. Choose Isothermal instead.');
    expect(checkProcess({ ...base, t1: -5 })).toMatch(/above 0 K/);
    expect(checkProcess(base)).toBeNull();
    expect(sig4(-12.3456)).toBe('−12.35');
  });
});

describe('cycles', () => {
  it('Carnot between 800 K and 300 K is 62.5%', () => {
    expect(carnot(800, 300)).toMatchObject({ efficiency: 0.625 });
    expect(carnot(300, 300)).toEqual({ error: 'The source must be hotter than the sink.' });
  });
  it('Otto with r = 8 is 56.5%', () => {
    const r = otto(8, 1.4);
    expect('efficiency' in r && r.efficiency).toBeCloseTo(0.5647, 4);
    expect(otto(1, 1.4)).toHaveProperty('error');
  });
  it('Diesel with r = 18 and cut-off 2 is 63.2% (Çengel)', () => {
    const r = diesel(18, 2, 1.4);
    expect('efficiency' in r && r.efficiency).toBeCloseTo(0.6316, 4);
    expect(diesel(18, 1, 1.4)).toEqual({ error: 'The cut-off ratio must be more than 1 and less than the compression ratio.' });
  });
});
