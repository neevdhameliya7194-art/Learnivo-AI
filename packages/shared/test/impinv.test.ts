import { describe, expect, it } from 'vitest';
import { IMPINV_EXAMPLES, parseImpInv, solveImpInv } from '../src/impinv';

const run = (...a: Parameters<typeof parseImpInv>) => {
  const p = parseImpInv(...a);
  if (!p.values) throw new Error(p.error);
  return solveImpInv(p.values);
};
const ex = (i: number) => {
  const e = IMPINV_EXAMPLES[i]!;
  return run(e.num, e.den, e.t, e.omega, e.scale);
};

/** Independent check: integrate the analog system in controllable canonical form with RK4 after a unit impulse. */
function analogImpulse(num: number[], den: number[], times: number[]): number[] {
  const d0 = den[0]!;
  const a = den.slice(1).map((v) => v / d0);
  const c = num.map((v) => v / d0).reverse(); // c[0] multiplies x1, c[1] multiplies x2
  const n = a.length;
  const f = (x: number[]) => (n === 1 ? [-a[0]! * x[0]!] : [x[1]!, -a[1]! * x[0]! - a[0]! * x[1]!]);
  let x = n === 1 ? [1] : [0, 1];
  let now = 0;
  const out: number[] = [];
  const dt = 1e-4;
  for (const target of times) {
    while (now < target - 1e-12) {
      const h = Math.min(dt, target - now);
      const k1 = f(x);
      const k2 = f(x.map((v, i) => v + (h / 2) * k1[i]!));
      const k3 = f(x.map((v, i) => v + (h / 2) * k2[i]!));
      const k4 = f(x.map((v, i) => v + h * k3[i]!));
      x = x.map((v, i) => v + (h / 6) * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!));
      now += h;
    }
    out.push(c.reduce((s, ci, i) => s + ci * x[i]!, 0));
  }
  return out;
}

describe('impulse invariance', () => {
  it('textbook: 2/((s+1)(s+2)) with T = 1 gives 2(e⁻¹ − e⁻²)z⁻¹ / (1 − (e⁻¹ + e⁻²)z⁻¹ + e⁻³z⁻²)', () => {
    const r = ex(0);
    expect(r.b).toEqual([expect.closeTo(0, 12), expect.closeTo(2 * (Math.exp(-1) - Math.exp(-2)), 12)]);
    expect(r.a).toEqual([1, expect.closeTo(-(Math.exp(-1) + Math.exp(-2)), 12), expect.closeTo(Math.exp(-3), 12)]);
    expect(r.answer).toBe('H(z) = (0.4651z⁻¹) / (1 − 0.5032z⁻¹ + 0.04979z⁻²). Every pole is inside the unit circle, so the digital filter is stable.');
    expect(r.lines[1]).toBe('Partial fractions: H(s) = 2/(s + 1) − 2/(s + 2)');
    expect(r.lines[2]).toBe('Impulse response: hₐ(t) = 2e^(−t) − 2e^(−2t) for t ≥ 0');
    expect(r.lines[7]).toBe('DC gain: analog H(0) = 1, digital H(z = 1) = 0.8509 (−14.91% off: impulse invariance copies the samples, not the gain)');
  });

  it('damped cosine (s + 0.1)/((s + 0.1)² + 9) without the factor T: (1 − e^(−0.1T)cos3T z⁻¹)/(1 − 2e^(−0.1T)cos3T z⁻¹ + e^(−0.2T)z⁻²)', () => {
    const r = ex(1);
    const T = 0.1;
    const k = Math.exp(-0.1 * T) * Math.cos(3 * T);
    expect(r.b).toEqual([expect.closeTo(1, 12), expect.closeTo(-k, 12)]);
    expect(r.a).toEqual([1, expect.closeTo(-2 * k, 12), expect.closeTo(Math.exp(-0.2 * T), 12)]);
    expect(r.lines[2]).toBe('Impulse response: hₐ(t) = e^(−0.1t)·cos(3t) for t ≥ 0');
    expect(r.zPoles[0]!.im).toBeCloseTo(Math.exp(-0.01) * Math.sin(0.3), 12);
  });

  it('repeated pole 1/(s + 2)²: hₐ = t·e^(−2t), H(z) = T²e^(−2T)z⁻¹/(1 − e^(−2T)z⁻¹)²', () => {
    const r = ex(2);
    const T = 0.1;
    const q = Math.exp(-2 * T);
    expect(r.repeated).toBe(true);
    expect(r.b).toEqual([expect.closeTo(0, 12), expect.closeTo(T * T * q, 12)]);
    expect(r.a).toEqual([1, expect.closeTo(-2 * q, 12), expect.closeTo(q * q, 12)]);
    expect(r.lines[2]).toBe('Impulse response: hₐ(t) = t·e^(−2t) for t ≥ 0');
    expect(r.lines[6]).toBe('Digital poles z = e^(pT): 0.8187 (twice); largest |z| = 0.8187, so stable');
  });

  it('h[n] from the difference equation equals g·hₐ(nT) from an RK4 simulation of the analog system (random filters)', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 40; i++) {
      const order = i % 3 === 0 ? 1 : 2;
      const t = [0.05, 0.1, 0.2, 0.5][i % 4]!;
      let den: number[];
      if (order === 1) den = [1 + Math.round(rnd() * 3), Math.round(rnd() * 8 * 10) / 10 + 0.5];
      else if (i % 3 === 1) den = [1, Math.round((0.5 + rnd() * 4) * 10) / 10, Math.round((1 + rnd() * 20) * 10) / 10];
      else {
        const p = 0.3 + rnd() * 3;
        const q = p + 0.4 + rnd() * 3;
        den = [1, p + q, p * q];
      }
      const num = order === 1 ? [Math.round((rnd() * 9 + 1) * 10) / 10] : [Math.round((rnd() * 4 - 2) * 10) / 10, Math.round((rnd() * 9 + 1) * 10) / 10];
      const scale = i % 2 ? 'T' : '1';
      const r = run(num.join(' '), den.join(' '), String(t), '1', scale);
      const g = scale === 'T' ? t : 1;
      const times = r.samples.map((s) => s.n * t);
      const sim = analogImpulse(r.input.num, r.input.den, times);
      r.samples.forEach((s, k) => {
        expect(s.digital).toBeCloseTo(s.analog, 9);
        expect(s.digital).toBeCloseTo(g * sim[k]!, 6);
      });
    }
  });

  it('aliasing: H(e^jω) = (g/T)·Σₖ Hₐ(j(ω + 2πk)/T) + g·hₐ(0)/2', () => {
    for (const [num, den, t, scale] of [
      ['2', '1 3 2', '1', 'T'],
      ['1 0.1', '1 0.2 9.01', '0.1', '1'],
      ['10', '1 10', '0.2', 'T'],
      ['1', '1 4 4', '0.3', 'T'],
    ] as const) {
      const r = run(num, den, t, '1', scale);
      const T = r.input.t;
      const g = scale === 'T' ? T : 1;
      const ev = (c: number[], wr: number) => {
        let re = 0;
        let im = 0;
        for (const v of c) {
          const nr = -im * wr + v;
          im = re * wr;
          re = nr;
        }
        return [re, im] as const;
      };
      for (const w of [0.3, 1.1, 2.5]) {
        let sr = 0;
        let si = 0;
        for (let k = -100000; k <= 100000; k++) {
          const W = (w + 2 * Math.PI * k) / T;
          const [a, b] = ev(r.input.num, W);
          const [c, d] = ev(r.input.den, W);
          const m = c * c + d * d;
          sr += (a * c + b * d) / m;
          si += (b * c - a * d) / m;
        }
        sr = (g / T) * sr + r.samples[0]!.analog / 2;
        si = (g / T) * si;
        const dig = r.b.reduce((s, v, k) => [s[0]! + v * Math.cos(w * k), s[1]! - v * Math.sin(w * k)], [0, 0]);
        const den2 = r.a.reduce((s, v, k) => [s[0]! + v * Math.cos(w * k), s[1]! - v * Math.sin(w * k)], [0, 0]);
        expect(Math.hypot(sr, si)).toBeCloseTo(Math.hypot(dig[0]!, dig[1]!) / Math.hypot(den2[0]!, den2[1]!), 3);
      }
    }
  });

  it('stability follows the s-plane: |z| = e^(Re p·T)', () => {
    const r = run('1', '1 0', '1', '1', 'T');
    expect(r.stable).toBe(false);
    expect(r.dcA).toBe(Number.POSITIVE_INFINITY);
    expect(r.lines[7]).toBe('DC gain: analog H(0) = ∞, digital H(z = 1) = ∞');
    expect(r.lines[1]).toBe('Partial fractions: H(s) = 1/s');
    const u = run('1', '1 −0.5', '1', '1', 'T');
    expect(u.stable).toBe(false);
    expect(u.zPoles[0]!.re).toBeCloseTo(Math.exp(0.5), 12);
    expect(u.answer).toContain('not stable (nor is the analog one)');
  });

  it('linear frequency map and the check-frequency line', () => {
    const r = ex(0);
    expect(r.w).toBe(1);
    expect(r.lines[8]).toBe('No warping: Ω = 1 rad/s lands at ω = ΩT = 1 rad/sample (0.3183π); |Hₐ(jΩ)| = 0.6325, digital |H| = 0.5798 (−8.323% from aliasing)');
    const far = run('2', '1 3 2', '1', '4', 'T');
    expect(far.lines[8]).toBe('ΩT = 4 is beyond π, above half the sampling rate: that frequency aliases and has no digital frequency of its own');
    expect(ex(1).lines[8]).toContain('|Hₐ(jΩ)|/T = 50.02');
  });

  it('complex residues and partial fractions', () => {
    const r = run('1 0', '1 2 5', '0.2', '4', '1');
    expect(r.lines[0]).toBe('Poles of H(s): −1 ± 2j');
    expect(r.lines[1]).toBe('Partial fractions: H(s) = (0.5 + 0.25j)/(s + 1 − 2j) + (0.5 − 0.25j)/(s + 1 + 2j)');
    expect(r.lines[2]).toBe('Impulse response: hₐ(t) = e^(−t)·(cos(2t) − 0.5sin(2t)) for t ≥ 0');
  });

  it('error messages', () => {
    const err = (...a: Parameters<typeof parseImpInv>) => parseImpInv(...a).error;
    expect(err('', '1 2', '1', '1', 'T')).toBe('Type the numerator coefficients, highest power of s first, such as 1 3 2 for s² + 3s + 2.');
    expect(err('1', '', '1', '1', 'T')).toBe('Type the denominator coefficients, highest power of s first, such as 1 3 2 for s² + 3s + 2.');
    expect(err('x', '1 2', '1', '1', 'T')).toBe('Numerator: “x” is not a number.');
    expect(err('1', '1 y', '1', '1', 'T')).toBe('Denominator: “y” is not a number.');
    expect(err('0', '1 2', '1', '1', 'T')).toBe('The numerator needs at least one coefficient that is not 0.');
    expect(err('1', '5', '1', '1', 'T')).toBe('Give a denominator of order 1 or 2, such as 1 2 for s + 2 or 1 3 2 for s² + 3s + 2.');
    expect(err('1', '1 2 3 4', '1', '1', 'T')).toBe('Give a denominator of order 1 or 2, such as 1 2 for s + 2 or 1 3 2 for s² + 3s + 2.');
    expect(err('1 2', '1 3', '1', '1', 'T')).toBe('Impulse invariance needs a strictly proper H(s): make the numerator order lower than the denominator order (otherwise hₐ(t) has an impulse at t = 0 that cannot be sampled).');
    expect(err('1', '1 2', '0', '1', 'T')).toBe('Keep the sampling period T (s) between 0.000001 and 100.');
    expect(err('1', '1 2', 'a', '1', 'T')).toBe('Enter the sampling period T (s) as a number.');
    expect(err('1', '1 2', '1', '−1', 'T')).toBe('Keep the check frequency Ω (rad/s) between 0 and 1000000000.');
    expect(err('1', '1 −20', '1', '1', 'T')).toBe('The pole at s = 20 with T = 1 gives e^(pT) above 20,000. Use a smaller T or a stable H(s).');
    expect(err('1', '1 1000', '1', '1', 'T')).toBe('A pole is so far left that e^(pT) underflows to 0. Use a smaller T.');
    expect(parseImpInv('0 0 3', '0 1 2', '1', '1', '1').values).toEqual({ num: [3], den: [1, 2], t: 1, omega: 1, scaleT: false });
  });
});
