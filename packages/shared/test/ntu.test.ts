import { describe, expect, it } from 'vitest';
import { NTU_EXAMPLES, fmtNtu, ntuEffectiveness, ntuLimit, parseNtu, solveNtu } from '../src/ntu';

const base = NTU_EXAMPLES[0];
type Text = Parameters<typeof parseNtu>[0];
const run = (o: Partial<Text> = {}) => {
  const p = parseNtu({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveNtu(p.values);
};

describe('Effectiveness–NTU method', () => {
  it('oil cooled by water: NTU 1.5, C 0.5', () => {
    const r = run();
    expect(r).toMatchObject({ cmin: 2000, cmax: 4000, ratio: 0.5, ntu: 1.5, minSide: 'hot', qmax: 200000 });
    // (1 − e^−0.75) / (1 − 0.5 e^−0.75) by hand.
    expect(r.eff).toBeCloseTo((1 - 0.4723665527) / (1 - 0.5 * 0.4723665527), 8);
    expect(r.q).toBeCloseTo(2000 * (120 - r.hotOut), 6);
    expect(r.q).toBeCloseTo(4000 * (r.coldOut - 20), 6);
  });

  it('agrees with Q = U·A·LMTD for counter and parallel flow', () => {
    for (const flow of ['counter', 'parallel'] as const)
      for (const ch of [500, 2000, 3900, 9000])
        for (const area of [1, 5, 20]) {
          const r = run({ flow, ch: String(ch), area: String(area) });
          const [d1, d2] = flow === 'counter' ? [120 - r.coldOut, r.hotOut - 20] : [100, r.hotOut - r.coldOut];
          const lmtd = (d1! - d2!) / Math.log(d1! / d2!);
          expect((300 * area * lmtd) / r.q).toBeCloseTo(1, 6);
        }
  });

  it('the shell-and-tube formula agrees with integrating both tube passes', () => {
    // Shell fluid flows from x = 0 to 1; the tube fluid goes along with it, then back.
    for (const c of [0.25, 0.5, 1])
      for (const ntu of [0.5, 1, 2]) {
        // Shell stream is Cmin here. Linear in the unknown tube exit temperature, so two shots give it.
        const shoot = (exit: number) => {
          const N = 4000;
          let [s, a, b] = [1, 0, exit];
          for (let i = 0; i < N; i++) {
            const step = ntu / 2 / N;
            const d = (S: number, A: number, B: number) => [-(S - A) - (S - B), c * (S - A), -c * (S - B)] as const;
            const k1 = d(s, a, b);
            const k2 = d(s + (k1[0] * step) / 2, a + (k1[1] * step) / 2, b + (k1[2] * step) / 2);
            s += k2[0] * step;
            a += k2[1] * step;
            b += k2[2] * step;
          }
          return { gap: a - b, s };
        };
        const [p, q] = [shoot(0), shoot(1)];
        const exit = -p.gap / (q.gap - p.gap);
        expect(ntuEffectiveness('shell', ntu, c)).toBeCloseTo(1 - shoot(exit).s, 5);
      }
  });

  it('counter-flow is best and parallel worst; each rises towards its limit', () => {
    for (const c of [0.1, 0.5, 0.9, 1])
      for (const n of [0.2, 1, 3, 8]) {
        const [cf, sh, pf] = [ntuEffectiveness('counter', n, c), ntuEffectiveness('shell', n, c), ntuEffectiveness('parallel', n, c)];
        expect(cf).toBeGreaterThan(sh);
        expect(sh).toBeGreaterThan(pf);
      }
    for (const f of ['counter', 'parallel', 'shell'] as const) expect(ntuEffectiveness(f, 60, 0.5)).toBeCloseTo(ntuLimit(f, 0.5), 9);
    expect(ntuEffectiveness('counter', 3, 1)).toBe(0.75);
    expect(ntuEffectiveness('counter', 3, 1 - 1e-7)).toBeCloseTo(0.75, 5);
  });

  it('equal streams, and a temperature cross only counter-flow can make', () => {
    const r = run(NTU_EXAMPLES[2]);
    expect(r).toMatchObject({ minSide: 'both', ntu: 3, eff: 0.75, crossed: true });
    expect(r.answer).toBe('The exchanger moves 135 kW, 75% of the 180 kW that is possible. The hot stream leaves at 45 °C and the cold stream at 75 °C.');
    expect(run({ ...NTU_EXAMPLES[2], flow: 'parallel', area: '1000' }).crossed).toBe(false);
  });

  it('examples parse, numbers read well and mistakes are clear', () => {
    for (const e of NTU_EXAMPLES) expect(parseNtu(e).error).toBeUndefined();
    expect(fmtNtu(-12.3456)).toBe('−12.35');
    const e = (o: Partial<Text>) => parseNtu({ ...base, ...o }).error;
    expect(e({ ch: '0' })).toBe('Each heat capacity rate (mass flow × specific heat) is a number of W/K above 0, such as 2000.');
    expect(e({ u: 'x' })).toBe('U is a number of W/m²K above 0, such as 300.');
    expect(e({ area: '' })).toBe('The area is a number of m² above 0, such as 10.');
    expect(e({ hotIn: '3000' })).toBe('Each temperature is a number of °C from −200 to 2000.');
    expect(e({ hotIn: '20' })).toBe('The hot stream must enter hotter than the cold one.');
    expect(parseNtu({ ...base, coldIn: '−40' }).values!.coldIn).toBe(-40);
  });
});
