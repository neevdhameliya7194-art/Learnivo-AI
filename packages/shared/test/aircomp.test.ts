import { describe, expect, it } from 'vitest';
import { aircompWork, parseAircomp, solveAircomp } from '../src/aircomp';

const run = (...a: Parameters<typeof parseAircomp>) => {
  const p = parseAircomp(...a);
  if (!p.values) throw new Error(p.error);
  return solveAircomp(p.values);
};

/** Technical work ∫V dp along pV^n = const from p1 to p2 for one stage, by the midpoint rule. */
function integrate(p1: number, p2: number, n: number, v1: number): number {
  const steps = 20000;
  const dp = (p2 - p1) / steps;
  let w = 0;
  for (let i = 0; i < steps; i++) {
    const p = p1 + (i + 0.5) * dp;
    w += v1 * Math.pow(p1 / p, 1 / n) * dp;
  }
  return w;
}

describe('Reciprocating air compressor', () => {
  it('textbook: two stages, 1 bar to 9 bar, 27 °C, n = 1.3, 5 m³/min, 5% clearance', () => {
    const r = run('100', '900', '27', '1.3', '5', '2', '5');
    expect(r.stageRatio).toBeCloseTo(3, 12);
    expect(r.pressures).toEqual([100, 300, 900]);
    expect(r.mass).toBeCloseTo(500 / (0.287 * 300.15), 10);
    expect(r.work).toBeCloseTo(2 * (1.3 / 0.3) * 500 * (Math.pow(3, 0.3 / 1.3) - 1), 9);
    expect(r.t2K).toBeCloseTo(300.15 * Math.pow(3, 0.3 / 1.3), 9);
    expect(r.answer).toBe('Needs 20.84 kW in 2 stages; air leaves each stage at 113.6 °C and the isothermal efficiency is 87.86%.');
    expect(r.lines[6]).toBe('In one stage it would need 1431 kJ/min and deliver at 225.2 °C; staging saves 12.61%');
    expect(r.lines[7]).toBe('Heat removed in the intercooler: m cp (T2 − T1) = 5.804 × 1.005 × 86.61 = 505.2 kJ/min (8.421 kW)');
    expect(r.lines[8]).toBe('Volumetric efficiency of the first stage: ηv = 1 + c − c × 3^(1/n) = 1 + 0.05 − 0.05 × 2.328 = 93.36%, so it must sweep 5 ÷ 0.9336 = 5.356 m³/min');
  });

  it('single stage: 1 bar to 7 bar, n = 1.25, compared with two stages', () => {
    const r = run('100', '700', '20', '1.25', '2', '1', '4');
    expect(r.answer).toBe('Needs 7.93 kW in 1 stage; air leaves at 159.5 °C and the isothermal efficiency is 81.8%.');
    expect(r.intercooler).toBe(0);
    expect(r.otherStages).toBe(2);
    expect(r.lines[6]).toBe('With 2 stages and perfect intercooling it would need 429.6 kJ/min, 9.699% less');
    expect(r.lines[7]).toBe('One stage has no intercooler: the heat of compression leaves with the hot air or through the cylinder walls');
  });

  it('three stages: pressures in geometric progression and two intercoolers', () => {
    const r = run('100', '6400', '25', '1.35', '1', '3', '3');
    expect(r.pressures.map((p) => Number(p.toFixed(9)))).toEqual([100, 400, 1600, 6400]);
    expect(r.lines[1]).toBe('Stage pressures: 100 → 400 → 1600 → 6400 kPa');
    expect(r.lines[7]).toContain('Heat removed in each of the 2 intercoolers');
    expect(r.answer).toBe('Needs 8.341 kW in 3 stages; air leaves each stage at 153.9 °C and the isothermal efficiency is 83.1%.');
  });

  it('the closed-form work matches numerical integration of ∫V dp', () => {
    for (const [p1, p2, n] of [[100, 700, 1.3], [101.325, 1500, 1.4], [90, 250, 1.2]] as const) {
      expect(aircompWork(p1, p2, n, 1, 1)).toBeCloseTo(integrate(p1, p2, n, 1), 4);
    }
    // Two stages: the second stage draws in cooled air, so its volume is V1·p1/p_mid.
    const pm = Math.sqrt(100 * 900);
    expect(aircompWork(100, 900, 1.3, 1, 2)).toBeCloseTo(integrate(100, pm, 1.3, 1) + integrate(pm, 900, 1.3, 100 / pm), 4);
  });

  it('equal stage ratios minimise the two-stage work (brute force over the intermediate pressure)', () => {
    const p1 = 100;
    const p2 = 1600;
    const n = 1.3;
    const two = (pm: number) => aircompWork(p1, pm, n, 1, 1) + aircompWork(pm, p2, n, (1 * p1) / pm, 1);
    let best = p1;
    let bestW = Infinity;
    for (let pm = p1 + 1; pm < p2; pm += 0.5) {
      const w = two(pm);
      if (w < bestW) [best, bestW] = [pm, w];
    }
    expect(Math.abs(best - 400)).toBeLessThanOrEqual(0.5);
    expect(aircompWork(p1, p2, n, 1, 2)).toBeCloseTo(two(400), 9);
  });

  it('more stages need less work, but never less than isothermal; efficiencies stay in range', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const p1 = 50 + rnd() * 200;
      const p2 = p1 * (1.5 + rnd() * 60);
      const n = 1.05 + rnd() * 0.6;
      const works = [1, 2, 3, 4].map((s) => solveAircomp({ p1, p2, t1: 20, n, v: 1, stages: s, clearance: 0 }));
      for (let i = 1; i < 4; i++) expect(works[i]!.work).toBeLessThan(works[i - 1]!.work);
      for (const r of works) {
        expect(r.work).toBeGreaterThan(r.isoWork);
        expect(r.isoEff).toBeGreaterThan(0);
        expect(r.isoEff).toBeLessThan(1);
        expect(r.volEff).toBe(1);
        expect(r.t2K).toBeGreaterThan(r.t1K);
        expect(r.pressures[r.pressures.length - 1]).toBe(p2);
      }
    }
  });

  it('more clearance lowers the volumetric efficiency', () => {
    const v = [0, 2, 5, 10].map((c) => run('100', '600', '20', '1.3', '1', '1', String(c)).volEff);
    for (let i = 1; i < v.length; i++) expect(v[i]!).toBeLessThan(v[i - 1]!);
    expect(run('100', '600', '20', '1.3', '1', '1', '0').lines[8]).toBe('No clearance: the volumetric efficiency is 100% and the swept volume equals the air drawn in');
  });

  it('clear mistakes', () => {
    const ok = ['100', '900', '27', '1.3', '5', '2', '5'] as const;
    const at = (i: number, v: string) => parseAircomp(...(ok.map((x, j) => (j === i ? v : x)) as unknown as Parameters<typeof parseAircomp>)).error;
    expect(at(0, 'x')).toBe('Enter the suction pressure (kPa) as a number.');
    expect(at(0, '5')).toBe('Keep the suction pressure (kPa) between 10 and 5000.');
    expect(at(1, '')).toBe('Enter the delivery pressure (kPa) as a number.');
    expect(at(1, '60000')).toBe('Keep the delivery pressure (kPa) between 10 and 50000.');
    expect(at(2, '200')).toBe('Keep the suction temperature (°C) between −50 and 100.');
    expect(at(3, '1')).toBe('Keep the index n between 1.05 and 1.67.');
    expect(at(4, '0')).toBe('Keep the air drawn in (m³/min) between 0.001 and 10000.');
    expect(at(5, '5')).toBe('Keep the number of stages between 1 and 4.');
    expect(at(5, '1.5')).toBe('The number of stages must be a whole number from 1 to 4.');
    expect(at(6, '25')).toBe('Keep the clearance (%) between 0 and 20.');
    expect(at(1, '80')).toBe('The delivery pressure must be higher than the suction pressure.');
    expect(at(1, '40000')).toBe('Keep the overall pressure ratio at 300 or less.');
    expect(parseAircomp('100', '3000', '27', '1.3', '5', '1', '20').error).toBe(
      'With 20% clearance the first stage would re-expand almost all its air and deliver next to nothing; use less clearance or more stages.',
    );
    expect(parseAircomp('100', '3000', '27', '1.3', '5', '3', '20').error).toBeUndefined();
    expect(parseAircomp('100', '900', '−10', '1.3', '5', '2', '5').values?.t1).toBe(-10);
  });
});
