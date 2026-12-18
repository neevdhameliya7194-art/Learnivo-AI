import { describe, expect, it } from 'vitest';
import { besselJ, fmtFm, parseFmMod, solveFmMod } from '../src/fmmod';

const run = (...a: Parameters<typeof parseFmMod>) => {
  const p = parseFmMod(...a);
  if (!p.values) throw new Error(p.error);
  return solveFmMod(p.values);
};

/** Independent Jn(x) by numerical integration of (1/π)∫₀^π cos(nτ − x sin τ) dτ (Bessel's integral). */
function besselIntegral(n: number, x: number): number {
  const steps = 4000;
  let s = 0;
  for (let i = 0; i <= steps; i++) {
    const t = (Math.PI * i) / steps;
    const w = i === 0 || i === steps ? 1 : i % 2 ? 4 : 2;
    s += w * Math.cos(n * t - x * Math.sin(t));
  }
  return (s * (Math.PI / steps)) / 3 / Math.PI;
}

describe('Bessel functions', () => {
  it('match table values', () => {
    expect(besselJ(0, 1)).toBeCloseTo(0.7651976866, 9);
    expect(besselJ(1, 1)).toBeCloseTo(0.4400505857, 9);
    expect(besselJ(2, 5)).toBeCloseTo(0.04656511628, 9);
    expect(besselJ(0, 5)).toBeCloseTo(-0.1775967713, 9);
    expect(besselJ(0, 2.404825557695773)).toBeCloseTo(0, 9);
    expect(besselJ(0, 0)).toBe(1);
    expect(besselJ(3, 0)).toBe(0);
  });

  it('agree with Bessel’s integral and the power identity for β up to 15', () => {
    for (const x of [0.1, 0.5, 1, 2.4, 3.7, 6, 9.5, 12, 15]) {
      for (const n of [0, 1, 2, 5, 9, 14]) expect(besselJ(n, x)).toBeCloseTo(besselIntegral(n, x), 7);
      let s = besselJ(0, x) ** 2;
      for (let n = 1; n <= 45; n++) s += 2 * besselJ(n, x) ** 2;
      expect(s).toBeCloseTo(1, 9);
    }
  });
});

describe('Frequency modulation', () => {
  it('textbook wideband case: Δf = 75 kHz, fm = 15 kHz', () => {
    const r = run('75', '15', '100000', '10');
    expect(r.beta).toBe(5);
    expect(r.carson).toBe(180);
    expect(r.nSig).toBe(8);
    expect(r.bw1).toBe(240);
    expect(r.carsonPairs).toBe(6);
    expect(r.lines[0]!.j).toBeCloseTo(-0.1776, 4);
    expect(r.lines[8]!.significant).toBe(true);
    expect(r.lines[9]!.significant).toBe(false);
    expect(r.power).toBe(50);
    expect(r.answer).toBe(
      "β = Δf/fm = 75/15 = 5 (wideband FM). Carson's rule: B ≈ 2(Δf + fm) = 180 kHz, holding 99.36% of the power. Side frequencies with |Jn(β)| ≥ 0.01 reach n = 8, so the 1% bandwidth is 2·8·15 = 240 kHz. The carrier keeps J0² = 3.154% of the 50 W (into 1 Ω).",
    );
  });

  it('narrowband FM has one significant pair and a bandwidth near 2fm', () => {
    const r = run('1', '5', '1000', '2');
    expect(r.beta).toBeCloseTo(0.2, 12);
    expect(r.narrowband).toBe(true);
    expect(r.nSig).toBe(1);
    expect(r.bw1).toBe(10);
    expect(r.carson).toBe(12);
    expect(r.answer).toContain('narrowband FM');
  });

  it('the carrier vanishes at β = 2.405 and the shares always add up to 1', () => {
    const r = run('2.405', '1', '1000', '1');
    expect(r.carrierShare).toBeLessThan(1e-6);
    expect(r.answer).toContain('The carrier all but vanishes (J0(β) ≈ 0): the whole 0.5 W (into 1 Ω) is in the side frequencies.');
    for (const beta of [0.5, 1, 2, 3, 4.5, 7, 10, 15]) {
      const s = run(String(beta * 2), '2', '100000', '1');
      const total = s.lines.reduce((a, l) => a + l.share, 0);
      expect(total).toBeGreaterThan(0.9999);
      expect(total).toBeLessThanOrEqual(1 + 1e-9);
      expect(s.carsonShare).toBeGreaterThan(0.97);
      // The 1% rule is never narrower than Carson's rule for β ≥ 1.
      if (beta >= 1) expect(s.bw1).toBeGreaterThanOrEqual(s.carson - 2 * 2);
    }
  });

  it('rejects every kind of mistake with a friendly message', () => {
    expect(parseFmMod('0', '15', '1000', '1').error).toBe('The frequency deviation Δf is a number of kHz, more than 0.');
    expect(parseFmMod('75', 'x', '1000', '1').error).toBe('The message frequency fm is a number of kHz, more than 0.');
    expect(parseFmMod('160', '10', '1000', '1').error).toBe('The modulation index β = Δf/fm is 16; keep it at most 15 so the side frequencies fit on the screen.');
    expect(parseFmMod('75', '15', '-3', '1').error).toBe('The carrier frequency fc is a number of kHz, more than 0.');
    expect(parseFmMod('75', '15', '1000', '0').error).toBe('The carrier amplitude Ac is a number of volts, more than 0 and at most 100000.');
    expect(parseFmMod('75', '15', '120', '1').error).toBe('The carrier must be above 120 kHz so that no significant side frequency falls at or below 0 Hz.');
    expect(parseFmMod('75', '15', '121', '1').values).toBeDefined();
  });

  it('formats with 4 significant figures and a real minus sign', () => {
    expect(fmtFm(-0.17759)).toBe('−0.1776');
    expect(fmtFm(0)).toBe('0');
  });
});
