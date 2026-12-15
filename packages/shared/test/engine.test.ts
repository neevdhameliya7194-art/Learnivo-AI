import { describe, expect, it } from 'vitest';
import { ENGINE_EXAMPLES, parseEngine, solveEngine } from '../src/engine';

type F = Parameters<typeof parseEngine>[0];
const base: F = { ...ENGINE_EXAMPLES[0] };
const run = (f: Partial<F> = {}) => {
  const p = parseEngine({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveEngine(p.values);
};

describe('IC engine performance', () => {
  it('textbook single cylinder four-stroke', () => {
    const r = run();
    expect(r.Vs).toBeCloseTo((Math.PI / 4) * 0.01 * 0.12, 12);
    expect(r.powerStrokes).toBe(12.5);
    expect(r.IP).toBeCloseTo(8.24668, 4);
    expect(r.BP).toBeCloseTo(6.28319, 4);
    expect(r.FP).toBeCloseTo(r.IP - r.BP, 12);
    expect(r.heat).toBeCloseTo(23.3333, 4);
    expect(r.bsfc).toBeCloseTo(0.318310, 5);
    expect(r.answer).toBe('IP = 8.247 kW and BP = 6.283 kW, so ηm = 76.19%, the brake thermal efficiency is 26.93% and the BSFC is 0.3183 kg/kWh.');
    expect(r.steps[6]).toBe('BSFC = ṁf/BP = 2/6.283 = 0.3183 kg/kWh, and BMEP = ηm × IMEP = 5.333 bar.');
  });

  it('two-stroke fires twice as often; more cylinders scale the power', () => {
    const four = run();
    const two = run({ strokes: '2' });
    expect(two.IP).toBeCloseTo(2 * four.IP, 10);
    expect(two.BP).toBeCloseTo(four.BP, 10);
    expect(run({ cylinders: '3', T: '100', fuel: '10' }).IP).toBeCloseTo(3 * four.IP, 10);
    const t = run(ENGINE_EXAMPLES[2]);
    expect(t.steps[1]).toBe('A two-stroke cylinder fires every revolution, so the power strokes per second are n N/(60 × 1) = 1 × 4000/60 = 66.67.');
  });

  it('on 300 random engines BMEP gives back BP, efficiencies agree and heat balances', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let tested = 0;
    for (let t = 0; t < 300; t++) {
      const f: F = {
        D: String(50 + Math.round(rnd() * 150)),
        L: String(50 + Math.round(rnd() * 150)),
        N: String(500 + Math.round(rnd() * 5000)),
        cylinders: String(1 + Math.floor(rnd() * 8)),
        strokes: rnd() < 0.5 ? '2' : '4',
        imep: String(3 + Math.round(rnd() * 120) / 10),
        T: String(5 + Math.round(rnd() * 500)),
        fuel: String(1 + Math.round(rnd() * 400) / 10),
        CV: '42000',
      };
      const p = parseEngine(f);
      if (!p.values) continue;
      tested++;
      const r = solveEngine(p.values);
      // Brake power from BMEP the same way as IP from IMEP.
      expect((r.bmep * 1e5 * r.Vs * r.powerStrokes) / 1000).toBeCloseTo(r.BP, 8);
      expect(r.etaBrake).toBeCloseTo(r.etaMech * r.etaInd, 12);
      expect(r.etaMech).toBeGreaterThan(0);
      expect(r.etaMech).toBeLessThanOrEqual(1 + 1e-12);
      expect(r.etaInd).toBeLessThanOrEqual(1);
      // 3600/(BSFC × CV) is the brake thermal efficiency.
      expect(3600 / (r.bsfc * r.input.CV)).toBeCloseTo(r.etaBrake, 10);
    }
    expect(tested).toBeGreaterThan(30);
  });

  it('clear mistakes', () => {
    expect(parseEngine({ ...base, D: 'x' }).error).toBe('The bore D must be a number.');
    expect(parseEngine({ ...base, D: '0' }).error).toBe('The bore D is a positive number of mm, up to 2,000.');
    expect(parseEngine({ ...base, L: '-1' }).error).toBe('The stroke L is a positive number of mm, up to 3,000.');
    expect(parseEngine({ ...base, N: '50000' }).error).toBe('The speed N is a positive number of rpm, up to 20,000.');
    expect(parseEngine({ ...base, cylinders: '1.5' }).error).toBe('The number of cylinders is a whole number from 1 to 24.');
    expect(parseEngine({ ...base, cylinders: 'a' }).error).toBe('The number of cylinders must be a number.');
    expect(parseEngine({ ...base, strokes: '3' }).error).toBe('Choose a four-stroke or a two-stroke engine.');
    expect(parseEngine({ ...base, imep: '0' }).error).toBe('The indicated mean effective pressure is a positive number of bar, up to 100.');
    expect(parseEngine({ ...base, T: '' }).error).toBe('The brake torque T must be a number.');
    expect(parseEngine({ ...base, T: '0' }).error).toBe('The brake torque T is a positive number of N·m.');
    expect(parseEngine({ ...base, fuel: '0' }).error).toBe('The fuel used is a positive number of kg/h.');
    expect(parseEngine({ ...base, CV: '0' }).error).toBe('The calorific value is a positive number of kJ/kg, such as 42000 for diesel.');
    expect(parseEngine({ ...base, T: '60' }).error).toBe('The brake power (9.425 kW) is more than the indicated power (8.247 kW), which would make friction power negative. Lower the torque or raise the mean effective pressure.');
    expect(parseEngine({ ...base, fuel: '0.5' }).error).toBe('The indicated power (8.247 kW) is more than the heat the fuel gives (5.833 kW). Raise the fuel used or the calorific value.');
  });
});
