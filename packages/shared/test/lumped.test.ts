import { describe, expect, it } from 'vitest';
import { LUMPED_EXAMPLES, parseLumped, solveLumped, type LumpedShape } from '../src/lumped';

const run = (...a: Parameters<typeof parseLumped>) => {
  const p = parseLumped(...a);
  if (!p.values) throw new Error(p.error);
  return solveLumped(p.values);
};
const ex = (i: number) => {
  const e = LUMPED_EXAMPLES[i]!;
  return run(e.shape, e.size, e.rho, e.c, e.k, e.h, e.ti, e.tinf, e.t, e.target);
};

/** Independent check: integrate m·c·dT/dt = −h·A·(T − T∞) with RK4, using the real area and volume. */
function rk4(shape: LumpedShape, sizeMm: number, rho: number, c: number, h: number, ti: number, tinf: number, t: number) {
  const d = sizeMm / 1000;
  // Per unit length for a cylinder, per unit face area for a plate cooled on both faces.
  const [area, vol] = shape === 'sphere' ? [Math.PI * d * d, (Math.PI * d ** 3) / 6] : shape === 'cylinder' ? [Math.PI * d, (Math.PI * d * d) / 4] : [2, d];
  const f = (T: number) => (-h * area * (T - tinf)) / (rho * vol * c);
  const n = 4000;
  const dt = t / n;
  let T = ti;
  for (let i = 0; i < n; i++) {
    const k1 = f(T);
    const k2 = f(T + (dt / 2) * k1);
    const k3 = f(T + (dt / 2) * k2);
    const k4 = f(T + dt * k3);
    T += (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
  }
  return T;
}

describe('lumped heat capacity', () => {
  it('copper ball: Lc = D/6, tiny Biot number, τ and the temperature after 60 s', () => {
    const r = ex(0);
    expect(r.lc).toBeCloseTo(0.01 / 6, 12);
    expect(r.bi).toBeCloseTo((50 * 0.01) / 6 / 401, 12);
    expect(r.valid).toBe(true);
    expect(r.tau).toBeCloseTo((8933 * 385 * (0.01 / 6)) / 50, 9);
    expect(r.tau).toBeCloseTo(114.64, 1);
    expect(r.tempAt).toBeCloseTo(25 + 175 * Math.exp(-60 / r.tau), 9);
    expect(r.answer).toBe('The sphere is at 128.7 °C after 60 s and reaches 100 °C after 97.13 s (τ = 114.6 s, Bi = 0.0002078).');
  });

  it('after one time constant 63.2% of the difference is gone; the target time inverts T(t)', () => {
    const e = LUMPED_EXAMPLES[0]!;
    const tau = ex(0).tau;
    const r = run(e.shape, e.size, e.rho, e.c, e.k, e.h, e.ti, e.tinf, String(tau), e.target);
    expect(r.fraction).toBeCloseTo(1 - 1 / Math.E, 9);
    const back = run(e.shape, e.size, e.rho, e.c, e.k, e.h, e.ti, e.tinf, String(r.tTarget), e.target);
    expect(back.tempAt).toBeCloseTo(100, 9);
  });

  it('heating works the same way, and heat per kg is negative when the body takes heat in', () => {
    const r = ex(1);
    expect(r.lc).toBeCloseTo(0.005, 12);
    expect(r.tempAt).toBeGreaterThan(25);
    expect(r.tempAt).toBeLessThan(300);
    expect(r.qPerKg).toBeLessThan(0);
    expect(r.lines[5]).toContain('Heat taken in by 300 s');
  });

  it('a thick steel plate fails the Biot test and says so', () => {
    const r = ex(2);
    expect(r.lc).toBeCloseTo(0.025, 12);
    expect(r.bi).toBeCloseTo(0.8333, 4);
    expect(r.valid).toBe(false);
    expect(r.answer.startsWith('Bi = 0.8333 is not below 0.1, so the lumped model is unreliable here. Its rough estimate: the plate is at')).toBe(true);
  });

  it('agrees with an RK4 integration that uses the real area and volume for every shape', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 60; i++) {
      const shape = (['sphere', 'cylinder', 'plate'] as const)[i % 3]!;
      const size = 1 + rnd() * 40;
      const rho = 1000 + rnd() * 8000;
      const c = 300 + rnd() * 1500;
      const h = 5 + rnd() * 300;
      const ti = 20 + rnd() * 500;
      const tinf = rnd() * 600;
      if (Math.abs(ti - tinf) < 1) continue;
      const t = 10 + rnd() * 500;
      const target = (ti + tinf) / 2;
      const r = run(shape, String(size), String(rho), String(c), '200', String(h), String(ti), String(tinf), String(t), String(target));
      expect(r.tempAt).toBeCloseTo(rk4(shape, size, rho, c, h, ti, tinf, t), 6);
      // Halfway there takes τ·ln 2.
      expect(r.tTarget).toBeCloseTo(r.tau * Math.LN2, 9);
    }
  });

  it('the curve starts at Ti and moves monotonically toward T∞', () => {
    const r = ex(0);
    expect(r.curve[0]!.temp).toBe(200);
    for (let i = 1; i < r.curve.length; i++) expect(r.curve[i]!.temp).toBeLessThan(r.curve[i - 1]!.temp);
    expect(r.curve.at(-1)!.temp).toBeGreaterThan(25);
  });

  it('clear mistakes', () => {
    const ok = ['10', '8933', '385', '401', '50', '200', '25', '60', '100'] as const;
    const at = (i: number, v: string, shape: LumpedShape = 'sphere') => {
      const a = [...ok] as string[];
      a[i] = v;
      return parseLumped(shape, a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!, a[6]!, a[7]!, a[8]!).error;
    };
    expect(at(0, '')).toBe('Enter the diameter D (mm) as a number.');
    expect(at(0, '0', 'plate')).toBe('Keep the thickness L (mm) between 0.01 and 1000.');
    expect(at(1, 'x')).toBe('Enter the density (kg/m³) as a number.');
    expect(at(2, '50')).toBe('Keep the specific heat (J/(kg·K)) between 100 and 5000.');
    expect(at(3, '0')).toBe('Keep the conductivity (W/(m·K)) between 0.01 and 1000.');
    expect(at(4, '0.5')).toBe('Keep the heat transfer coefficient h (W/(m²·K)) between 1 and 100000.');
    expect(at(5, '3000')).toBe('Keep the initial temperature (°C) between −100 and 2000.');
    expect(at(6, '200')).toBe('The body already has the fluid temperature, so nothing changes. Make Ti and T∞ different.');
    expect(at(7, '-1')).toBe('Keep the time (s) between 0 and 1000000.');
    expect(at(8, '20')).toBe('The target must lie strictly between T∞ and Ti: the body only moves toward the fluid temperature and never quite reaches it.');
    expect(at(8, '25')).toBe('The target must lie strictly between T∞ and Ti: the body only moves toward the fluid temperature and never quite reaches it.');
    expect(at(6, '−20')).toBeUndefined();
  });
});
