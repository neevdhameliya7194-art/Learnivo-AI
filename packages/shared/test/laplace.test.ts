import { describe, expect, it } from 'vitest';
import { laplaceAt, parseLaplace, solveLaplace } from '../src/laplace';

const run = (num: string, poles: string) => {
  const p = parseLaplace(num, poles);
  if (!p.values) throw new Error(p.error);
  return solveLaplace(p.values);
};

/** F(s) straight from the numerator and the poles. */
function fOf(num: number[], poles: { re: number; im: number }[], s: number) {
  let n = 0;
  for (const c of num) n = n * s + c;
  let d = 1;
  for (const p of poles) d *= p.im > 0 ? (s - p.re) ** 2 + p.im ** 2 : s - p.re;
  return n / d;
}

/** ∫₀^T f(t) e^(−st) dt by Simpson's rule: an independent check of the inverse. */
function laplaceNumeric(f: (t: number) => number, s: number, T = 60, n = 24000) {
  const h = T / n;
  let sum = f(0) + f(T) * Math.exp(-s * T);
  for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * f(i * h) * Math.exp(-s * i * h);
  return (sum * h) / 3;
}

describe('Inverse Laplace by partial fractions', () => {
  it('distinct real poles: (s + 3) / (s(s + 1)(s + 2))', () => {
    const r = run('1 3', '0, -1, -2');
    expect(r.terms.map((t) => [t.pole.re, t.a])).toEqual([
      [0, 1.5],
      [-1, -2],
      [-2, 0.5],
    ]);
    expect(r.fText).toBe('F(s) = (s + 3) / s(s + 1)(s + 2)');
    expect(r.ftText).toBe('1.5 − 2e^(−t) + 0.5e^(−2t)');
    expect(r.answer).toBe('f(t) = 1.5 − 2e^(−t) + 0.5e^(−2t) for t ≥ 0.');
    expect(r.terms[1]!.fraction).toBe('−2 / (s + 1)');
    expect(r.initial).toBe(0);
    expect(r.final).toBe(1.5);
    expect(r.finalNote).toBe('Final value: lim sF(s) as s → 0 = 1.5, from the pole at s = 0.');
    expect(r.stable).toBe('marginal');
  });

  it('a repeated pole: 1 / ((s + 1)²(s + 2))', () => {
    const r = run('1', '-1, -1, -2');
    expect(r.terms.map((t) => [t.pole.re, t.power, t.a])).toEqual([
      [-1, 1, -1],
      [-1, 2, 1],
      [-2, 1, 1],
    ]);
    expect(r.terms[1]!.fraction).toBe('1 / (s + 1)²');
    expect(r.ftText).toBe('−e^(−t) + t·e^(−t) + e^(−2t)');
    expect(r.final).toBe(0);
    expect(r.finalNote).toBe('Final value: lim sF(s) as s → 0 = 0, since every pole is in the left half-plane.');
    expect(r.stable).toBe('stable');
  });

  it('a complex pair: (s + 3) / (s(s² + 2s + 5)), the conjugate written or not', () => {
    const r = run('1 3', '0, -1±2j');
    expect(r.terms[1]).toMatchObject({ kind: 'pair', a: -0.6, b: -0.2, sinCoef: 0.2 });
    expect(r.terms[1]!.fraction).toBe('(−0.6s − 0.2) / (s² + 2s + 5)');
    expect(r.ftText).toBe('0.6 + e^(−t)(−0.6 cos 2t + 0.2 sin 2t)');
    expect(r.fText).toBe('F(s) = (s + 3) / s(s² + 2s + 5)');
    expect(run('1 3', '0, -1+2j, -1-2j').ftText).toBe(r.ftText);
    expect(run('1 3', '0, -1-2i').ftText).toBe(r.ftText);
  });

  it('textbook pairs: 1/(s² + 1) is sin t, s/(s² + 4) is cos 2t, 2/s³ is t²', () => {
    expect(run('1', 'j').ftText).toBe('sin t');
    expect(run('1', '±j').stable).toBe('marginal');
    expect(run('1 0', '2j').ftText).toBe('cos 2t');
    expect(run('2', '0, 0, 0').ftText).toBe('t²');
    expect(run('2', '0, 0, 0').finalNote).toBe('The final value theorem does not apply: a repeated pole at s = 0 makes f(t) grow like t.');
    expect(run('1', '2j').finalNote).toBe('The final value theorem does not apply: poles on the imaginary axis make f(t) oscillate for ever.');
    const u = run('1', '1, -2');
    expect(u.ftText).toBe('0.3333e^(t) − 0.3333e^(−2t)');
    expect(u.stable).toBe('unstable');
    expect(u.final).toBeNull();
    expect(u.finalNote).toBe('The final value theorem does not apply: a pole in the right half-plane makes f(t) grow without limit.');
  });

  it('initial value: the leading numerator coefficient when the degrees differ by one', () => {
    const r = run('2 5', '-1, -3');
    expect(r.initial).toBe(2);
    expect(laplaceAt(r.terms, 0)).toBeCloseTo(2, 10);
    expect(run('1 3', '0, -1, -2').initial).toBe(0);
  });

  it('the fractions add back to F(s), and f(t) transforms back to F(s) (independent checks)', () => {
    const cases: [string, string][] = [
      ['1 3', '0, -1, -2'],
      ['1', '-1, -1, -2'],
      ['1 3', '0, -1±2j'],
      ['2 1 4', '-1, -2, -0.5±1.5j'],
      ['3 0 -1', '-1, -1, -1, -4'],
      ['1 2', '-2±1j, -1±3j'],
      ['5', '-3'],
    ];
    for (const [n, p] of cases) {
      const r = run(n, p);
      const { num, poles } = r.input;
      for (const s of [0.7, 1.9, 4.3]) {
        let sum = 0;
        for (const t of r.terms) {
          if (t.kind === 'real') sum += t.a / (s - t.pole.re) ** t.power;
          else sum += (t.a * s + t.b!) / ((s - t.pole.re) ** 2 + t.pole.im ** 2);
        }
        expect(sum).toBeCloseTo(fOf(num, poles, s), 9);
        expect(laplaceNumeric((t) => laplaceAt(r.terms, t), s)).toBeCloseTo(fOf(num, poles, s), 5);
      }
    }
  });

  it('every error message', () => {
    const err = (n: string, p: string) => parseLaplace(n, p).error;
    expect(err(' ', '-1')).toBe('Type the numerator coefficients from the highest power down, such as 1 3 for s + 3.');
    expect(err('1 x', '-1')).toBe('"x" is not a number. Type the numerator as coefficients, such as 1 3 for s + 3.');
    expect(err('2000', '-1')).toBe('Numerator coefficients must be between −1000 and 1000.');
    expect(err('0 0', '-1')).toBe('The numerator cannot be 0.');
    expect(err('1', ' ')).toBe('Type the poles, the roots of the denominator, such as 0, −1, −2 or −1±2j.');
    expect(err('1', '-1, abc')).toBe('"abc" is not a pole. Write real poles such as −2, and complex poles such as −1±2j.');
    expect(err('1', '-25')).toBe('Keep the real and imaginary parts of each pole between −20 and 20.');
    expect(err('1', '-1±2j, -2±1j, -3±1j, -4')).toBe('Use at most 6 poles (a complex pair counts as 2).');
    expect(err('1', '-1, -1, -1, -1')).toBe('A real pole can repeat at most 3 times.');
    expect(err('1 2', '-1')).toBe('The numerator (degree 1) must have a lower degree than the denominator (degree 1). Divide first, or add a pole.');
    expect(err('0 1 2', '-1, -2')).toBeUndefined();
    expect(err('1', '−1, −2')).toBeUndefined();
  });
});
