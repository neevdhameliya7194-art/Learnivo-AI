import { describe, expect, it } from 'vitest';
import { parseFin, solveFin, type FinInput, type FinShape, type FinTip } from '../src/fin';

const run = (...a: Parameters<typeof parseFin>) => {
  const p = parseFin(...a);
  if (!p.values) throw new Error(p.error);
  return solveFin(p.values);
};

/** Independent check: solve θ'' = m²θ by finite differences (Thomas algorithm), then q = −kAc θ'(0). */
function finiteDifference(f: FinInput): number {
  const P = f.shape === 'pin' ? Math.PI * f.d : 2 * (f.w + f.d);
  const Ac = f.shape === 'pin' ? (Math.PI * f.d * f.d) / 4 : f.w * f.d;
  const len = f.tip === 'corrected' ? f.L + Ac / P : f.L;
  const m2 = (f.h * P) / (f.k * Ac);
  const n = 4000;
  const dx = len / n;
  const tb = f.tb - f.tinf;
  // Unknowns θ1..θn; θ0 = tb.
  const a = new Array<number>(n + 1).fill(1);
  const b = new Array<number>(n + 1).fill(-(2 + m2 * dx * dx));
  const c = new Array<number>(n + 1).fill(1);
  const d = new Array<number>(n + 1).fill(0);
  d[1] = -tb;
  // Tip node n, with a ghost node from the boundary condition: θ(n+1) = θ(n−1) − 2dx·(h/k)θn (convective), θ(n+1) = θ(n−1) (insulated).
  a[n] = 2;
  b[n] = -(2 + m2 * dx * dx) - (f.tip === 'convective' ? (2 * dx * f.h) / f.k : 0);
  for (let i = 2; i <= n; i++) {
    const w = a[i]! / b[i - 1]!;
    b[i] = b[i]! - w * c[i - 1]!;
    d[i] = d[i]! - w * d[i - 1]!;
  }
  const th = new Array<number>(n + 1).fill(0);
  th[n] = d[n]! / b[n]!;
  for (let i = n - 1; i >= 1; i--) th[i] = (d[i]! - c[i]! * th[i + 1]!) / b[i]!;
  th[0] = tb;
  // Second-order one-sided slope at the base.
  const slope = (-3 * th[0]! + 4 * th[1]! - th[2]!) / (2 * dx);
  return -f.k * Ac * slope;
}

describe('Fins', () => {
  it('textbook: a long 5 mm copper rod (k = 398, h = 100, 100 °C into 25 °C air) loses about 8.3 W', () => {
    const r = run('pin', 'infinite', '5', '', '300', '398', '100', '100', '25');
    expect(r.q).toBeCloseTo(8.31, 2);
    expect(r.eta).toBeNull();
    expect(r.tTip).toBeNull();
    expect(r.answer).toBe('The fin gives off 8.31 W as an infinitely long fin, effectiveness 56.43.');
    expect(r.lines[3]).toBe('A real fin this thick acts as infinitely long when mL ≥ 2.65 (within 1%), that is L ≥ 186.9 mm');
  });

  it('insulated tip: q = M tanh(mL), efficiency tanh(mL)/mL, rising with length towards the long-fin value', () => {
    const r = run('pin', 'adiabatic', '5', '', '80', '200', '15', '100', '25');
    expect(r.answer).toBe('The fin gives off 1.257 W, fin efficiency 88.9%, effectiveness 56.9, tip at 87.59 °C.');
    expect(r.eta).toBeCloseTo(Math.tanh(r.mL) / r.mL, 12);
    let prev = 0;
    for (const L of ['10', '50', '100', '200', '400', '800']) {
      const q = run('pin', 'adiabatic', '5', '', L, '200', '15', '100', '25').q;
      expect(q).toBeGreaterThan(prev);
      expect(q).toBeLessThan(r.M);
      prev = q;
    }
    // Past mL = 2.65 the insulated fin is within 1% of the infinite one.
    const long = run('pin', 'adiabatic', '5', '', String((2.7 / r.m) * 1000), '200', '15', '100', '25');
    expect(long.q / long.M).toBeGreaterThan(0.99);
  });

  it('the corrected length is close to the exact convective tip; the profile starts at Tb and falls monotonically', () => {
    const conv = run('plate', 'convective', '2', '100', '40', '180', '50', '150', '30');
    const corr = run('plate', 'corrected', '2', '100', '40', '180', '50', '150', '30');
    expect(conv.answer).toBe('The fin gives off 43.47 W, fin efficiency 86.67%, effectiveness 36.23, tip at 126.2 °C.');
    expect(Math.abs(corr.q - conv.q) / conv.q).toBeLessThan(0.005);
    for (const r of [conv, corr]) {
      expect(r.profile[0]!.t).toBeCloseTo(150, 9);
      for (let i = 1; i < r.profile.length; i++) expect(r.profile[i]!.t).toBeLessThan(r.profile[i - 1]!.t);
      expect(r.profile.at(-1)!.t).toBeCloseTo(r.tTip!, 9);
    }
  });

  it('matches a finite-difference solution on 120 random fins', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const shapes: FinShape[] = ['pin', 'plate'];
    const tips: FinTip[] = ['adiabatic', 'convective', 'corrected'];
    for (let i = 0; i < 120; i++) {
      const shape = shapes[i % 2]!;
      const tip = tips[i % 3]!;
      const p = parseFin(shape, tip, (1 + rnd() * 9).toFixed(2), (20 + rnd() * 200).toFixed(1), (10 + rnd() * 150).toFixed(1), (15 + rnd() * 385).toFixed(0), (5 + rnd() * 300).toFixed(0), (60 + rnd() * 200).toFixed(0), (rnd() * 40).toFixed(0));
      const r = solveFin(p.values!);
      const fd = finiteDifference(p.values!);
      expect(Math.abs(r.q - fd) / Math.abs(fd)).toBeLessThan(1e-3);
      expect(r.eta!).toBeGreaterThan(0);
      expect(r.eta!).toBeLessThanOrEqual(1);
    }
  });

  it('a fin colder than the air takes heat in; a poor fin is flagged', () => {
    const r = run('pin', 'adiabatic', '5', '', '50', '200', '15', '−10', '25');
    expect(r.q).toBeLessThan(0);
    expect(r.answer).toMatch(/^The fin takes in /);
    expect(r.tTip!).toBeGreaterThan(-10);
    expect(r.tTip!).toBeLessThan(25);
    const poor = run('plate', 'adiabatic', '10', '100', '50', '0.5', '1000', '100', '20');
    expect(poor.effectiveness).toBeLessThan(2);
    expect(poor.lines.find((l) => l.startsWith('Effectiveness'))).toContain('hardly worth adding');
  });

  it('clear mistakes', () => {
    const ok = ['5', '100', '80', '200', '15', '100', '25'] as const;
    const e = (i: number, v: string, shape: FinShape = 'pin') => {
      const a = [...ok] as string[];
      a[i] = v;
      return parseFin(shape, 'adiabatic', a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!, a[6]!).error;
    };
    expect(e(0, '')).toBe('Enter the diameter (mm) as a number.');
    expect(e(0, '60', 'plate')).toBe('Keep the thickness (mm) between 0.1 and 50.');
    expect(e(1, 'abc', 'plate')).toBe('Enter the width (mm) as a number.');
    expect(e(1, '3000', 'plate')).toBe('Keep the width (mm) between 1 and 2000.');
    expect(e(1, '2', 'plate')).toBe('A plate fin is wider than it is thick: make the width at least the thickness.');
    expect(e(1, 'ignored')).toBeUndefined();
    expect(e(2, '0')).toBe('Keep the length (mm) between 1 and 2000.');
    expect(e(3, '600')).toBe('Keep the conductivity k between 0.1 and 500.');
    expect(e(4, '0')).toBe('Keep the convection coefficient h between 1 and 5000.');
    expect(e(5, 'x')).toBe('Enter the base temperature (°C) as a number.');
    expect(e(6, '2000')).toBe('Keep the surrounding temperature (°C) between −100 and 1000.');
    expect(e(6, '100')).toBe('The base and the surroundings are at the same temperature, so no heat flows.');
  });
});
