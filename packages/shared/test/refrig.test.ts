import { describe, expect, it } from 'vitest';
import { parseRefrig, solveRefrig } from '../src/refrig';

const run = (...a: Parameters<typeof parseRefrig>) => {
  const p = parseRefrig(...a);
  if (!p.values) throw new Error(p.error);
  return solveRefrig(p.values);
};

describe('Refrigerators and heat pumps', () => {
  it('textbook: −5 °C cold space, 25 °C room, 5 kW load, COP 3', () => {
    const r = run('-5', '25', '5', '3');
    expect(r.copCarnot).toBeCloseTo(268.15 / 30, 10);
    expect(r.w).toBeCloseTo(5 / 3, 10);
    expect(r.qh).toBeCloseTo(20 / 3, 10);
    expect(r.copHp).toBeCloseTo(4, 10);
    expect(r.secondLaw).toBeCloseTo(3 / (268.15 / 30), 10);
    expect(r.tonnes).toBeCloseTo(5 / 3.517, 10);
    expect(r.answer).toBe('Needs 1.667 kW of power and rejects 6.667 kW; COP 3 is 33.56% of the Carnot limit 8.938.');
    expect(r.lines[1]).toBe('Carnot limit as a refrigerator: COP = T_L ÷ (T_H − T_L) = 268.15 ÷ 30 = 8.938');
  });

  it('a household freezer at −18 °C in a 30 °C kitchen', () => {
    const r = run('-18', '30', '0.3', '2');
    expect(r.copCarnot).toBeCloseTo(255.15 / 48, 10);
    expect(r.w).toBeCloseTo(0.15, 12);
    expect(r.lines[0]).toBe('Absolute temperatures: T_L = −18 + 273.15 = 255.15 K, T_H = 30 + 273.15 = 303.15 K');
  });

  it('energy balance, heat-pump COP and the Carnot limit hold on random machines', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const tl = -60 + rnd() * 80;
      const th = tl + 1 + rnd() * 60;
      const ql = 0.1 + rnd() * 100;
      const limit = (tl + 273.15) / (th - tl);
      const cop = 0.1 + rnd() * (limit - 0.1);
      const r = solveRefrig({ tl, th, ql, cop });
      expect(r.qh).toBeCloseTo(r.input.ql + r.w, 9);
      expect(r.copHp).toBeCloseTo(cop + 1, 9);
      expect(r.copHpCarnot - r.copCarnot).toBeCloseTo(1, 9);
      expect(r.secondLaw).toBeCloseTo(r.wMin / r.w, 9);
      expect(r.secondLaw).toBeLessThanOrEqual(1 + 1e-12);
      expect(r.w).toBeGreaterThanOrEqual(r.wMin - 1e-12);
    }
  });

  it('a Carnot machine has 100% second-law efficiency and the COP falls as the gap widens', () => {
    const limit = (5 + 273.15) / 30;
    expect(solveRefrig({ tl: 5, th: 35, ql: 10, cop: limit }).secondLaw).toBeCloseTo(1, 12);
    const cops = [30, 40, 50, 60].map((th) => solveRefrig({ tl: 0, th, ql: 1, cop: 1 }).copCarnot);
    for (let i = 1; i < cops.length; i++) expect(cops[i]!).toBeLessThan(cops[i - 1]!);
  });

  it('clear mistakes', () => {
    expect(parseRefrig('x', '25', '5', '3').error).toBe('Enter the cold space temperature (°C) as a number.');
    expect(parseRefrig('-100', '25', '5', '3').error).toBe('Keep the cold space temperature (°C) between −80 and 30.');
    expect(parseRefrig('-5', '90', '5', '3').error).toBe('Keep the surroundings temperature (°C) between −30 and 80.');
    expect(parseRefrig('-5', '25', '0', '3').error).toBe('Keep the cooling load (kW) between 0.01 and 10000.');
    expect(parseRefrig('-5', '25', '5', '').error).toBe('Enter the actual COP as a number.');
    expect(parseRefrig('-5', '25', '5', '0').error).toBe('Keep the actual COP between 0.1 and 50.');
    expect(parseRefrig('20', '10', '5', '3').error).toBe('The surroundings must be warmer than the cold space.');
    expect(parseRefrig('-5', '25', '5', '9').error).toBe('A COP of 9 beats the Carnot limit of 8.938 between these temperatures, which no machine can do.');
    expect(parseRefrig('−5', '25', '5', '3').values?.tl).toBe(-5);
  });
});
