import { describe, expect, it } from 'vitest';
import { parseDcdc, solveDcdc, type DcdcInput, type DcdcKind } from '../src/dcdc';

const run = (kind: DcdcKind, vin: number, duty: number, l: number, c: number, f: number, r: number) => {
  const p = parseDcdc(kind, { vin: String(vin), duty: String(duty), l: String(l), c: String(c), f: String(f), r: String(r) });
  if (!p.values) throw new Error(p.error);
  return solveDcdc(p.values);
};

/** Step the real circuit through time until it settles: no steady-state formula is used. */
function simulate(i: DcdcInput, periods: number) {
  const N = 2000;
  const T = 1 / (i.f * 1e3);
  const dt = T / N;
  const L = i.l * 1e-6;
  const C = i.c * 1e-6;
  const guess = solveDcdc(i);
  // Start near, but not at, the answer so that it has to settle.
  let v = Math.abs(guess.vout) * 0.97;
  let cur = guess.iMin;
  let sum = 0;
  let lo = Infinity;
  let hi = -Infinity;
  let peak = 0;
  for (let p = 0; p < periods; p++) {
    for (let k = 0; k < N; k++) {
      const on = k < (N * i.duty) / 100;
      const vl = on ? (i.kind === 'buck' ? i.vin - v : i.vin) : i.kind === 'boost' ? i.vin - v : -v;
      const next = Math.max(0, cur + (vl * dt) / L);
      const mid = (cur + next) / 2;
      cur = next;
      const reaches = i.kind === 'buck' || !on ? mid : 0;
      v += ((reaches - v / i.r) * dt) / C;
      if (p === periods - 1) {
        sum += v / N;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
        peak = Math.max(peak, cur);
      }
    }
  }
  return { v: sum, ripple: hi - lo, peak };
}

describe('DC–DC converters', () => {
  it('buck in continuous conduction', () => {
    const r = run('buck', 24, 50, 100, 100, 50, 6);
    expect(r.mode).toBe('CCM');
    expect(r.vout).toBeCloseTo(12, 10);
    expect(r.iL).toBeCloseTo(2, 10);
    expect(r.iMax - r.iMin).toBeCloseTo(1.2, 10);
    expect(r.lCrit).toBeCloseTo(30, 10);
    // ΔV = ΔI/(8fC)
    expect(r.ripple).toBeCloseTo(1.2 / (8 * 50e3 * 100e-6), 10);
  });

  it('boost and buck–boost in continuous conduction', () => {
    const b = run('boost', 12, 60, 200, 220, 40, 30);
    expect(b.vout).toBeCloseTo(30, 10);
    expect(b.iin).toBeCloseTo(2.5, 10);
    expect(b.iL).toBeCloseTo(2.5, 10);
    expect(b.ripple).toBeCloseTo((1 * 0.6) / (40e3 * 220e-6), 10);
    const i = run('buckboost', 12, 60, 200, 220, 40, 18);
    expect(i.vout).toBeCloseTo(-18, 10);
    expect(i.iout).toBeCloseTo(-1, 10);
    expect(i.iL).toBeCloseTo(2.5, 10);
    expect(i.lCrit).toBeCloseTo((0.16 * 18 * 1e6) / (2 * 40e3), 10);
  });

  it('a light load makes the current discontinuous and lifts the output', () => {
    const r = run('buck', 24, 50, 100, 100, 50, 60);
    expect(r.mode).toBe('DCM');
    expect(r.vout).toBeGreaterThan(12);
    expect(r.iMin).toBe(0);
    expect(r.d2).toBeLessThan(0.5);
    // Average of the triangular current is the load current.
    expect((r.iMax * (0.5 + r.d2)) / 2).toBeCloseTo(r.iout, 10);
  });

  it('both sets of formulas meet at the critical inductance', () => {
    for (const kind of ['buck', 'boost', 'buckboost'] as const) {
      const lc = run(kind, 20, 40, 100, 100, 50, 10).lCrit;
      const above = run(kind, 20, 40, lc * 1.000001, 100, 50, 10);
      const below = run(kind, 20, 40, lc * 0.999999, 100, 50, 10);
      expect(above.mode).toBe('CCM');
      expect(below.mode).toBe('DCM');
      for (const key of ['vout', 'iMax', 'd2', 'ripple', 'iL'] as const) expect(Math.abs(above[key] / below[key] - 1)).toBeLessThan(1e-4);
      expect(above.iMin).toBeLessThan(1e-4);
    }
  });

  it('agrees with the circuit stepped through time, in both modes', () => {
    const cases: [DcdcKind, number, number, number, number, number, number][] = [
      ['buck', 24, 50, 100, 100, 50, 6],
      ['buck', 24, 50, 100, 20, 50, 60],
      ['boost', 12, 60, 200, 47, 40, 30],
      ['boost', 12, 50, 30, 47, 40, 60],
      ['boost', 12, 50, 45, 47, 40, 30],
      ['buckboost', 12, 60, 200, 47, 40, 18],
      ['buckboost', 12, 40, 30, 47, 40, 40],
    ];
    for (const c of cases) {
      const r = run(...c);
      const s = simulate(r.input, 600);
      expect(Math.abs(s.v / Math.abs(r.vout) - 1), c.join()).toBeLessThan(0.01);
      expect(Math.abs(s.peak / r.iMax - 1), c.join()).toBeLessThan(0.02);
      expect(Math.abs(s.ripple / r.ripple - 1), c.join()).toBeLessThan(0.04);
    }
  });

  it('power in equals power out, and volt-seconds cancel', () => {
    let seed = 5;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let t = 0; t < 300; t++) {
      const r = run((['buck', 'boost', 'buckboost'] as const)[rnd(3)]!, 1 + rnd(100), 5 + rnd(85), 1 + rnd(500), 1 + rnd(500), 1 + rnd(200), 1 + rnd(200));
      const D = r.input.duty / 100;
      expect(r.vOn * D + r.vOff * r.d2).toBeCloseTo(0, 8);
      expect(r.d2).toBeLessThanOrEqual(1 - D + 1e-9);
      // The input current worked out from the inductor current, not from the power.
      const fromL = r.input.kind === 'boost' ? r.iL : (r.iL * D) / (D + r.d2);
      const mean = r.mode === 'CCM' ? fromL : r.input.kind === 'boost' ? (r.iMax * (D + r.d2)) / 2 : (r.iMax * D) / 2;
      expect(Math.abs(mean / r.iin - 1)).toBeLessThan(1e-9);
    }
  });

  it('clear mistakes', () => {
    const ok = { vin: '12', duty: '50', l: '100', c: '100', f: '50', r: '10' };
    const e = (x: Partial<typeof ok>) => parseDcdc('buck', { ...ok, ...x }).error;
    expect(e({})).toBeUndefined();
    expect(e({ duty: '100' })).toBe('The duty cycle must be from 1% to 95%.');
    expect(e({ vin: '-5' })).toBe('The input voltage must be a number from 0.001 to 2000 V.');
    expect(e({ l: '' })).toBe('The inductance must be a number from 0.001 to 1000000 µH.');
    expect(e({ c: 'big' })).toBe('The capacitance must be a number from 0.001 to 1000000 µF.');
    expect(e({ f: '0' })).toBe('The switching frequency must be a number from 0.001 to 10000 kHz.');
    expect(e({ r: '0' })).toBe('The load resistance must be a number from 0.001 to 1000000 Ω.');
  });
});
