import { describe, expect, it } from 'vitest';
import { parseSyncMotor, solveSyncMotor, type SyncMotorFields } from '../src/syncmotor';

const BASE: SyncMotorFields = { volts: '400', xs: '4', ra: '0', power: '20', emf: '500' };
const run = (f: Partial<SyncMotorFields>) => {
  const p = parseSyncMotor({ ...BASE, ...f });
  if (!p.values) throw new Error(p.error);
  return solveSyncMotor(p.values);
};

describe('Synchronous motor', () => {
  it('worked by hand without resistance', () => {
    // V = 230.94 V, Ip = 28.868 A, sin δ = P Xs / (V E) with E = 288.675 V: δ = 23.58°.
    const r = run({});
    expect(r.v).toBeCloseTo(230.94, 2);
    expect(r.ip).toBeCloseTo(28.868, 3);
    expect(r.now.delta).toBeCloseTo((Math.asin((28.8675 * 4) / 288.675) * 180) / Math.PI, 3);
    // E cos δ − V = Iq Xs
    expect(r.now.iq).toBeCloseTo((288.675 * Math.cos(Math.asin((28.8675 * 4) / 288.675)) - 230.94) / 4, 2);
    expect(r.now.kind).toBe('leading');
    expect(r.unity.emf / Math.sqrt(3)).toBeCloseTo(Math.hypot(230.94, 115.47), 2);
    expect(r.least.emf / Math.sqrt(3)).toBeCloseTo(115.47, 2);
    expect(r.least.delta).toBeCloseTo(90, 2);
  });

  it('the V-curve has its bottom at power factor 1, lagging on the left and leading on the right', () => {
    const r = run({ ra: '0.3' });
    for (const p of r.curve) {
      expect(p.current).toBeGreaterThanOrEqual(r.unity.current - 1e-9);
      if (p.emf < r.unity.emf * 0.999) expect(p.kind).toBe('lagging');
      if (p.emf > r.unity.emf * 1.02) expect(p.kind).toBe('leading');
    }
    const k = r.curve.findIndex((p) => p.emf > r.unity.emf);
    for (let i = 1; i < k; i++) expect(r.curve[i]!.current).toBeLessThan(r.curve[i - 1]!.current);
    for (let i = k + 1; i < r.curve.length; i++) expect(r.curve[i]!.current).toBeGreaterThan(r.curve[i - 1]!.current);
    expect(run({ emf: String(run({}).unity.emf) }).now.kind).toBe('unity');
  });

  it('puts the currents back: V − I·Zs has the size of E, and the power balance holds (400 random motors)', () => {
    let seed = 21;
    const rnd = (lo: number, hi: number) => lo + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (hi - lo);
    let done = 0;
    for (let t = 0; t < 400; t++) {
      const volts = rnd(200, 11000);
      const xs = rnd(0.5, 40);
      const p = parseSyncMotor({ volts: volts.toFixed(1), xs: xs.toFixed(3), ra: rnd(0, xs / 4).toFixed(3), power: ((volts * volts) / xs / 1000 * rnd(0.05, 0.7)).toFixed(3), emf: (volts * rnd(0.4, 1.8)).toFixed(1) });
      if (!p.values) continue;
      done++;
      const { v, e, ip, now, input } = solveSyncMotor(p.values);
      const re = v - (ip * input.ra - now.iq * input.xs);
      const im = -(ip * input.xs + now.iq * input.ra);
      expect(Math.hypot(re, im) / e).toBeCloseTo(1, 6);
      expect(now.delta).toBeCloseTo((-Math.atan2(im, re) * 180) / Math.PI, 6);
      // Power into the rotor E·I plus the copper loss is the power from the line.
      expect((re * ip + im * now.iq + now.current ** 2 * input.ra) / (v * ip)).toBeCloseTo(1, 6);
      // The stable side: a little more excitation gives a more leading current.
      expect(now.iq).toBeGreaterThanOrEqual((-(v - ip * input.ra) * input.xs - ip * input.xs * input.ra) / (input.ra ** 2 + input.xs ** 2) - 1e-6);
    }
    expect(done).toBeGreaterThan(200);
  });

  it('answers in words', () => {
    expect(run({}).answer).toMatch(/^The motor draws [\d.]+ A at power factor 0\.\d+ leading\. Over-excited, it gives [\d.]+ kVAr to the line\.$/);
    expect(run({ emf: '300' }).answer).toMatch(/lagging\. Under-excited, it takes [\d.]+ kVAr from the line\.$/);
  });

  it('clear mistakes', () => {
    const bad = (f: Partial<SyncMotorFields>) => parseSyncMotor({ ...BASE, ...f }).error;
    expect(bad({ volts: '50' })).toBe('The line voltage must be 100 to 33000 V.');
    expect(bad({ xs: '0' })).toBe('The synchronous reactance must be 0.01 to 1000 Ω.');
    expect(bad({ ra: '3' })).toBe('The armature resistance must be 0 or more, and at most half of the reactance.');
    expect(bad({ power: 'x' })).toBe('The power must be above 0 and at most 100000 kW.');
    expect(bad({ emf: '1300' })).toBe('The excitation voltage must be above 0 and at most 3 times the line voltage.');
    expect(bad({ power: '9000' })).toBe('This power is far too large for this voltage and reactance.');
    expect(bad({ emf: '150' })).toBe('With so little excitation the motor cannot hold this load and falls out of step. It needs at least 200 V.');
  });
});
