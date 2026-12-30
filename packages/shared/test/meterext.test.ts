import { describe, expect, it } from 'vitest';
import { parseMeter, solveMeter } from '../src/meterext';

const run = (...a: Parameters<typeof parseMeter>) => {
  const p = parseMeter(...a);
  if (!p.values) throw new Error(p.error);
  return solveMeter(p.values);
};

describe('Shunts and multipliers', () => {
  it('textbook ammeter: 1 mA, 100 Ω movement to 1 A', () => {
    const r = run('ammeter', '1', '100', '1', '12', '10', '10');
    expect(r.added).toBeCloseTo(100 / 999, 12);
    expect(r.answer).toBe('Put a shunt of 0.1001 Ω across the coil to read up to 1 A. The finished ammeter has 0.1 Ω.');
    expect(r.truth).toBeCloseTo(0.6, 12);
    expect(r.reading).toBeCloseTo(12 / 20.1, 12);
  });

  it('textbook voltmeter: 1 mA, 100 Ω movement to 10 V', () => {
    const r = run('voltmeter', '1', '100', '10', '12', '10000', '10000');
    expect(r.added).toBeCloseTo(9900, 9);
    expect(r.reading).toBeCloseTo(4, 9);
    expect(r.error).toBeCloseTo(-1 / 3, 9);
  });

  it('at full scale exactly the full-scale current passes through the coil', () => {
    for (const [ig, rg, k] of [[1, 100, 50], [0.05, 2000, 400], [10, 5, 3]] as const) {
      const amp = run('ammeter', String(ig), String(rg), String((ig / 1000) * k), '1', '1', '1');
      expect(((amp.input.range * amp.added) / (amp.added + rg)) * 1000).toBeCloseTo(ig, 9);
      expect(amp.factor).toBeCloseTo(k, 9);
      const volt = run('voltmeter', String(ig), String(rg), String((ig / 1000) * rg * k), '1', '1', '1');
      expect((volt.input.range / (volt.added + rg)) * 1000).toBeCloseTo(ig, 9);
      expect(volt.added).toBeCloseTo((k - 1) * rg, 6);
    }
  });

  it('both meters always read low, and the voltmeter agrees with node analysis', () => {
    for (const [r1, r2] of [[10, 1000], [5000, 20000], [1e5, 1e5]] as const) {
      const v = run('voltmeter', '0.1', '1000', '50', '20', String(r1), String(r2));
      // (E − V)/R1 = V/R2 + V/Rm
      expect((20 - v.reading) / r1).toBeCloseTo(v.reading / r2 + v.reading / v.meterR, 10);
      expect(v.error).toBeLessThan(0);
      expect(run('ammeter', '0.1', '1000', '5', '20', String(r1), String(r2)).error).toBeLessThan(0);
    }
  });

  it('says when the reading passes the end of the scale, and names mistakes', () => {
    expect(run('ammeter', '1', '100', '0.1', '12', '10', '10').over).toBe(true);
    expect(parseMeter('ammeter', '0', '100', '1', '12', '1', '1').error).toBe('The full-scale current is a number from 0.01 to 100 mA.');
    expect(parseMeter('ammeter', '1', '0', '1', '12', '1', '1').error).toBe('The coil resistance is a number from 1 to 10000 Ω.');
    expect(parseMeter('voltmeter', '1', '100', '0', '12', '1', '1').error).toBe('The new range is a number up to 1000 V.');
    expect(parseMeter('ammeter', '1', '100', '0.001', '12', '1', '1').error).toBe('The movement alone already reads up to 0.001 A. Choose a larger range.');
    expect(parseMeter('voltmeter', '1', '100', '0.05', '12', '1', '1').error).toBe('The movement alone already reads up to 0.1 V. Choose a larger range.');
    expect(parseMeter('ammeter', '1', '100', '1', 'x', '1', '1').error).toBe('The source is a number up to 1000 V.');
    expect(parseMeter('ammeter', '1', '100', '1', '12', '0', '1').error).toBe('R1 and R2 are numbers from 0.1 to 10000000 Ω.');
  });
});
