import { describe, expect, it } from 'vitest';
import { hammerRise, parseWaterHammer, solveWaterHammer } from '../src/waterhammer';

const run = (...a: Parameters<typeof parseWaterHammer>) => {
  const p = parseWaterHammer(...a);
  if (!p.values) throw new Error(p.error);
  return solveWaterHammer(p.values);
};

describe('Water hammer', () => {
  it('textbook: 2000 m elastic pipe, 500 mm × 10 mm, K = 1.962 GPa, E = 196.2 GPa, 2 m/s, sudden closure', () => {
    const r = run('elastic', '2', '2000', '500', '10', '196.2', '1.962', '0');
    // KD/(Et) = 0.5, so c = √(1.962e6 / 1.5) ≈ 1143.7 m/s and Δp = ρcV ≈ 2.287 MPa.
    expect(r.c).toBeCloseTo(Math.sqrt(1.962e6 / 1.5), 9);
    expect(r.c).toBeCloseTo(1143.7, 1);
    expect(r.rapid).toBe(true);
    expect(r.dp).toBeCloseTo(2 * 1000 * r.c, 6);
    expect(r.stress).toBeCloseTo((r.dp * 0.5) / 0.02, 6);
    expect(r.answer).toBe('Shutting the valve instantly is rapid (2L/c = 3.497 s): the pressure jumps by ρcV = 2.287 MPa, a head of 233.2 m of water.');
  });

  it('textbook: 1000 m pipe at 1.4 m/s closed in 10 s is gradual, Δp = ρLV/t = 140 kPa', () => {
    const r = run('rigid', '1.4', '1000', '300', '10', '200', '2.2', '10');
    expect(r.c).toBeCloseTo(Math.sqrt(2.2e6), 9);
    expect(r.critical).toBeCloseTo(2000 / r.c, 12);
    expect(r.rapid).toBe(false);
    expect(r.dp).toBeCloseTo(140000, 6);
    expect(r.head).toBeCloseTo(140000 / 9810, 9);
    expect(r.answer).toBe('Closing in 10 s is gradual (2L/c = 1.348 s): the pressure rises by ρLV/t = 0.14 MPa, a head of 14.27 m of water.');
  });

  it('a rigid pipe ignores E, and the elastic wave speed is always slower, matching 1/c² = ρ(1/K + D/(Et))', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 60; i++) {
      const d = 50 + rnd() * 1500;
      const t = 1 + rnd() * (d / 10 - 1);
      const e = 1 + rnd() * 250;
      const k = 1.5 + rnd() * 1;
      const v = 0.2 + rnd() * 4;
      const l = 10 + rnd() * 5000;
      const tc = rnd() * 20;
      const el = run('elastic', String(v), String(l), String(d), String(t), String(e), String(k), String(tc));
      const rg = run('rigid', String(v), String(l), String(d), String(t), String(e), String(k), String(tc));
      const rg2 = run('rigid', String(v), String(l), String(d), String(t), '100', String(k), String(tc));
      expect(rg.c).toBe(rg2.c);
      expect(el.c).toBeLessThan(rg.c);
      // Independent form of the wave speed.
      const inv = 1000 * (1 / (k * 1e9) + d / 1000 / ((e * 1e9 * t) / 1000));
      expect(el.c).toBeCloseTo(1 / Math.sqrt(inv), 6);
      // The rise never exceeds the Joukowsky value and is it for rapid closure.
      expect(el.dp).toBeLessThanOrEqual(el.joukowsky * (1 + 1e-12));
      if (el.rapid) expect(el.dp).toBe(el.joukowsky);
      else expect(el.dp).toBeCloseTo((1000 * l * v) / tc, 6);
    }
  });

  it('the rise is ρcV up to the critical time and then falls as 1/t_c, halving there', () => {
    const r = run('rigid', '1', '1483.2397', '300', '10', '200', '2.2', '0');
    expect(r.critical).toBeCloseTo(2, 4);
    expect(hammerRise(r.input, r.c, 1)).toBe(r.joukowsky);
    expect(hammerRise(r.input, r.c, r.critical)).toBe(r.joukowsky);
    // Just after the round trip ρLV/t ≈ ρcV/2.
    expect(hammerRise(r.input, r.c, r.critical * 1.000001) / r.joukowsky).toBeCloseTo(0.5, 5);
    expect(hammerRise(r.input, r.c, 8) / hammerRise(r.input, r.c, 4)).toBeCloseTo(0.5, 12);
  });

  it('clear mistakes', () => {
    const ok = ['2', '2000', '500', '10', '200', '2.2', '0'] as const;
    const with_ = (i: number, s: string) => {
      const a = [...ok] as string[];
      a[i] = s;
      return parseWaterHammer('elastic', a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!, a[6]!).error;
    };
    expect(with_(0, '')).toBe('Enter the flow velocity V (m/s) as a number.');
    expect(with_(0, '30')).toBe('Keep the flow velocity V (m/s) between 0.01 and 20.');
    expect(with_(1, 'x')).toBe('Enter the pipe length L (m) as a number.');
    expect(with_(1, '0')).toBe('Keep the pipe length L (m) between 1 and 100000.');
    expect(with_(2, '5')).toBe('Keep the pipe diameter D (mm) between 10 and 5000.');
    expect(with_(3, '0.1')).toBe('Keep the wall thickness t (mm) between 0.5 and 200.');
    expect(with_(3, '60')).toBe('Keep the wall thin: t at most a tenth of D, so the hoop stress Δp D/(2t) holds.');
    expect(with_(4, '')).toBe("Enter the pipe's Young's modulus E (GPa) as a number.");
    expect(with_(4, '0')).toBe("Keep the pipe's Young's modulus E (GPa) between 0.5 and 400.");
    expect(with_(5, '9')).toBe('Keep the bulk modulus of water K (GPa) between 0.1 and 5.');
    expect(with_(6, '-1')).toBe('Keep the closing time t_c (s) between 0 and 1000.');
    expect(with_(6, 'soon')).toBe('Enter the closing time t_c (s) as a number.');
  });
});
