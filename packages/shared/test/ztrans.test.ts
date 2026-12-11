import { describe, expect, it } from 'vitest';
import { parseZtrans, solveZtrans } from '../src/ztrans';

const run = (b: string, a: string, n = '8') => {
  const p = parseZtrans(b, a, n);
  if (!p.values) throw new Error(p.error);
  return solveZtrans(p.values);
};

describe('Z-transform: poles, zeros and impulse response', () => {
  it('textbook second-order system (1 + z⁻¹)/(1 − 0.75z⁻¹ + 0.125z⁻²)', () => {
    const r = run('1 1', '1 −0.75 0.125', '6');
    expect(r.polesText).toEqual(['0.5', '0.25']);
    expect(r.zerosText).toEqual(['0', '−1']);
    expect(r.stable).toBe(true);
    expect(r.dcGain).toBeCloseTo(16 / 3, 12);
    expect(r.nyquistGain).toBeCloseTo(0, 12);
    expect(r.equation).toBe('y[n] = x[n] + x[n−1] + 0.75y[n−1] − 0.125y[n−2]');
    // Partial fractions: h[n] = 6(0.5)ⁿ − 5(0.25)ⁿ.
    r.impulse.forEach((h, n) => expect(h).toBeCloseTo(6 * 0.5 ** n - 5 * 0.25 ** n, 12));
    expect(r.answer).toBe('Poles 0.5, 0.25; zeros 0, −1: every pole is inside the unit circle (largest |p| = 0.5), so the causal system is stable. DC gain H(1) = 5.333.');
  });

  it('complex poles, a repeated pole, an unstable pole and a pole at z = 1', () => {
    const c = run('1', '1 −1 0.5');
    expect(c.polesText).toEqual(['0.5 ± 0.5j']);
    expect(c.zerosText).toEqual(['0 (twice)']);
    expect(c.maxPole).toBeCloseTo(Math.SQRT1_2, 9);
    // h[n] = (1/√2)ⁿ (cos(πn/4) + sin(πn/4)) for this system.
    c.impulse.forEach((h, n) => expect(h).toBeCloseTo(Math.SQRT1_2 ** n * (Math.cos((Math.PI * n) / 4) + Math.sin((Math.PI * n) / 4)), 9));
    const rep = run('1', '1 −1 0.25');
    expect(rep.polesText).toEqual(['0.5 (twice)']);
    rep.impulse.forEach((h, n) => expect(h).toBeCloseTo((n + 1) * 0.5 ** n, 9));
    const u = run('1', '1 -1.5');
    expect(u.stable).toBe(false);
    expect(u.answer).toBe('Poles 1.5; zeros 0: a pole has |p| = 1.5, on or outside the unit circle, so the causal system is not stable. DC gain H(1) = −2.');
    const acc = run('1', '1 -1');
    expect(acc.stable).toBe(false);
    expect(acc.dcGain).toBeNull();
    expect(acc.impulse).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(acc.answer).toContain('There is a pole at z = 1, so the DC gain is unbounded.');
  });

  it('FIR filters: poles only at the origin, impulse response equals the coefficients', () => {
    const f = run('1 1 1', '1', '5');
    expect(f.polesText).toEqual(['0 (twice)']);
    expect(f.zerosText).toEqual(['−0.5 ± 0.866j']);
    expect(f.impulse).toEqual([1, 1, 1, 0, 0]);
    expect(f.answer).toBe('Poles 0 (twice); zeros −0.5 ± 0.866j: the denominator is a constant, so the impulse response is finite (FIR) and always stable. DC gain H(1) = 3.');
    // Dividing by a0 = 2 halves everything.
    expect(run('2 4', '2', '3').impulse).toEqual([1, 2, 0]);
    expect(run('0 1', '1', '3').equation).toBe('y[n] = x[n−1]');
  });

  it('matches partial fractions and the given poles on random second-order systems', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const p1 = Number((rnd() * 1.8 - 0.9).toFixed(2));
      let p2 = Number((rnd() * 1.8 - 0.9).toFixed(2));
      if (Math.abs(p1 - p2) < 0.05) p2 = p1 > 0 ? p1 - 0.3 : p1 + 0.3;
      const b0 = Number((rnd() * 4 - 2).toFixed(1)) || 1;
      const b1 = Number((rnd() * 4 - 2).toFixed(1));
      const a = [1, -(p1 + p2), p1 * p2];
      const r = solveZtrans({ b: [b0, b1], a, samples: 12 });
      // Residues of (b0 + b1 w)/((1 − p1 w)(1 − p2 w)) with w = z⁻¹.
      const A = (b0 * p1 + b1) / (p1 - p2);
      const B = (b0 * p2 + b1) / (p2 - p1);
      r.impulse.forEach((h, n) => expect(h).toBeCloseTo(A * p1 ** n + B * p2 ** n, 8));
      const got = r.poles.map((p) => p.re).sort((x, y) => x - y);
      expect(got[0]).toBeCloseTo(Math.min(p1, p2), 6);
      expect(got[1]).toBeCloseTo(Math.max(p1, p2), 6);
      expect(r.stable).toBe(true);
      if (r.dcGain !== null) expect(r.dcGain).toBeCloseTo((b0 + b1) / ((1 - p1) * (1 - p2)), 8);
    }
  });

  it('clear mistakes', () => {
    expect(parseZtrans('', '1', '8').error).toBe('Type the numerator coefficients b0, b1, … of powers of z⁻¹, such as 1 1.');
    expect(parseZtrans('1', ' ', '8').error).toBe('Type the denominator coefficients a0, a1, … of powers of z⁻¹, such as 1 −0.75 0.125.');
    expect(parseZtrans('1 x', '1', '8').error).toBe('Numerator: “x” is not a number.');
    expect(parseZtrans('1', '1 y', '8').error).toBe('Denominator: “y” is not a number.');
    expect(parseZtrans('1 2 3 4 5 6', '1', '8').error).toBe('Use at most 5 coefficients (up to z⁻⁴) in the numerator and in the denominator.');
    expect(parseZtrans('1', '0 1', '8').error).toBe('The first denominator coefficient a0 cannot be 0.');
    expect(parseZtrans('0 0', '1', '8').error).toBe('The numerator needs at least one coefficient that is not 0.');
    expect(parseZtrans('1', '1', '31').error).toBe('Show between 1 and 30 samples of the impulse response.');
  });
});
