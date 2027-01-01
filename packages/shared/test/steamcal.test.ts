import { describe, expect, it } from 'vitest';
import { parseSteamCal, solveSteamCal, STEAMCAL_EXAMPLES } from '../src/steamcal';

const base = STEAMCAL_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parseSteamCal({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveSteamCal(p.values);
};

describe('Throttling calorimeter', () => {
  it('10 bar steam throttled to about 1 bar', () => {
    const r = run({});
    expect(r.h2).toBeCloseTo(2675.4 + 2.1 * 15.4, 9);
    expect(r.x).toBeCloseTo((2707.74 - 762.6) / 2013.6, 9);
    expect(r.answer).toBe('The steam in the pipe is 96.6% dry. x = 0.966.');
  });

  it('the separator: dry steam found two ways', () => {
    const r = run(STEAMCAL_EXAMPLES[1]!);
    // Dry steam is xt of what passed the valve; the total is steam plus water.
    expect(r.x! * 2.2).toBeCloseTo(r.xt! * 2, 12);
    expect(r.x!).toBeLessThan(r.xt!);
  });

  it('going backwards: a chosen dryness is found again', () => {
    for (let i = 0; i <= 20; i++) {
      const x = 0.952 + i * 0.0023;
      const t2 = 99.6 + (762.6 + x * 2013.6 - 2675.4) / 2.1;
      expect(run({ t2: String(t2) }).x).toBeCloseTo(x, 9);
    }
  });

  it('no superheat gives no answer, only a limit', () => {
    const r = run(STEAMCAL_EXAMPLES[2]!);
    expect(r).toMatchObject({ h2: null, xt: null, x: null });
    expect(r.xMin).toBeCloseTo(1912.8 / 2013.6, 9);
    expect(r.answer).toContain('at most 0.9499');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<typeof base>) => parseSteamCal({ ...base, ...t }).error;
    expect(bad({ hf1: '' })).toBe('hf before the valve is a number from 100 to 2000 kJ/kg.');
    expect(bad({ hfg1: '9' })).toBe('hfg before the valve is a number from 100 to 2500 kJ/kg.');
    expect(bad({ hg2: '9' })).toBe('hg after the valve is a number from 2500 to 2805 kJ/kg.');
    expect(bad({ tsat2: '1' })).toBe('The boiling point after the valve is a number from 5 to 250 °C.');
    expect(bad({ t2: 'hot' })).toBe('The thermometer reading is a number from 5 to 400 °C.');
    expect(bad({ t2: '90' })).toBe('The thermometer cannot read less than the boiling point while there is steam.');
    expect(bad({ cp: '1' })).toBe('The specific heat of the steam is a number from 1.8 to 3 kJ/kg·K. Books often use 2.1.');
    expect(bad({ water: '-1' })).toBe('The water caught is a number from 0 to 100 kg.');
    expect(bad({ steam: '0' })).toBe('The steam that went on is a number from 0.1 to 100 kg.');
    expect(bad({ t2: '200' })).toBe('These values give a dryness above 1: the steam was not wet before the valve. Check the readings.');
  });
});
