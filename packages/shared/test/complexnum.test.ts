import { describe, expect, it } from 'vitest';
import { complexNumText, parseComplexNum, solveComplexNum } from '../src/complexnum';

const run = (z: string, n: string) => {
  const r = parseComplexNum(z, n);
  if (!r.values) throw new Error(r.error);
  return solveComplexNum(r.values);
};

const mul = (a: [number, number], b: [number, number]): [number, number] => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];

describe('complex numbers: polar form, De Moivre and roots', () => {
  it('3 + 4i cubed and its cube roots', () => {
    const r = run('3 + 4i', '3');
    expect(r.modulus).toBe(5);
    expect(r.argDeg).toBeCloseTo(53.1301, 4);
    expect(r.power.re).toBeCloseTo(-117, 9);
    expect(r.power.im).toBeCloseTo(44, 9);
    expect(r.answer).toBe('z = 3 + 4i: r = 5, θ = 53.13°. z^3 = −117 + 44i. Its cube roots lie on a circle of radius 1.71, starting at 1.629 + 0.5202i.');
    expect(r.steps[1]).toBe('z lies in quadrant I, so θ = atan2(4, 3) = 53.13° = 0.2952π rad (principal value).');
  });

  it('textbook cases: cube roots of 8, square roots of i, −1, 1 − i and the axes', () => {
    const eight = run('8', '3');
    expect(eight.roots.map((q) => complexNumText(q.re, q.im))).toEqual(['2', '−1 + 1.732i', '−1 − 1.732i']);
    expect(eight.steps[4]).toBe('The cube roots (3 of them) have modulus r^(1/3) = 2 and angles (θ + 360°k)/3, 120° apart: w0 = 2, w1 = −1 + 1.732i, w2 = −1 − 1.732i.');
    const i = run('i', '2');
    expect(i.roots.map((q) => complexNumText(q.re, q.im))).toEqual(['0.7071 + 0.7071i', '−0.7071 − 0.7071i']);
    expect(i.power.re).toBeCloseTo(-1, 12);
    expect(i.quadrant).toBe('on the positive imaginary axis');
    const minus1 = run('-1', '4');
    expect(minus1.argDeg).toBe(180);
    expect(minus1.power.re).toBeCloseTo(1, 12);
    expect(minus1.roots.map((q) => q.angle)).toEqual([45, 135, 225, 315]);
    expect(minus1.roots.map((q) => complexNumText(q.re, q.im))).toEqual(['0.7071 + 0.7071i', '−0.7071 + 0.7071i', '−0.7071 − 0.7071i', '0.7071 − 0.7071i']);
    const oneMinusI = run('1 − i', '8');
    expect(oneMinusI.argDeg).toBeCloseTo(-45, 12);
    expect(oneMinusI.quadrant).toBe('in quadrant IV');
    expect(complexNumText(oneMinusI.power.re, oneMinusI.power.im)).toBe('16');
    expect(run('-2i', '1').answer).toBe('z = −2i: r = 2, θ = −90°. z^1 = −2i. With n = 1 the only root is z.');
    expect(run('-3-3i', '2').quadrant).toBe('in quadrant III');
    expect(run('-3+3i', '2').quadrant).toBe('in quadrant II');
  });

  it('roots raised to n give z, roots sum to zero, and De Moivre matches repeated multiplication (random inputs)', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const a = Math.round((rnd() * 20 - 10) * 100) / 100;
      const b = Math.round((rnd() * 20 - 10) * 100) / 100;
      if (a === 0 && b === 0) continue;
      const n = 1 + Math.floor(rnd() * 12);
      const r = solveComplexNum({ re: a, im: b, n });
      let p: [number, number] = [1, 0];
      for (let i = 0; i < n; i++) p = mul(p, [a, b]);
      const scale = Math.max(1, r.power.modulus);
      expect(Math.abs(r.power.re - p[0]) / scale).toBeLessThan(1e-9);
      expect(Math.abs(r.power.im - p[1]) / scale).toBeLessThan(1e-9);
      let sre = 0;
      let sim = 0;
      for (const w of r.roots) {
        let q: [number, number] = [1, 0];
        for (let i = 0; i < n; i++) q = mul(q, [w.re, w.im]);
        expect(Math.abs(q[0] - a) + Math.abs(q[1] - b)).toBeLessThan(1e-9 * Math.max(1, r.modulus));
        expect(Math.hypot(w.re, w.im)).toBeCloseTo(r.rootModulus, 9);
        sre += w.re;
        sim += w.im;
      }
      if (n >= 2) expect(Math.abs(sre) + Math.abs(sim)).toBeLessThan(1e-9);
      expect(r.argDeg).toBeGreaterThan(-180);
      expect(r.argDeg).toBeLessThanOrEqual(180);
      expect(r.power.angle).toBeGreaterThan(-180);
      expect(r.power.angle).toBeLessThanOrEqual(180);
    }
  });

  it('formats numbers and parses every form', () => {
    expect(complexNumText(0, 1)).toBe('i');
    expect(complexNumText(0, -1)).toBe('−i');
    expect(complexNumText(2, -1)).toBe('2 − i');
    expect(complexNumText(-1.5, 2.25)).toBe('−1.5 + 2.25i');
    expect(complexNumText(1e-14, 5)).toBe('5i');
    expect(parseComplexNum('4i + 3', '2').values).toEqual({ re: 3, im: 4, n: 2 });
    expect(parseComplexNum('-i-2', '2').values).toEqual({ re: -2, im: -1, n: 2 });
    expect(parseComplexNum('1.5 − 2j', '5').values).toEqual({ re: 1.5, im: -2, n: 5 });
    expect(parseComplexNum('.5', '1').values).toEqual({ re: 0.5, im: 0, n: 1 });
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseComplexNum(' ', '2').error).toBe('Type a complex number such as 3 + 4i.');
    expect(parseComplexNum('3 + 4k', '2').error).toBe('"3 + 4k" is not a complex number. Write it like 3 + 4i, −2i or 1 − i.');
    expect(parseComplexNum('3 ++ 4i', '2').error).toBe('"3 ++ 4i" is not a complex number. Write it like 3 + 4i, −2i or 1 − i.');
    expect(parseComplexNum('2000 + i', '2').error).toBe('Keep the real and imaginary parts between −1000 and 1000.');
    expect(parseComplexNum('0 + 0i', '2').error).toBe('z = 0 has no argument and every root is 0. Choose a non-zero number.');
    expect(parseComplexNum('1 + i', '0').error).toBe('n must be a whole number from 1 to 12.');
    expect(parseComplexNum('1 + i', '2.5').error).toBe('n must be a whole number from 1 to 12.');
    expect(parseComplexNum('1 + i', '13').error).toBe('n must be a whole number from 1 to 12.');
    expect(parseComplexNum('1 + i', '').error).toBe('n must be a whole number from 1 to 12.');
  });
});
