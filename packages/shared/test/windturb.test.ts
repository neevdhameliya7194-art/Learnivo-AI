import { describe, expect, it } from 'vitest';
import { BETZ, fmtWindPower, parseWind, solveWind, windCp } from '../src/windturb';

const run = (...a: Parameters<typeof parseWind>) => {
  const p = parseWind(...a);
  if (!p.values) throw new Error(p.error);
  return solveWind(p.values);
};

describe('Wind turbine and the Betz limit', () => {
  it('reaches 16/27 at a = 1/3', () => {
    const r = run('100', '10', '1.225', '1/3', '15');
    expect(r.cp).toBeCloseTo(16 / 27, 12);
    expect(r.ct).toBeCloseTo(8 / 9, 12);
    expect(r.vWake).toBeCloseTo(10 / 3, 12);
    expect(r.tipRatio).toBeCloseTo(7.854, 3);
    expect(r.answer).toBe('The rotor takes 2.851 MW out of the 4.811 MW in the wind: Cp = 0.5926, which is 100% of the Betz limit.');
  });

  it('no slowing factor beats the Betz limit', () => {
    for (let i = 0; i <= 500; i++) expect(windCp(i / 1000)).toBeLessThanOrEqual(BETZ + 1e-12);
  });

  it('agrees with mass flow, momentum and energy worked out separately', () => {
    for (const [d, v, rho, a] of [[100, 10, 1.225, 0.1], [2.5, 6, 1.2, 0.2], [40, 13, 1.1, 0.42]] as const) {
      const r = run(String(d), String(v), String(rho), String(a), '20');
      const flow = rho * r.area * r.vRotor;
      expect(r.power).toBeCloseTo(0.5 * flow * (v ** 2 - r.vWake ** 2), 5);
      expect(r.thrust).toBeCloseTo(flow * (v - r.vWake), 6);
      // The same air passes every section of the stream.
      expect(v * r.rAhead ** 2).toBeCloseTo(r.vRotor, 10);
      expect(r.vWake * r.rBehind ** 2).toBeCloseTo(r.vRotor, 10);
    }
  });

  it('twice the wind gives eight times the power', () => {
    expect(run('50', '12', '1.2', '0.3', '0').power / run('50', '6', '1.2', '0.3', '0').power).toBeCloseTo(8, 10);
    expect(run('50', '12', '1.2', '0', '0').power).toBe(0);
    expect(run('50', '12', '1.2', '0.5', '0').vWake).toBe(0);
  });

  it('formats powers and names clear mistakes', () => {
    expect([fmtWindPower(325.72), fmtWindPower(1500), fmtWindPower(2.5e6), fmtWindPower(999.99)]).toEqual(['325.7 W', '1.5 kW', '2.5 MW', '1 kW']);
    expect(parseWind('0', '10', '1.2', '0.3', '1').error).toBe('The rotor diameter is a number from 0.5 to 300 m.');
    expect(parseWind('10', '40', '1.2', '0.3', '1').error).toBe('The wind speed is a number from 1 to 30 m/s.');
    expect(parseWind('10', '10', '9', '0.3', '1').error).toBe('The air density is a number from 0.8 to 1.5 kg/m³. At sea level it is about 1.225.');
    expect(parseWind('10', '10', '1.2', '0.6', '1').error).toBe('The slowing factor a is from 0 to 0.5, and may be a fraction such as 1/3.');
    expect(parseWind('10', '10', '1.2', '1/0', '1').error).toContain('slowing factor');
    expect(parseWind('10', '10', '1.2', '0.3', '-1').error).toBe('The rotor speed is a number from 0 to 2000 turns per minute.');
  });
});
