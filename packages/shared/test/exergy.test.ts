import { describe, expect, it } from 'vitest';
import { fmtExergy, parseExergy, solveExergy, type ExergyMode } from '../src/exergy';

const F = { q: '1000', t1: '500', t2: '300', t0: '30', m: '1', c: '4.187' };
const run = (mode: ExergyMode, f: Partial<typeof F> = {}) => {
  const p = parseExergy(mode, { ...F, ...f });
  if (!p.values) throw new Error(p.error);
  return solveExergy(p.values);
};

describe('Available energy and irreversibility', () => {
  it('heat flowing from 500 °C to 300 °C with surroundings at 30 °C', () => {
    const r = run('transfer');
    expect(r.T1).toBeCloseTo(773.15, 10);
    expect(r.ae1).toBeCloseTo(1000 * (1 - 303.15 / 773.15), 9);
    expect(r.ae2).toBeCloseTo(1000 * (1 - 303.15 / 573.15), 9);
    expect(r.loss).toBeCloseTo(r.ae1 - r.ae2, 9);
    expect(r.sgen).toBeCloseTo(1000 / 573.15 - 1000 / 773.15, 12);
    expect(r.ae1 + r.ue1).toBeCloseTo(1000, 9);
    expect(fmtExergy(r.ae1)).toBe('607.9');
    expect(fmtExergy(r.loss)).toBe('136.8');
    expect(r.answer).toBe('Of 1000 kJ of heat at 500 °C, 607.9 kJ is available with surroundings at 30 °C; after flowing down to 300 °C only 471.1 kJ is, so 136.8 kJ of available energy is lost (T0 × entropy generated 0.4513 kJ/K).');
  });

  it('no loss when the heat does not change temperature', () => {
    const r = run('transfer', { t2: '500' });
    expect(r.loss).toBe(0);
    expect(r.answer).toBe('Heat of 1000 kJ at 500 °C has 607.9 kJ available (60.79%) with surroundings at 30 °C; passing it to the same temperature loses nothing.');
  });

  it('a finite body cooled to the surroundings agrees with adding up small steps of Q·(1 − T0/T)', () => {
    const r = run('body', { t1: '90', t0: '25', m: '2', c: '4.187' });
    const mc = 2 * 4.187;
    const T0 = 298.15;
    let ae = 0;
    const steps = 200000;
    const dT = (363.15 - T0) / steps;
    for (let i = 0; i < steps; i++) {
      const T = T0 + (i + 0.5) * dT;
      ae += mc * dT * (1 - T0 / T);
    }
    expect(r.q).toBeCloseTo(mc * 65, 9);
    expect(r.ae1).toBeCloseTo(ae, 6);
    expect(r.ae1 + r.ue1).toBeCloseTo(r.q, 9);
    expect(r.working[2]).toBe('Entropy given out = m·c·ln(T/T0) = 8.374 × ln(363.15/298.15) = 1.652 kJ/K.');
    expect(r.answer).toBe(`Cooling the body from 90 °C to the surroundings at 25 °C gives out ${fmtExergy(r.q)} kJ of heat, of which ${fmtExergy(r.ae1)} kJ (${fmtExergy(r.fraction * 100)}%) is available energy that an ideal engine could turn into work and ${fmtExergy(r.ue1)} kJ is unavailable.`);
  });

  it('the loss grows as t2 falls and as t0 rises, and is never negative', () => {
    let prev = -1;
    for (const t2 of [500, 400, 300, 200, 100, 30]) {
      const l = run('transfer', { t2: String(t2) }).loss;
      expect(l).toBeGreaterThan(prev);
      prev = l;
    }
    expect(run('transfer', { t0: '40' }).loss).toBeGreaterThan(run('transfer', { t0: '20' }).loss);
  });

  it('clear mistakes', () => {
    expect(parseExergy('transfer', { ...F, t0: 'x' }).error).toBe('Type the surroundings temperature t0 in °C, from −200 to 3000.');
    expect(parseExergy('transfer', { ...F, t1: '' }).error).toBe('Type the source temperature in °C, up to 3000.');
    expect(parseExergy('body', { ...F, t1: '4000' }).error).toBe('Type the body temperature in °C, up to 3000.');
    expect(parseExergy('transfer', { ...F, t1: '20' }).error).toBe('The source must be hotter than the surroundings (t0 = 30 °C).');
    expect(parseExergy('transfer', { ...F, q: '0' }).error).toBe('The heat Q is a positive number of kJ.');
    expect(parseExergy('transfer', { ...F, t2: '' }).error).toBe('Type the temperature the heat flows into, in °C.');
    expect(parseExergy('transfer', { ...F, t2: '600' }).error).toBe('Heat flows on its own only from hot to cold, so t2 cannot be above t1.');
    expect(parseExergy('transfer', { ...F, t2: '10' }).error).toBe('The receiving temperature t2 cannot be below the surroundings (t0 = 30 °C).');
    expect(parseExergy('body', { ...F, m: '-1' }).error).toBe('The mass m is a positive number of kg.');
    expect(parseExergy('body', { ...F, c: '0' }).error).toBe('The specific heat c is a positive number of kJ/kg·K, such as 4.187 for water.');
    expect(parseExergy('transfer', { ...F, t0: '−20' }).values?.t0).toBe(-20);
  });
});
