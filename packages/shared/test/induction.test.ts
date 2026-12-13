import { describe, expect, it } from 'vitest';
import { inductionCurve, inductionTorque, parseInduction, solveInduction } from '../src/induction';
import { sig4 } from '../src/thermo';

const run = (...a: Parameters<typeof parseInduction>) => {
  const p = parseInduction(...a);
  if (!p.values) throw new Error(p.error);
  return solveInduction(p.values);
};

describe('Three-phase induction motor', () => {
  it('textbook: 4 poles, 50 Hz, R2 = 0.024 Ω, X2 = 0.6 Ω gives maximum torque at 1440 rpm', () => {
    const r = run('4', '50', '100', '0.024', '0.6', '1440');
    expect(r.ns).toBe(1500);
    expect(r.slip).toBeCloseTo(0.04, 12);
    expect(r.slipMax).toBeCloseTo(0.04, 12);
    expect(r.rpmMax).toBeCloseTo(1440, 9);
    expect(r.rotorHz).toBeCloseTo(2, 12);
    // At s = s_m the torque is the maximum.
    expect(r.torque).toBeCloseTo(r.maxTorque, 9);
    // T_max = 3 E2² / (2 ωs X2) = 30000 / (2 · 157.08 · 0.6)
    expect(r.maxTorque).toBeCloseTo(30000 / (2 * ((2 * Math.PI * 1500) / 60) * 0.6), 9);
  });

  it('worked numbers: 6 poles, 50 Hz, E2 = 60 V, R2 = 0.1 Ω, X2 = 0.5 Ω at 960 rpm', () => {
    const r = run('6', '50', '60', '0.1', '0.5', '960');
    expect(r.ns).toBe(1000);
    expect(r.slip).toBeCloseTo(0.04, 12);
    // I2 = 0.04 · 60 / √(0.01 + 0.0004) = 2.4 / 0.10198 = 23.53 A
    expect(r.i2).toBeCloseTo(23.534, 2);
    // T = 3 · 0.04 · 3600 · 0.1 / (104.72 · 0.0104) = 43.2 / 1.08909 = 39.67 N·m
    expect(r.torque).toBeCloseTo(39.666, 2);
    expect(r.slipMax).toBeCloseTo(0.2, 12);
    expect(r.rpmMax).toBeCloseTo(800, 9);
    expect(r.answer).toBe('Ns = 1000 rpm and s = 0.04, so the rotor current alternates at 2 Hz. Torque 39.67 N·m = 0.3846 × T_max; the maximum 103.1 N·m comes at 800 rpm (s_m = R2/X2 = 0.2).');
    // Power flow: rotor copper loss = s × air-gap power, mechanical = (1 − s) × air-gap power.
    expect(r.copperLoss / r.airGap).toBeCloseTo(0.04, 12);
    expect(r.mech).toBeCloseTo(r.torque * ((2 * Math.PI * 960) / 60), 9);
  });

  it('matches the ratio formulas T/T_max = 2 s s_m / (s² + s_m²) on random machines', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let k = 0; k < 200; k++) {
      const poles = 2 * (1 + Math.floor(rnd() * 6));
      const r2 = 0.01 + rnd() * 2;
      const x2 = 0.1 + rnd() * 3;
      const r = solveInduction({ poles, hz: 50, e2: 50 + rnd() * 400, r2, x2, rpm: rnd() * ((6000 / poles) * 0.999) });
      const sm = r2 / x2;
      expect(r.torque / r.maxTorque).toBeCloseTo((2 * r.slip * sm) / (r.slip ** 2 + sm ** 2), 9);
      expect(r.startTorque / r.maxTorque).toBeCloseTo((2 * sm) / (1 + sm * sm), 9);
      // No point on the curve beats T_max, and the brute-force peak sits at s_m (when s_m < 1).
      const curve = inductionCurve(r, 2000);
      const peak = curve.reduce((a, b) => (b.torque > a.torque ? b : a));
      expect(peak.torque).toBeLessThanOrEqual(r.maxTorque * (1 + 1e-12));
      if (sm < 1) expect(Math.abs(peak.rpm - r.rpmMax)).toBeLessThan(r.ns / 1000 + 1e-9);
      else expect(peak.rpm).toBe(0);
    }
  });

  it('s_m of 1 or more: the largest motoring torque is at standstill', () => {
    const r = run('4', '50', '100', '1', '0.5', '0');
    expect(r.slip).toBe(1);
    expect(r.rpmMax).toBe(0);
    expect(r.answer).toContain(`the peak ${sig4(r.maxTorque)} N·m would need s_m = R2/X2 = 2, beyond standstill, so the largest motoring torque is the starting torque ${sig4(r.startTorque)} N·m.`);
    expect(r.startTorque).toBeLessThan(r.maxTorque);
    expect(run('4', '50', '100', '0.5', '0.5', '0').answer).toContain('the maximum 191 N·m comes at standstill (s_m = R2/X2 = 1), so the motor starts with its maximum torque.');
    expect(inductionTorque(r.input, r.ws, 0)).toBe(0);
  });

  it('clear mistakes', () => {
    expect(parseInduction('3', '50', '100', '0.1', '0.5', '900').error).toBe('The number of poles is an even whole number from 2 to 48.');
    expect(parseInduction('4', '0', '100', '0.1', '0.5', '900').error).toBe('The supply frequency is more than 0 and at most 400 Hz.');
    expect(parseInduction('4', '50', 'x', '0.1', '0.5', '900').error).toBe('The rotor EMF per phase at standstill is more than 0 and at most 10000 V.');
    expect(parseInduction('4', '50', '100', '0', '0.5', '900').error).toBe('R2 and X2 are each more than 0 and at most 100 Ω.');
    expect(parseInduction('4', '50', '100', '0.1', '0.5', '−5').error).toBe('The rotor speed is a number of rpm, 0 or more.');
    expect(parseInduction('4', '50', '100', '0.1', '0.5', '1500').error).toBe('For motor action the rotor turns slower than the synchronous speed Ns = 1500 rpm.');
  });
});
