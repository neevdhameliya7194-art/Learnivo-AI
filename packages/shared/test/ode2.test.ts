import { describe, expect, it } from 'vitest';
import { ODE2_EXAMPLES, odeTermValue, parseOde2, solveOde2 } from '../src/ode2';

const run = (...a: Parameters<typeof parseOde2>) => {
  const p = parseOde2(...a);
  if (!p.values) throw new Error(p.error);
  return solveOde2(p.values);
};
const ex = (i: number) => {
  const e = ODE2_EXAMPLES[i]!;
  return run(e.a, e.b, e.c, e.f, e.y0, e.v0, e.xEnd);
};

describe('Second-order linear ODEs', () => {
  it('distinct roots with an exponential right side', () => {
    const r = ex(0);
    expect(r.auxText).toBe('m² + 3m + 2 = 0');
    expect(r.rootsText).toBe('Real and different: m = −1 and −2.');
    expect(r.cfText).toBe('C₁e^(−x) + C₂e^(−2x)');
    expect(r.piSteps).toEqual(['1/f(D) · e^(2x): put D = 2, f(2) = 12, so 0.08333e^(2x).']);
    expect(r.c1).toBeCloseTo(5 / 3, 12);
    expect(r.c2).toBeCloseTo(-0.75, 12);
    expect(r.answer).toBe('y = 1.667e^(−x) − 0.75e^(−2x) + 0.08333e^(2x). At x = 4, y = 248.4.');
  });

  it('a double root needs x², resonance needs x', () => {
    expect(ex(1).solution).toBe('y = x·e^(2x) + 0.5x²·e^(2x)');
    expect(ex(1).piSteps[0]).toBe('1/f(D) · e^(2x): 2 is a double root, so multiply by x² and divide by f″ = 2: 0.5x²·e^(2x).');
    const r = ex(3);
    expect(r.cfText).toBe('C₁cos(2x) + C₂sin(2x)');
    expect(r.solution).toBe('y = 0.125sin(2x) − 0.25x·cos(2x)');
    // Single root: y″ − 3y′ + 2y = e^x gives −x e^x.
    expect(run('1', '-3', '2', 'e^x').piText).toBe('−x·e^(x)');
  });

  it('complex roots with a cosine force', () => {
    const r = ex(2);
    expect(r.rootsText).toBe('Complex: m = −1 ± 2i.');
    expect(r.cfText).toBe('e^(−x)(C₁cos(2x) + C₂sin(2x))');
    expect(r.piText).toBe('sin(x) + 2cos(x)');
    expect(r.piSteps[0]).toBe('1/f(D) · (10cos(x)): D² → −1 gives f(D) = 2D + 4; multiply top and bottom by −2D + 4, and D² → −1 again makes the bottom 20, so sin(x) + 2cos(x).');
    expect(r.solution).toBe('y = e^(−x)(−2cos(2x) − 1.5sin(2x)) + sin(x) + 2cos(x)');
  });

  it('polynomials, raised by x or x² when 0 is a root', () => {
    expect(ex(4).answer).toBe('y = C₁ + C₂e^(−x) + 0.3333x³, with the auxiliary roots m = 0 and −1.');
    expect(run('1', '0', '1', 'x^2').piText).toBe('x² − 2');
    expect(run('2', '0', '0', '12x^2 + 6x + 4').piText).toBe('0.5x⁴ + 0.5x³ + x²');
    expect(run('1', '2', '1', '0', '1', '0').solution).toBe('y = e^(−x) + x·e^(−x)');
  });

  it('the particular integral satisfies the equation and the formula agrees with RK4 on 200 random problems', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const ri = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    for (let t = 0; t < 200; t++) {
      const a = ri(1, 3);
      // Pick roots so every case (distinct, repeated, complex, zero) appears.
      const kind = t % 4;
      let b: number, c: number;
      if (kind === 0) [b, c] = [ri(-4, 6), ri(-4, 6)];
      else if (kind === 1) {
        const m = ri(-2, 1);
        [b, c] = [-2 * a * m, a * m * m];
      } else if (kind === 2) [b, c] = [0, a * ri(1, 4) ** 2];
      else [b, c] = [ri(-3, 3), 0];
      const terms: string[] = [];
      if (rnd() < 0.6) terms.push(`${ri(1, 5)}e^(${ri(-2, 2) || 1}x)`);
      if (rnd() < 0.5) terms.push(`${ri(1, 4)}sin(${ri(1, 3)}x)`);
      if (rnd() < 0.5) terms.push(`${ri(1, 4)}cos(${ri(1, 3)}x)`);
      if (rnd() < 0.5) terms.push(`${ri(1, 3)}x^2 + ${ri(0, 3)}x + ${ri(0, 3)}`);
      const f = terms.join(' + ') || '0';
      const r = run(String(a), String(b), String(c), f, String(ri(-2, 2)), String(ri(-2, 2)), '1.5');
      const fx = (x: number) => {
        const p = parseOde2(String(a), String(b), String(c), f).values!;
        return p.poly[0] + p.poly[1] * x + p.poly[2] * x * x + p.exps.reduce((s, e) => s + e.m * Math.exp(e.k * x), 0) + p.trig.reduce((s, tr) => s + tr.s * Math.sin(tr.w * x) + tr.c * Math.cos(tr.w * x), 0);
      };
      const h = 1e-3;
      for (const x of [0.3, 0.9, 1.4]) {
        const y = (z: number) => odeTermValue(r.pi, z);
        const d2 = (y(x + h) - 2 * y(x) + y(x - h)) / (h * h);
        const d1 = (y(x + h) - y(x - h)) / (2 * h);
        expect(Math.abs(a * d2 + b * d1 + c * y(x) - fx(x))).toBeLessThan(1e-3 * Math.max(1, Math.abs(fx(x))));
      }
      expect(r.maxRkError!).toBeLessThan(1e-6);
      expect(r.curve[0]!.y).toBeCloseTo(r.input.y0!, 9);
    }
  });

  it('clear mistakes', () => {
    expect(parseOde2('0', '1', '1', '0').error).toBe('a cannot be 0, or the equation is not second order.');
    expect(parseOde2('x', '1', '1', '0').error).toBe('a must be a number.');
    expect(parseOde2('1', '1', '2000', '0').error).toBe('Keep a, b and c between −1000 and 1000.');
    expect(parseOde2('1', '1', '1', 'tan(x)').error).toBe('"tan(x)" is not a term I know: use numbers, x, x^2, e^(kx), sin(wx) and cos(wx).');
    expect(parseOde2('1', '1', '1', 'x^3').error).toBe('Polynomials up to x² only.');
    expect(parseOde2('1', '1', '1', 'e^(2y)').error).toBe('"e^(2y)" should look like 3e^(2x) or e^(-x).');
    expect(parseOde2('1', '1', '1', 'e^(20x)').error).toBe('Keep the k in e^(kx) between −10 and 10.');
    expect(parseOde2('1', '1', '1', 'sin(-2x)').error).toBe('Write sin(wx) and cos(wx) with w between 0 and 20, such as sin(3x).');
    expect(parseOde2('1', '1', '1', 'sin 2x').error).toBe('"sin2x" should look like 5sin(2x) or cos(x).');
    expect(parseOde2('1', '1', '1', '1+1+1+1+1+1+1').error).toBe('Use at most 6 terms on the right side.');
    expect(parseOde2('1', '1', '1', '0', '1', '').error).toBe('y′(0) must be a number. Give both y(0) and y′(0), or leave both empty for the general solution.');
    expect(parseOde2('1', '1', '1', '0', '1', '0', '0').error).toBe('Plot up to an x between 0 and 50.');
  });
});
