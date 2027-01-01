import { describe, expect, it } from 'vitest';
import { COOLTOWER_EXAMPLES, parseCooltower, solveCooltower, type CooltowerFields } from '../src/cooltower';

const base = COOLTOWER_EXAMPLES[0]!.fields;
const run = (t: Partial<CooltowerFields>) => {
  const p = parseCooltower({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveCooltower(p.values);
};

describe('cooling tower', () => {
  it('a 1000 m³/h tower', () => {
    const r = run({});
    expect([r.range, r.approach]).toEqual([10, 5]);
    expect(r.effectiveness).toBeCloseTo(66.667, 3);
    expect(r.heat).toBeCloseTo(11630.6, 1);
    expect(r.tons).toBeCloseTo(3306.9, 1);
    expect(r.evaporation).toBeCloseTo(15.3, 9);
    expect(r.driftLoss).toBeCloseTo(0.2, 12);
    expect(r.blowdown).toBeCloseTo(4.9, 9);
    expect(r.makeup).toBeCloseTo(20.4, 9);
    expect(r.answer).toBe('Range 10 °C, approach 5 °C, effectiveness 66.67%. The tower needs 20.4 m³ of new water an hour.');
  });

  it('salt followed hour by hour settles at the cycles worked out', () => {
    for (const e of COOLTOWER_EXAMPLES) {
      const r = run(e.fields);
      // A basin of 300 m³ filled with fresh water at 1 unit of salt for each m³.
      let salt = 300;
      for (let i = 0; i < 400000; i++) salt += 0.01 * (r.makeup - (salt / 300) * (r.blowdown + r.driftLoss));
      expect(salt / 300).toBeCloseTo(r.reached, 4);
      expect(r.makeup).toBeCloseTo(r.evaporation + r.blowdown + r.driftLoss, 9);
    }
  });

  it('drift alone can hold the cycles down', () => {
    const r = run(COOLTOWER_EXAMPLES[2]!.fields);
    expect(r.blowdown).toBe(0);
    expect(r.reached).toBeCloseTo(4.825, 6);
    expect(run({}).reached).toBeCloseTo(4, 9);
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<CooltowerFields>) => parseCooltower({ ...base, ...t }).error;
    expect(bad({ hot: '90' })).toBe('The hot water is above 0 and at most 80 °C.');
    expect(bad({ cold: '42' })).toBe('The cold water must be cooler than the hot water.');
    expect(bad({ wet: '' })).toBe('The wet-bulb temperature is 0 °C or more.');
    expect(bad({ wet: '32' })).toBe('The water cannot be cooled to the wet-bulb temperature or below it.');
    expect(bad({ flow: '0' })).toBe('The water flow is from 1 to 100000 m³/h.');
    expect(bad({ cycles: '1' })).toBe('The cycles of concentration are from 1.1 to 20.');
    expect(bad({ drift: '2' })).toBe('The drift is from 0 to 1% of the flow.');
  });
});
