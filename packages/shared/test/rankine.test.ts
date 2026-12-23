import { describe, expect, it } from 'vitest';
import { boilingTemp, parseRankine, solveRankine, STEAM_DOME, type RankineFields } from '../src/rankine';

const C75 = { p2: '75', hf: '384.44', hfg: '2278.0', sf: '1.2132', sfg: '6.2426', vf: '0.001037' };
const C10 = { p2: '10', hf: '191.81', hfg: '2392.1', sf: '0.6492', sfg: '7.4996', vf: '0.00101' };
const base: RankineFields = { p1: '3', h1: '3116.1', s1: '6.7450', turbine: '100', pump: '100', ...C75 };
const run = (f: Partial<RankineFields>) => {
  const p = parseRankine({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveRankine(p.values);
};
const error = (f: Partial<RankineFields>) => parseRankine({ ...base, ...f }).error;

describe('Rankine cycle', () => {
  it('textbook plants: 3 MPa and 350 °C, colder condenser, hotter steam, higher pressure', () => {
    const a = run({});
    expect(a.x2!).toBeCloseTo(0.8861, 4);
    expect(a.h2).toBeCloseTo(2403, 0);
    expect(a.pumpWork).toBeCloseTo(3.03, 2);
    expect(a.efficiency).toBeCloseTo(0.26, 3);
    const b = run(C10);
    expect(b.x2!).toBeCloseTo(0.8128, 4);
    expect(b.efficiency).toBeCloseTo(0.334, 3);
    const c = run({ ...C10, h1: '3682.8', s1: '7.5103' });
    expect(c.x2!).toBeCloseTo(0.915, 3);
    expect(c.efficiency).toBeCloseTo(0.373, 3);
    const d = run({ ...C10, p1: '15', h1: '3583.1', s1: '6.6796' });
    expect(d.x2!).toBeCloseTo(0.804, 3);
    expect(d.efficiency).toBeCloseTo(0.43, 3);
    expect(d.notes[0]).toContain('19.6% water');
  });

  it('without losses the efficiency is 1 − Tcold ÷ (mean temperature of the heating)', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let done = 0;
    for (let t = 0; t < 400; t++) {
      const p = parseRankine({ ...base, ...(t % 2 ? C10 : C75), p1: (1 + rnd() * 20).toFixed(2), h1: (2700 + rnd() * 1000).toFixed(1), s1: (5.5 + rnd() * 2).toFixed(4) });
      if (!p.values) continue;
      done++;
      const v = p.values;
      const r = solveRankine(v);
      // An ideal pump keeps s = sf, so the heat enters at the mean temperature q ÷ (s1 − sf).
      const mean = r.heatIn / (v.s1 - v.sf);
      expect(r.efficiency).toBeCloseTo(1 - r.cold / mean, 9);
      expect(r.heatIn - r.heatOut).toBeCloseTo(r.net, 9);
      const worse = solveRankine({ ...v, turbine: 80, pump: 70 });
      expect(worse.efficiency).toBeLessThan(r.efficiency);
      expect(worse.ideal).toBeCloseTo(r.efficiency, 12);
      expect(worse.heatIn - worse.heatOut).toBeCloseTo(worse.net, 9);
    }
    expect(done).toBeGreaterThan(200);
  });

  it('real machines; steam can leave dry', () => {
    const r = run({ ...C10, p1: '15', h1: '3583.1', s1: '6.6796', turbine: '87', pump: '85' });
    expect(r.turbineWork).toBeCloseTo(0.87 * (3583.1 - r.h2s), 9);
    expect(r.efficiency).toBeLessThan(0.376);
    expect(r.notes[2]).toContain('43.0'.replace('.0', ''));
    const dry = run({ ...C10, h1: '3682.8', s1: '7.5103', turbine: '70' });
    expect(dry.x2).toBeNull();
    expect(dry.answer).toContain('leaves the turbine dry.');
  });

  it('boiling temperatures against the steam table', () => {
    for (const [p, t] of [[0.005, 32.87], [0.01, 45.81], [0.1, 99.61], [1, 179.88], [3, 233.85], [10, 311], [15, 342.16], [20, 365.75]] as const) expect(Math.abs(boilingTemp(p) - 273.15 - t)).toBeLessThan(1);
    for (let i = 1; i < STEAM_DOME.length; i++) {
      expect(STEAM_DOME[i]![1]).toBeGreaterThan(STEAM_DOME[i - 1]![1]);
      expect(STEAM_DOME[i]![2]).toBeLessThan(STEAM_DOME[i - 1]![2]);
    }
  });

  it('explains every mistake', () => {
    expect(error({ p1: '30' })).toBe('The boiler pressure must be 0.2 to 22 MPa.');
    expect(error({ p2: '1' })).toBe('The condenser pressure must be 2 to 150 kPa.');
    expect(error({ p1: '0.2', p2: '120' })).toBe('The boiler pressure must be more than twice the condenser pressure.');
    expect(error({ h1: 'x' })).toContain('h1, the enthalpy');
    expect(error({ s1: '67' })).toContain('s1, the entropy');
    expect(error({ hf: '5' })).toBe('hf must be 50 to 500 kJ/kg.');
    expect(error({ hfg: '2662.4' })).toBe('hfg must be 2000 to 2500 kJ/kg. It is hg − hf.');
    expect(error({ sf: '7' })).toBe('sf must be 0.1 to 1.6 kJ/kg·K.');
    expect(error({ sfg: '1' })).toBe('sfg must be 5 to 9 kJ/kg·K. It is sg − sf.');
    expect(error({ vf: '1.037' })).toBe('vf must be 0.001 to 0.0011 m³/kg.');
    expect(error({ turbine: '40' })).toBe('The turbine efficiency must be 50 to 100%.');
    expect(error({ pump: '101' })).toBe('The pump efficiency must be 40 to 100%.');
    expect(error({ p2: '10' })).toBe('hfg ÷ sfg must be the boiling temperature at 10 kPa, about 319 K, but it is 365 K. Check the condenser row of the table.');
    expect(error({ s1: '7.9' })).toContain('The steam would still be dry after the turbine');
    expect(error({ h1: '2405' })).toBe('With these values the turbine gives almost no work. Check h1 and s1.');
  });
});
