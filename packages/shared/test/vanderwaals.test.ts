import { describe, expect, it } from 'vitest';
import { VDW_GASES, VDW_R, parseVdw, solveVdw, vdwCritical, vdwPressure, vdwSaturation, type VdwGas } from '../src/vanderwaals';

const base = { gas: 'co2' as VdwGas, t: '300', volume: '1', n: '1' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseVdw({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveVdw(p.values);
};

describe('Van der Waals gas', () => {
  it('1 mol of CO₂ in 1 L at 300 K: 22.4 bar against 24.9 bar', () => {
    const r = run();
    expect(r.ideal).toBeCloseTo(24.943, 3);
    expect(r.p).toBeCloseTo(24.9434 / (1 - 0.04267) - 3.64, 3);
    expect(r.phase).toBe('gas');
    expect(r.critical.t).toBeCloseTo(304, 0);
    expect(r.critical.p).toBeCloseTo(74, 0);
  });

  it('the critical point is a flat inflection with Z = 3/8, for every gas', () => {
    for (const g of Object.keys(VDW_GASES) as VdwGas[]) {
      const c = vdwCritical(g);
      expect((c.p * c.v) / (VDW_R * c.t)).toBeCloseTo(0.375, 9);
      expect(vdwPressure(g, c.t, c.v)).toBeCloseTo(c.p, 8);
      const h = c.v * 1e-3;
      const [lo, mid, hi] = [-h, 0, h].map((d) => vdwPressure(g, c.t, c.v + d)) as [number, number, number];
      expect(Math.abs(hi - lo) / c.p).toBeLessThan(1e-7);
      expect(Math.abs(hi - 2 * mid + lo) / c.p).toBeLessThan(1e-7);
    }
  });

  it('saturation matches published reduced values and the equal-area rule', () => {
    const x = vdwSaturation(0.9);
    expect(x.p).toBeCloseTo(0.647, 3);
    expect(x.liquid).toBeCloseTo(0.6034, 4);
    expect(x.vapour).toBeCloseTo(2.3488, 3);
    for (const tr of [0.5, 0.6, 0.7, 0.8, 0.95, 0.99]) {
      const { p, liquid, vapour } = vdwSaturation(tr);
      const f = (v: number) => (8 * tr) / (3 * v - 1) - 3 / (v * v);
      expect(f(liquid)).toBeCloseTo(p, 6);
      expect(f(vapour)).toBeCloseTo(p, 6);
      // Simpson's rule in ln v, independent of the closed form in the solver.
      const [a, b, N] = [Math.log(liquid), Math.log(vapour), 20000];
      let sum = 0;
      for (let i = 0; i <= N; i++) {
        const v = Math.exp(a + ((b - a) * i) / N);
        sum += (i === 0 || i === N ? 1 : i % 2 ? 4 : 2) * (f(v) - p) * v;
      }
      expect((sum * (b - a)) / N / 3).toBeCloseTo(0, 5);
    }
  });

  it('knows liquid, vapour and both; a thin gas is nearly ideal; at the Boyle temperature Z is 1 at low pressure', () => {
    const mix = run({ t: '273', volume: '0.2' });
    expect(mix.phase).toBe('both');
    expect(mix.p).toBe(mix.saturation!.p);
    expect(mix.dryness!).toBeGreaterThan(0);
    expect(mix.dryness!).toBeLessThan(1);
    expect(run({ t: '273', volume: '0.06' }).phase).toBe('liquid');
    expect(run({ t: '273', volume: '5' }).phase).toBe('gas');
    expect(run({ volume: '10000' }).answer).toContain('almost ideal');
    const b = run().boyle;
    expect(run({ t: String(b), volume: '20' }).z).toBeCloseTo(1, 4);
    // Hydrogen at room temperature is above its Boyle temperature, so it presses harder than ideal.
    expect(run({ gas: 'h2', volume: '0.5' }).z).toBeGreaterThan(1);
  });

  it('explains mistakes', () => {
    const e = (f: Partial<typeof base>) => parseVdw({ ...base, ...f }).error;
    expect(e({ t: '100' })).toBe('The temperature must be from 152 to 5000 K for CO₂. Colder than that, the equation is a poor guide.');
    expect(e({ n: '0' })).toBe('The amount must be above 0 and at most 10000 mol.');
    expect(e({ volume: 'x' })).toBe('The volume must be above 0 and at most 1000000 L.');
    expect(e({ volume: '0.04' })).toBe('The molecules alone fill nb = 0.04267 L, so the volume must be more than 0.0448 L.');
  });
});
