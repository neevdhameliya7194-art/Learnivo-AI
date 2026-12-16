import { describe, expect, it } from 'vitest';
import { parseCpump, solveCpump } from '../src/cpump';

const run = (...a: Parameters<typeof parseCpump>) => {
  const p = parseCpump(...a);
  if (!p.values) throw new Error(p.error);
  return solveCpump(p.values);
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Centrifugal pump', () => {
  it('backward vanes at 30°: outlet triangle, Euler head and efficiencies by hand', () => {
    const r = run('1450', '400', '200', '20', '30', '30', '60', '65');
    const u2 = (Math.PI * 0.4 * 1450) / 60;
    const vf2 = 0.03 / (Math.PI * 0.4 * 0.02);
    expect(r.u2).toBeCloseTo(u2, 12);
    expect(r.vf2).toBeCloseTo(vf2, 12);
    expect(r.vw2).toBeCloseTo(u2 - vf2 / Math.tan(Math.PI / 6), 12);
    expect(r.answer).toBe('Vw2 = 28.3 m/s, Euler head 87.61 m, manometric efficiency 68.48%, shaft power 27.17 kW.');
    expect(r.lines[7]).toBe('Least starting speed: (u2² − u1²)/2g = Hm gives N = (60/π)√(2gHm/(D2² − D1²)) = 1892 rpm, above the running speed: at 1450 rpm the centrifugal head is only 35.25 m, so the pump will not start delivering against 60 m');
    expect(r.ns).toBeCloseTo((1450 * Math.sqrt(0.03)) / 60 ** 0.75, 12);
  });

  it('radial vanes: Vw2 = u2 and the relative velocity is just the flow velocity', () => {
    const r = run('1450', '300', '150', '20', '90', '25', '40', '70');
    expect(r.vw2).toBe(r.u2);
    expect(r.vr2).toBeCloseTo(r.vf2, 12);
    expect(r.lines[2]).toBe('Radial vanes (φ = 90°): the whirl velocity Vw2 = u2 = 22.78 m/s');
  });

  it('a small eye lets the pump start below its running speed', () => {
    const r = run('960', '600', '150', '40', '25', '150', '40', '45');
    expect(r.nMin).toBeLessThan(960);
    // At exactly the least starting speed the centrifugal head equals Hm.
    const at = solveCpump({ ...r.input, rpm: r.nMin });
    expect(at.centrifugalHead).toBeCloseTo(40, 9);
    expect(r.lines[7]).toContain('below the running speed');
  });

  it('forward vanes give more whirl than the blade speed', () => {
    const r = run('1000', '300', '100', '20', '120', '20', '20', '40');
    expect(r.vw2).toBeGreaterThan(r.u2);
    expect(r.lines[2]).toContain('Forward-curved vanes at φ = 120°');
  });

  it('random impellers: the triangle closes, and Euler head matches torque × angular speed', () => {
    const r = rng(3);
    let checked = 0;
    for (let i = 0; i < 300; i++) {
      const input = { rpm: 500 + Math.round(r() * 2500), d2: 150 + Math.round(r() * 600), d1: 50, b2: 10 + Math.round(r() * 40), phi: 15 + Math.round(r() * 150), q: 5 + Math.round(r() * 200), hm: 1, eta0: 1 };
      const out = solveCpump(input);
      if (out.vw2 <= 0) continue;
      checked++;
      // Relative velocity leaves along the vane: its length is Vf2/sin φ, and u2 + Vr2 = V2 as vectors.
      expect(out.vr2).toBeCloseTo(out.vf2 / Math.sin((input.phi * Math.PI) / 180), 9);
      const vr: [number, number] = [-out.vf2 / Math.tan((input.phi * Math.PI) / 180), out.vf2];
      expect(Math.hypot(out.u2 + vr[0], vr[1])).toBeCloseTo(out.v2, 9);
      // Angular momentum: torque = ρQ·Vw2·r2, power = torque × ω, head = power/(ρgQ).
      const q = input.q / 1000;
      const torque = 1000 * q * out.vw2 * (input.d2 / 2000);
      const omega = (2 * Math.PI * input.rpm) / 60;
      expect((torque * omega) / (1000 * 9.81 * q)).toBeCloseTo(out.euler, 9);
      expect((torque * omega) / 1000).toBeCloseTo(out.impellerPower, 9);
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('rejects bad input with friendly messages', () => {
    const ok = ['1450', '400', '200', '20', '30', '30', '60', '65'];
    const bad = (i: number, v: string) => {
      const a = [...ok];
      a[i] = v;
      return parseCpump(...(a as Parameters<typeof parseCpump>)).error;
    };
    expect(bad(0, '')).toBe('Enter the speed (rpm) as a number.');
    expect(bad(0, '10')).toBe('Keep the speed (rpm) between 50 and 20000.');
    expect(bad(1, 'x')).toBe('Enter the outer diameter (mm) as a number.');
    expect(bad(2, '1')).toBe('Keep the inner diameter (mm) between 5 and 5000.');
    expect(bad(3, '0')).toBe('Keep the outlet width (mm) between 1 and 1000.');
    expect(bad(4, '180')).toBe('Keep the outlet vane angle (degrees) between 5 and 175.');
    expect(bad(5, '-1')).toBe('Keep the discharge (L/s) between 0.01 and 100000.');
    expect(bad(6, '0')).toBe('Keep the manometric head (m) between 0.1 and 2000.');
    expect(bad(7, '120')).toBe('Keep the overall efficiency (%) between 1 and 100.');
    expect(bad(2, '400')).toBe('The inner diameter must be smaller than the outer diameter.');
    expect(bad(5, '3000')).toBe('With this flow the vane angle is too flat: Vw2 = u2 − Vf2/tan φ = −176.4 m/s is not positive. Raise the angle, the width or the speed.');
    expect(bad(6, '100')).toBe('The manometric head is more than Euler’s head Vw2·u2/g = 87.61 m, which no pump can give. Lower the head or raise the speed.'.replace('Euler’s', "Euler's"));
    expect(bad(7, '80')).toBe('The overall efficiency cannot be more than the manometric efficiency (68.48%).');
  });
});
