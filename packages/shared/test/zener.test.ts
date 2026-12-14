import { describe, expect, it } from 'vitest';
import { parseZener, solveZener, zenerAt } from '../src/zener';

const run = (...a: Parameters<typeof parseZener>) => {
  const p = parseZener(...a);
  if (!p.values) throw new Error(p.error);
  return solveZener(p.values);
};

describe('Zener diode regulator', () => {
  it('textbook case: 15–20 V, 10 V Zener, 200 Ω, 1 kΩ load', () => {
    const r = run('15', '20', '10', '200', '1000', '5', '0.5');
    expect(r.low).toMatchObject({ vl: 10, status: 'ok' });
    expect(r.low.is).toBeCloseTo(25, 9);
    expect(r.low.il).toBeCloseTo(10, 9);
    expect(r.low.iz).toBeCloseTo(15, 9);
    expect(r.high.iz).toBeCloseTo(40, 9);
    expect(r.high.pz).toBeCloseTo(0.4, 9);
    expect(r.izMaxMa).toBeCloseTo(50, 9);
    expect(r.rsRange![0]).toBeCloseTo(166.667, 2);
    expect(r.rsRange![1]).toBeCloseTo(333.333, 2);
    expect(r.rlMin).toBeCloseTo(500, 6);
    expect(r.regulates).toBe(true);
    expect(r.answer).toBe('Regulates at 10 V from 15 to 20 V: Iz goes from 15 to 40 mA, Pz up to 0.4 W.');
    expect(r.lines[3]).toBe('For RL = 1000 Ω, Rs must lie between (Vin(max) − Vz) ÷ (Iz(max) + IL) = 166.7 Ω and (Vin(min) − Vz) ÷ (Iz(min) + IL) = 333.3 Ω; Rs = 200 Ω is inside that range');
  });

  it('drops out, runs near the knee, or overloads', () => {
    const off = run('12', '20', '10', '200', '500', '5', '0.5');
    expect(off.low.status).toBe('off');
    expect(off.low.vl).toBeCloseTo(12 * 500 / 700, 9);
    expect(off.answer).toBe('Drops out at 12 V: the output falls to 8.571 V because the Zener stops conducting.');
    const knee = run('15', '20', '10', '200', '600', '10', '0.5');
    expect(knee.low.status).toBe('low');
    expect(knee.answer).toBe('Poor regulation at 15 V: Iz = 8.333 mA is below Iz(min) = 10 mA.');
    const over = run('15', '30', '10', '200', '1000', '5', '0.5');
    expect(over.high.status).toBe('over');
    expect(over.answer).toBe('Overloads at 30 V: Pz = 0.9 W is above the 0.5 W rating.');
  });

  it('obeys KCL and the ideal-diode output rule on random circuits; the Rs limits are exact', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const vz = 3 + rnd() * 12;
      const vinMin = vz * (0.8 + rnd());
      const vinMax = vinMin * (1 + rnd());
      const input = { vinMin, vinMax: Math.max(vinMax, vz * 1.01), vz, rs: 20 + rnd() * 500, rl: 50 + rnd() * 3000, izMinMa: rnd() * 5, pzMax: 0.25 + rnd() };
      for (const vin of [input.vinMin, input.vinMax, (input.vinMin + input.vinMax) / 2]) {
        const p = zenerAt(input, vin);
        const open = (vin * input.rl) / (input.rs + input.rl);
        expect(p.vl).toBeCloseTo(Math.min(open, vz), 9);
        expect(p.is).toBeCloseTo(p.il + p.iz, 9);
        expect(p.is).toBeCloseTo(((vin - p.vl) / input.rs) * 1000, 9);
        expect(p.iz).toBeGreaterThanOrEqual(-1e-9);
      }
      const r = solveZener(input);
      if (r.rsRange) {
        expect(zenerAt({ ...input, rs: r.rsRange[1] }, input.vinMin).iz).toBeCloseTo(input.izMinMa, 6);
        expect(zenerAt({ ...input, rs: r.rsRange[0] }, input.vinMax).pz).toBeCloseTo(input.pzMax, 6);
      }
      if (r.rlMin !== null) expect(zenerAt({ ...input, rl: r.rlMin }, input.vinMin).iz).toBeCloseTo(input.izMinMa, 6);
    }
  });

  it('clear mistakes', () => {
    const e = (...a: Parameters<typeof parseZener>) => parseZener(...a).error;
    expect(e('0', '20', '10', '200', '1000', '5', '0.5')).toBe('Type the smallest input voltage (above 0, up to 1000 V).');
    expect(e('15', 'x', '10', '200', '1000', '5', '0.5')).toBe('Type the largest input voltage (above 0, up to 1000 V).');
    expect(e('25', '20', '10', '200', '1000', '5', '0.5')).toBe('The smallest input voltage cannot be more than the largest.');
    expect(e('15', '20', '', '200', '1000', '5', '0.5')).toBe('Type the Zener voltage in volts (above 0).');
    expect(e('15', '20', '20', '200', '1000', '5', '0.5')).toBe('The Zener voltage must be below the largest input voltage, or the diode never conducts.');
    expect(e('15', '20', '10', '0', '1000', '5', '0.5')).toBe('Type the series resistance Rs in ohms (above 0).');
    expect(e('15', '20', '10', '200', '−1', '5', '0.5')).toBe('Type the load resistance RL in ohms (above 0).');
    expect(e('15', '20', '10', '200', '1000', '-1', '0.5')).toBe('Type the least Zener current Iz(min) in mA (0 or more).');
    expect(e('15', '20', '10', '200', '1000', '5', '0')).toBe('Type the Zener power rating in watts (above 0).');
    expect(e('15', '20', '10', '200', '1000', '60', '0.5')).toBe('Iz(min) must be below the largest current the rating allows (Pz ÷ Vz = 50 mA).');
  });
});
