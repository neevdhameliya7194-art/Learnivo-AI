import { describe, expect, it } from 'vitest';
import { convPipeNu, parseConvPipe, solveConvPipe } from '../src/convpipe';

const run = (...a: Parameters<typeof parseConvPipe>) => {
  const p = parseConvPipe(...a);
  if (!p.values) throw new Error(p.error);
  return solveConvPipe(p.values);
};

describe('forced convection in a tube', () => {
  it('textbook: air at 2 atm and 200 °C, 2.54 cm tube, 10 m/s (Dittus–Boelter, heated)', () => {
    const r = run('1.493', '2.57e-5', '0.0386', '1025', '0.0254', '10', '3', '200', '220');
    expect(r.re).toBeCloseTo(14756, 0);
    expect(r.pr).toBeCloseTo(0.6824, 4);
    expect(r.regime).toBe('turbulent');
    expect(r.nu).toBeCloseTo(0.023 * r.re ** 0.8 * r.pr ** 0.4, 9);
    expect(r.nu).toBeCloseTo(42.7, 0);
    expect(r.h).toBeCloseTo((r.nu * 0.0386) / 0.0254, 9);
  });

  it('water cooled in a tube uses n = 0.3; laminar oil uses Nu = 3.66', () => {
    const w = run('997', '8.9e-4', '0.607', '4180', '0.02', '1', '5', '60', '20');
    expect(w.n).toBe(0.3);
    expect(w.to).toBeLessThan(60);
    expect(w.to).toBeGreaterThan(20);
    expect(w.q).toBeLessThan(0);
    expect(w.answer).toContain('losing');
    const oil = run('880', '0.2', '0.145', '1900', '0.01', '0.5', '20', '20', '100');
    expect(oil.re).toBeCloseTo(22, 9);
    expect(oil.regime).toBe('laminar');
    expect(oil.nu).toBe(3.66);
    expect(oil.n).toBeNull();
    expect(oil.warnings.some((x) => x.startsWith('The thermal entry length'))).toBe(true);
  });

  it('the energy balance agrees with h·A·LMTD, and the outlet approaches the wall for long tubes', () => {
    let seed = 3;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let j = 0; j < 200; j++) {
      const r = solveConvPipe({ rho: 1 + rnd() * 1000, mu: 1e-5 + rnd() * 1e-2, k: 0.02 + rnd() * 0.6, cp: 1000 + rnd() * 3500, d: 0.005 + rnd() * 0.1, v: 0.1 + rnd() * 20, len: 0.5 + rnd() * 50, ti: rnd() * 100, ts: rnd() * 200 + 0.5 });
      if (r.input.ts === r.input.ti) continue;
      expect(Math.abs(r.q - r.h * r.area * r.lmtd)).toBeLessThan(1e-7 * Math.abs(r.q) + 1e-9);
      const lo = Math.min(r.input.ti, r.input.ts);
      const hi = Math.max(r.input.ti, r.input.ts);
      expect(r.to).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(r.to).toBeLessThanOrEqual(hi + 1e-9);
      expect(r.profile[0]!.t).toBeCloseTo(r.input.ti, 9);
      expect(r.profile[20]!.t).toBeCloseTo(r.to, 9);
    }
    const long = run('997', '8.9e-4', '0.607', '4180', '0.02', '1', '500', '20', '80');
    expect(long.to).toBeCloseTo(80, 3);
  });

  it('Nu is continuous in form: laminar below 2300, Dittus–Boelter above, and warnings for the transition range and short tubes', () => {
    expect(convPipeNu(2299, 5, true)).toBe(3.66);
    expect(convPipeNu(2300, 5, true)).toBeCloseTo(0.023 * 2300 ** 0.8 * 5 ** 0.4, 9);
    const t = run('997', '8.9e-4', '0.607', '4180', '0.02', '0.2', '5', '20', '80');
    expect(t.regime).toBe('transition');
    expect(t.warnings[0]).toMatch(/^Re = 4481 is in the transition range/);
    const short = run('1.2', '1.8e-5', '0.026', '1005', '0.1', '10', '0.5', '20', '80');
    expect(short.warnings).toContain('L/D = 5 is under 10: entrance effects matter and the fully developed value underestimates h.');
  });

  it('clear mistakes', () => {
    const ok = ['997', '8.9e-4', '0.607', '4180', '0.02', '1', '5', '20', '80'] as const;
    const bad = (i: number, v: string) => {
      const a = [...ok] as string[];
      a[i] = v;
      return parseConvPipe(...(a as Parameters<typeof parseConvPipe>)).error;
    };
    expect(bad(0, '0')).toBe('The density must be above 0 and at most 25000 kg/m³.');
    expect(bad(1, '')).toBe('The viscosity must be above 0 and at most 100 Pa·s (water is about 0.001).');
    expect(bad(2, '−1')).toBe('The thermal conductivity must be above 0 and at most 500 W/m·K.');
    expect(bad(3, 'x')).toBe('The specific heat must be above 0 and at most 50000 J/kg·K.');
    expect(bad(4, '6')).toBe('The diameter must be above 0 and at most 5 m (2.5 cm is 0.025).');
    expect(bad(5, '0')).toBe('The velocity must be above 0 and at most 100 m/s.');
    expect(bad(6, '0')).toBe('The length must be above 0 and at most 10000 m.');
    expect(bad(7, '−300')).toBe('The inlet temperature must be a number from −273.15 to 3000 °C.');
    expect(bad(8, '')).toBe('The wall temperature must be a number from −273.15 to 3000 °C.');
    expect(bad(8, '20')).toBe('The wall and inlet temperatures are equal, so no heat flows. Make them differ.');
  });
});
