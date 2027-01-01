import { describe, expect, it } from 'vitest';
import { BILINEAR_EXAMPLES, parseBilinear, solveBilinear } from '../src/bilinear';
import { polyRoots } from '../src/signals';

const run = (...a: Parameters<typeof parseBilinear>) => {
  const p = parseBilinear(...a);
  if (!p.values) throw new Error(p.error);
  return solveBilinear(p.values);
};
const ex = (i: number) => {
  const e = BILINEAR_EXAMPLES[i]!;
  return run(e.num, e.den, e.t, e.omega);
};

/** Independent check: evaluate H(s) at s = (2/T)(z − 1)/(z + 1) directly, in complex numbers, against the digital H(z). */
function directAt(num: number[], den: number[], t: number, w: number) {
  const zr = Math.cos(w);
  const zi = Math.sin(w);
  // s = K (z − 1)/(z + 1)
  const nr = zr - 1;
  const dr = zr + 1;
  const d = dr * dr + zi * zi;
  const sr = ((2 / t) * (nr * dr + zi * zi)) / d;
  const si = ((2 / t) * (zi * dr - nr * zi)) / d;
  const ev = (c: number[]) => {
    let re = 0;
    let im = 0;
    for (const v of c) {
      const r2 = re * sr - im * si + v;
      im = re * si + im * sr;
      re = r2;
    }
    return [re, im] as const;
  };
  const [a, b] = ev(num);
  const [c, e] = ev(den);
  return Math.hypot(a, b) / Math.hypot(c, e);
}
const digitalAt = (b: number[], a: number[], w: number) => {
  const ev = (c: number[]) => Math.hypot(c.reduce((s, v, k) => s + v * Math.cos(w * k), 0), c.reduce((s, v, k) => s - v * Math.sin(w * k), 0));
  return ev(b) / ev(a);
};

describe('bilinear transform', () => {
  it('textbook: 2/((s+1)(s+2)) with T = 1 gives (1 + z⁻¹)²/(6 − 2z⁻¹)', () => {
    const r = ex(0);
    expect(r.b.map((v) => v * 6)).toEqual([1, 2, 1].map((v) => expect.closeTo(v, 12)));
    expect(r.a).toEqual([1, -1 / 3, 0].map((v) => expect.closeTo(v, 12)));
    expect(r.answer).toBe('H(z) = (0.1667 + 0.3333z⁻¹ + 0.1667z⁻²) / (1 − 0.3333z⁻¹). Every pole is inside the unit circle, so the digital filter is stable.');
    expect(r.lines[4]).toBe('s-plane poles −1, −2 map by z = (1 + sT/2)/(1 − sT/2) to 0.3333, 0; largest |z| = 0.3333, so stable');
  });

  it('first-order low-pass: one pole, one zero at z = −1, gain 1/√2 at the warped cutoff', () => {
    const r = ex(1);
    expect(r.order).toBe(1);
    expect(r.b).toEqual([1000 / 17000, 1000 / 17000].map((v) => expect.closeTo(v, 12)));
    expect(r.a[1]).toBeCloseTo(-15 / 17, 12);
    expect(r.zZeros).toEqual([{ re: -1, im: 0 }]);
    expect(r.magD).toBeCloseTo(Math.SQRT1_2, 12);
    expect(r.equation).toBe('y[n] = 0.05882·x[n] + 0.05882·x[n−1] + 0.8824·y[n−1]');
  });

  it('digital H(z) equals H(s) at s = K(z − 1)/(z + 1) everywhere on the unit circle, and the poles match the polynomial roots', () => {
    for (const [num, den, t] of [
      ['2', '1 3 2', '1'],
      ['100', '1 10 100', '0.1'],
      ['1 0', '1 5', '0.05'],
      ['1 0 4', '1 1 4', '0.2'],
      ['3 1', '2 3 5', '0.5'],
    ] as const) {
      const r = run(num, den, t, '1');
      for (let w = 0.05; w < 3.1; w += 0.37) expect(digitalAt(r.b, r.a, w)).toBeCloseTo(directAt(r.input.num, r.input.den, r.input.t, w), 9);
      const roots = polyRoots(r.a.slice(0, r.a.length - (r.a.at(-1) === 0 ? 1 : 0)));
      const mags = r.zPoles.map((p) => Math.hypot(p.re, p.im)).filter((m) => m > 1e-9).sort();
      expect(roots.map((p) => Math.hypot(p.re, p.im)).sort()).toEqual(mags.map((m) => expect.closeTo(m, 6)));
    }
  });

  it('warping: analog |H(jΩ)| equals digital |H| at ω = 2·arctan(ΩT/2); prewarping inverts it', () => {
    for (let i = 0; i < 3; i++) {
      const r = ex(i);
      expect(r.magD).toBeCloseTo(r.magA, 10);
      expect(2 * Math.atan((r.prewarp * r.input.t) / 2)).toBeCloseTo(r.naive, 12);
      expect(r.w).toBeLessThan(r.naive);
    }
    expect(ex(2).lines[6]).toBe('Warping: Ω = 10 rad/s lands at ω = 2·arctan(ΩT/2) = 0.9273 rad/sample (0.2952π), not ΩT = 1 rad/sample (0.3183π); |H| there is 1 in both filters');
  });

  it('a right-half-plane analog pole stays unstable; complex poles map as a pair', () => {
    const r = run('1', '1 -1', '0.5', '1');
    expect(r.stable).toBe(false);
    expect(r.answer).toContain('not stable');
    const c = ex(2);
    expect(c.zPoles[0]!.re).toBeCloseTo(c.zPoles[1]!.re, 12);
    expect(c.zPoles[0]!.im).toBeCloseTo(-c.zPoles[1]!.im, 12);
    expect(c.stable).toBe(true);
  });

  it('every error message', () => {
    expect(parseBilinear('', '1 1', '1', '1').error).toBe('Type the numerator coefficients, highest power of s first, such as 1 3 2 for s² + 3s + 2.');
    expect(parseBilinear('1', 'a 1', '1', '1').error).toBe('Denominator: “a” is not a number.');
    expect(parseBilinear('0', '1 1', '1', '1').error).toBe('The numerator needs at least one coefficient that is not 0.');
    expect(parseBilinear('1', '5', '1', '1').error).toBe('Give a denominator of order 1 or 2, such as 1 1000 for s + 1000 or 1 3 2 for s² + 3s + 2.');
    expect(parseBilinear('1', '1 2 3 4', '1', '1').error).toBe('Give a denominator of order 1 or 2, such as 1 1000 for s + 1000 or 1 3 2 for s² + 3s + 2.');
    expect(parseBilinear('1 0 0', '1 1', '1', '1').error).toBe('The numerator order cannot be higher than the denominator order (the filter must be proper).');
    expect(parseBilinear('1', '1 1', '0', '1').error).toBe('Keep the sampling period T (s) between 0.000001 and 100.');
    expect(parseBilinear('1', '1 1', '1', 'x').error).toBe('Enter the check frequency Ω (rad/s) as a number.');
    expect(parseBilinear('1', '1 −2', '1', '1').error).toBe('H(s) has a pole at s = 2/T = 2, which the bilinear transform sends to z = ∞. Change T.');
    expect(parseBilinear('0 1', '0 1 1', '1', '1').values?.num).toEqual([0, 1]);
  });
});
