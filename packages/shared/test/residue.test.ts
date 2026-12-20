import { describe, expect, it } from 'vitest';
import { parseResidue, parseResZ, residueEval, residuePolyText, solveResidue, type ResidueInput } from '../src/residue';

const run = (...a: Parameters<typeof parseResidue>) => {
  const p = parseResidue(...a);
  if (!p.values) throw new Error(p.error);
  return solveResidue(p.values);
};

/** ∮ f dz round |z − c| = R by the trapezoid rule, which converges fast for a smooth periodic integrand. */
function numeric(input: ResidueInput, n = 4096) {
  let re = 0;
  let im = 0;
  for (let k = 0; k < n; k++) {
    const t = (2 * Math.PI * k) / n;
    const z = { re: input.centre.re + input.radius * Math.cos(t), im: input.centre.im + input.radius * Math.sin(t) };
    const f = residueEval(input, z);
    // dz = i R e^(it) dt
    const dzRe = -input.radius * Math.sin(t);
    const dzIm = input.radius * Math.cos(t);
    re += f.re * dzRe - f.im * dzIm;
    im += f.re * dzIm + f.im * dzRe;
  }
  return { re: (re * 2 * Math.PI) / n, im: (im * 2 * Math.PI) / n };
}

describe('Residue theorem', () => {
  it('textbook: 1/((z − 1)(z − 3)) round |z| = 2 gives −πi', () => {
    const r = run('1', '1, 3', '0', '2');
    expect(r.denText).toBe('(z − 1) (z − 3)');
    expect(r.rows.map((x) => [x.residue.re, x.inside])).toEqual([
      [-0.5, true],
      [0.5, false],
    ]);
    expect(r.answer).toBe('1 of 2 poles inside; its residue is −0.5, so ∮ f(z) dz = 2πi × (−0.5) = −πi ≈ −3.142i.');
    expect(r.rows[0]!.note).toBe('z = 1 is a simple pole: Res = lim (z − a) f(z) = N(a) ÷ (the other factors at a) = −0.5. |1| = 1 < 2, so it is inside and counts.');
  });

  it('1/(z² + 1) round |z − i| = 1 gives π; round |z| = 2 the residues cancel', () => {
    const r = run('1', 'i, −i', 'i', '1');
    expect(r.answer).toBe('1 of 2 poles inside; its residue is −0.5i, so ∮ f(z) dz = 2πi × (−0.5i) = π ≈ 3.142.');
    expect(r.integral.re).toBeCloseTo(Math.PI, 12);
    const all = run('1', 'i, −i', '0', '2');
    expect(all.answer).toBe('2 of 2 poles inside; their residues add to 0, so ∮ f(z) dz = 0.');
    expect(all.sumAllZero).toBe(true);
  });

  it('a double pole: z/((z − 1)²(z + 2)) has residue 2/9 at 1, and a triple pole by the second derivative', () => {
    const r = run('1 0', '1^2, −2', '1', '1');
    expect(r.rows[0]!.residue.re).toBeCloseTo(2 / 9, 12);
    expect(r.rows[1]!.residue.re).toBeCloseTo(-2 / 9, 12);
    expect(r.denText).toBe('(z − 1)² (z + 2)');
    expect(r.answer).toBe('1 of 2 poles inside; its residue is 0.2222, so ∮ f(z) dz = 2πi × 0.2222 = 0.4444πi ≈ 1.396i.');
    const t = run('3 0 1', '0^3, 2', '0', '1');
    expect(t.denText).toBe('z³ (z − 2)');
    expect(t.numText).toBe('3z² + 1');
    expect(t.rows[0]!.residue.re).toBeCloseTo(-13 / 8, 12);
    expect(t.rows[0]!.note.startsWith('z = 0 is a pole of order 3: Res = 1/2! × d²/dz² [(z − a)³ f(z)] at z = a = −1.625.')).toBe(true);
  });

  it('no pole inside: Cauchy’s theorem gives 0', () => {
    expect(run('1', '5', '0', '1').answer).toBe('No pole lies inside the circle, so f is analytic there and ∮ f(z) dz = 0 (Cauchy’s theorem).');
  });

  it('matches a numerical contour integral on random rational functions', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const z = () => `${(Math.round(rnd() * 8) - 4) / 2}${rnd() < 0.5 ? '+' : '-'}${Math.round(rnd() * 6) / 2}i`;
    let checked = 0;
    for (let trial = 0; trial < 60; trial++) {
      const np = 1 + Math.floor(rnd() * 3);
      const poles = Array.from({ length: np }, () => `${z()}^${1 + Math.floor(rnd() * 2)}`);
      const num = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => String(Math.round(rnd() * 10) - 5));
      const p = parseResidue(num.join(' '), poles.join(', '), '0', String(0.5 + Math.round(rnd() * 6) / 2));
      if (!p.values) continue;
      // Keep poles well away from the circle so the trapezoid rule converges.
      if (p.values.poles.some((q) => Math.abs(Math.hypot(q.at.re, q.at.im) - p.values!.radius) < 0.3)) continue;
      const r = solveResidue(p.values);
      const n = numeric(p.values);
      expect(r.integral.re).toBeCloseTo(n.re, 5);
      expect(r.integral.im).toBeCloseTo(n.im, 5);
      if (r.sumAllZero) expect(Math.hypot(r.sumAll.re, r.sumAll.im)).toBeLessThan(1e-9);
      checked++;
    }
    expect(checked).toBeGreaterThan(30);
  });

  it('reads complex numbers and writes polynomials', () => {
    expect(parseResZ('1 + 2i')).toEqual({ re: 1, im: 2 });
    expect(parseResZ('−i')).toEqual({ re: 0, im: -1 });
    expect(parseResZ('0.5-3j')).toEqual({ re: 0.5, im: -3 });
    expect(parseResZ('abc')).toBeUndefined();
    expect(residuePolyText([1, -3, 2])).toBe('z² − 3z + 2');
    expect(residuePolyText([-1, 0, 0, 4])).toBe('−z³ + 4');
  });

  it('clear mistakes', () => {
    expect(parseResidue('', '1', '0', '2').error).toBe('Type the numerator’s coefficients, highest power first, such as 1 0 1 for z² + 1.');
    expect(parseResidue('1 x', '1', '0', '2').error).toBe('The numerator coefficients must be numbers, highest power first, such as 1 0 1 for z² + 1.');
    expect(parseResidue('0 0', '1', '0', '2').error).toBe('The numerator is 0, so every residue and the integral are 0. Type a non-zero numerator.');
    expect(parseResidue('1 0 0 0 0 0 0 0 0 0', '1', '0', '2').error).toBe('Keep the numerator to degree 8 or less.');
    expect(parseResidue('5000', '1', '0', '2').error).toBe('Keep the numerator coefficients between −1000 and 1000.');
    expect(parseResidue('1', '', '0', '2').error).toBe('List the poles separated by commas, such as 1, −2, i. Add ^2 for a double pole.');
    expect(parseResidue('1', '1, 2, 3, 4, 5, 6, 7', '0', '2').error).toBe('Use at most 6 different poles.');
    expect(parseResidue('1', '1, q', '0', '2').error).toBe('"q" is not a pole. Write each like 2, −i or 1 + 2i, with ^2 for a double pole.');
    expect(parseResidue('1', '500', '0', '2').error).toBe('Keep the poles’ real and imaginary parts between −100 and 100.');
    expect(parseResidue('1', '1^5', '0', '2').error).toBe('The order after ^ must be a whole number from 1 to 4.');
    expect(parseResidue('1', '1, 1', '0', '2').error).toBe('The pole 1 is listed twice. List it once with ^2 for a double pole.');
    expect(parseResidue('1', '1^4, 2^4, 3', '0', '2').error).toBe('Keep the denominator to degree 8 or less (add up the orders).');
    expect(parseResidue('1', '1', 'x', '2').error).toBe('"x" is not a centre. Write it like 0, 1 or 1 + i.');
    expect(parseResidue('1', '1', '200', '2').error).toBe('Keep the centre’s parts between −100 and 100.');
    expect(parseResidue('1', '1', '0', '0').error).toBe('The radius must be a number more than 0 and at most 1000.');
    expect(parseResidue('1', '2i', '0', '2').error).toBe('The pole 2i lies on the circle, so the integral is not defined. Change the radius or the centre.');
  });
});

describe('residue display helpers', () => {
  it('writes x − c tidily', async () => {
    const { residueMinusText } = await import('../src/residue');
    expect(residueMinusText('z', { re: 0, im: 0 })).toBe('z');
    expect(residueMinusText('z', { re: 1, im: 0 })).toBe('z − 1');
    expect(residueMinusText('z', { re: -2, im: 0 })).toBe('z + 2');
    expect(residueMinusText('z', { re: 0, im: -1 })).toBe('z + i');
    expect(residueMinusText('1 + i', { re: 1, im: 1 })).toBe('(1 + i) − (1 + i)');
  });
});
