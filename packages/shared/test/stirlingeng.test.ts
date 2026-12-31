import { describe, expect, it } from 'vitest';
import { STIRLING_EXAMPLES, STIRLING_GASES, fmtStirling, parseStirlingEng, solveStirlingEng, type StirlingEngFields, type StirlingGas } from '../src/stirlingeng';

const base = STIRLING_EXAMPLES[0]!.fields;
const run = (f: Partial<StirlingEngFields>) => {
  const p = parseStirlingEng({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveStirlingEng(p.values);
};

describe('Stirling engine', () => {
  it('air between 300 K and 900 K, ratio 4', () => {
    const r = run({});
    expect(r.work).toBeCloseTo(0.287 * 600 * Math.log(4), 9);
    expect(r.burner).toBeCloseTo(0.287 * 900 * Math.log(4) + 0.2 * 0.718 * 600, 9);
    expect(r.states.map((s) => Math.round(s.p))).toEqual([100, 400, 1200, 300]);
    expect(fmtStirling(r.carnot)).toBe('66.67');
  });

  it('a perfect regenerator reaches Carnot for every gas and ratio', () => {
    for (const gas of Object.keys(STIRLING_GASES) as StirlingGas[]) for (const ratio of ['1.2', '4', '20']) expect(run({ gas, ratio, regen: '100' }).efficiency).toBeCloseTo(run({}).carnot, 9);
    const none = run({ regen: '0' });
    expect(none.efficiency).toBe(none.without);
  });

  it('random engines: the work is the area inside the loop, and the energy balance closes', () => {
    let seed = 13;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const cold = -50 + 200 * rnd();
      const r = solveStirlingEng({ gas: (['air', 'helium', 'hydrogen'] as const)[t % 3]!, cold, hot: cold + 50 + 800 * rnd(), ratio: 1.2 + 8 * rnd(), regen: 100 * rnd(), pressure: 50 + 5000 * rnd() });
      const { R } = STIRLING_GASES[r.input.gas];
      const [one, two, three] = r.states;
      const n = 2000;
      const h = (one.v - two.v) / n;
      let area = 0;
      for (let i = 0; i < n; i++) area += ((R * (three.T - one.T)) / (two.v + (i + 0.5) * h)) * h;
      expect(r.work / area).toBeCloseTo(1, 4);
      expect(r.mep).toBeCloseTo(r.work / (one.v - two.v), 9);
      // Heat out: the compression, and the part of the cooling that the regenerator did not keep.
      expect(r.burner - r.rejected - (r.warming - r.returned)).toBeCloseTo(r.work, 8);
      expect(r.efficiency).toBeLessThanOrEqual(r.carnot + 1e-9);
      expect(r.efficiency).toBeGreaterThanOrEqual(r.without - 1e-9);
    }
  });

  it('clear mistakes', () => {
    const err = (f: Partial<StirlingEngFields>) => parseStirlingEng({ ...base, ...f }).error;
    expect(err({ cold: '-300' })).toBe('The cold side is −200 to 1000 °C.');
    expect(err({ hot: '3000' })).toBe('The hot side is at most 2000 °C.');
    expect(err({ hot: '20' })).toBe('The hot side must be warmer than the cold side.');
    expect(err({ ratio: '1' })).toBe('The volume ratio is 1.05 to 30.');
    expect(err({ regen: '120' })).toBe('The regenerator gives back 0 to 100 %.');
    expect(err({ pressure: '' })).toBe('The pressure at the start is 1 to 50000 kPa.');
  });
});
