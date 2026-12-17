import { describe, expect, it } from 'vitest';
import { genBinom, genBrute, parseGenFunc, solveGenFunc, type GenFactor } from '../src/genfunc';

const run = (factors: string, n: string) => {
  const p = parseGenFunc(factors, n);
  if (!p.values) throw new Error(p.error);
  return solveGenFunc(p.values);
};

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Generating functions', () => {
  it('three variables from 0 to 3 adding to 6: 10 solutions, matching inclusion–exclusion', () => {
    const r = run('0..3\n0..3\n0..3', '6');
    expect(r.count).toBe(10);
    expect(r.coeffs).toEqual([1, 3, 6, 10, 12, 12, 10]);
    expect(r.factors[0]!.series).toBe('1 + x + x² + x³');
    expect(r.factors[0]!.closed).toBe('(1 − x⁴)/(1 − x)');
    expect(r.factors[0]!.meaning).toBe('0 to 3');
    expect(r.ie).toEqual({ value: 10, text: 'Start with C(6 + 2, 2) = 28 solutions with no upper limits, then remove those that break a limit (inclusion–exclusion): 28 − 18 = 10.' });
    expect(r.answer).toBe('There are 10 solutions: the coefficient of x⁶ in the product of the 3 factors is 10.');
  });

  it('coins of 1, 2 and 5 making 10, and the partial products', () => {
    const r = run('0..\n0.. step 2\n0.. step 5', '10');
    expect(r.count).toBe(10);
    expect(r.factors[1]!.series).toBe('1 + x² + x⁴ + …');
    expect(r.factors[1]!.closed).toBe('1/(1 − x²)');
    expect(r.factors[2]!.meaning).toBe('at least 0, in steps of 5');
    expect(r.partial[0]).toEqual(new Array(11).fill(1));
    expect(r.partial[1]![10]).toBe(6);
    expect(r.ie).toBeNull();
  });

  it('at least one each, three dice, lists and a single value', () => {
    const a = run('1..\n1..\n1..\n1..', '10');
    expect(a.count).toBe(84);
    expect(a.factors[0]!.closed).toBe('x/(1 − x)');
    expect(a.ie!.text).toBe('Subtract the lower limits: n′ = 6. With no upper limits it is stars and bars: C(6 + 3, 3) = 84.');
    const d = run('1..6\n1..6\n1..6', '10');
    expect(d.count).toBe(27);
    expect(d.factors[0]!.closed).toBe('x(1 − x⁶)/(1 − x)');
    expect(d.factors[0]!.series).toBe('x + x² + x³ + … + x⁶');
    expect(d.ie!.value).toBe(27);
    const l = run('0,2,4,6\n1,3,5\n0..2', '7');
    expect(l.count).toBe(genBrute(l.input));
    expect(l.factors[0]!.closed).toBe('the polynomial itself');
    expect(l.factors[1]!.meaning).toBe('one of 1, 3, 5');
    const one = run('4..4\n0..', '4');
    expect(one.count).toBe(1);
    expect(one.factors[0]!.closed).toBe('x⁴');
    expect(one.factors[0]!.meaning).toBe('exactly 4');
    expect(one.answer).toBe('There is 1 solution: the coefficient of x⁴ in the product of the 2 factors is 1.');
    const none = run('5..\n5..', '6');
    expect(none.count).toBe(0);
    expect(none.ie!.text).toBe('The lower limits already add up to more than 6, so the count is 0.');
  });

  it('binomial theorem: (1 + x)ᵏ gives C(k, n)', () => {
    for (let k = 1; k <= 8; k++)
      for (let n = 0; n <= 9; n++) expect(run(Array(k).fill('0..1').join('\n'), String(n)).count).toBe(genBinom(k, n));
  });

  it('400 random problems agree with brute force, and with inclusion–exclusion when it applies', () => {
    const r = seeded(11);
    const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
    for (let t = 0; t < 400; t++) {
      const k = int(1, 5);
      const n = int(0, 24);
      const factors: GenFactor[] = Array.from({ length: k }, () => {
        const kind = int(0, 3);
        if (kind === 0) {
          const vs = [...new Set(Array.from({ length: int(1, 4) }, () => int(0, 12)))].sort((a, b) => a - b);
          return { kind: 'list', values: vs };
        }
        const lo = int(0, 4);
        const step = kind === 1 ? int(1, 4) : 1;
        const hi = r() < 0.3 ? null : lo + int(0, 9);
        return { kind: 'range', lo, hi, step };
      });
      const res = solveGenFunc({ factors, n });
      expect(res.count).toBe(genBrute({ factors, n }));
      expect(res.coeffs.length).toBe(n + 1);
      if (res.ie) expect(res.ie.value).toBe(res.count);
      if (factors.every((f) => f.kind === 'range' && f.step === 1)) expect(res.ie).not.toBeNull();
    }
  });

  it('reports every mistake', () => {
    expect(parseGenFunc('  \n ', '3').error).toBe('Type at least one variable: one line each, such as 0..3.');
    expect(parseGenFunc(Array(9).fill('0..1').join('\n'), '3').error).toBe('Use at most 8 variables (one line each).');
    expect(parseGenFunc('0..3\nabc', '3').error).toBe('Line 2: write a range such as 0..3, 2.. (no upper limit), 0.. step 5, or a list such as 0,2,4.');
    expect(parseGenFunc('0..300', '3').error).toBe('Line 1: use whole numbers from 0 to 200.');
    expect(parseGenFunc('1,500', '3').error).toBe('Line 1: use whole numbers from 0 to 200.');
    expect(parseGenFunc('0.. step 0', '3').error).toBe('Line 1: the step must be at least 1.');
    expect(parseGenFunc('5..2', '3').error).toBe('Line 1: the lower limit 5 is above the upper limit 2.');
    expect(parseGenFunc('1,2,1', '3').error).toBe('Line 1: the list repeats 1.');
    expect(parseGenFunc('0..3', '-1').error).toBe('The total n must be a whole number from 0 to 200.');
    expect(parseGenFunc('0..3', '201').error).toBe('The total n must be a whole number from 0 to 200.');
    expect(parseGenFunc('0 .. 3\n 2 ..  step 2 \n1, 3', '4').values).toEqual({
      n: 4,
      factors: [
        { kind: 'range', lo: 0, hi: 3, step: 1 },
        { kind: 'range', lo: 2, hi: null, step: 2 },
        { kind: 'list', values: [1, 3] },
      ],
    });
  });

  it('handles the largest problem quickly', () => {
    const r = run(Array(8).fill('0..').join('\n'), '200');
    expect(r.count).toBe(genBinom(207, 7));
  });
});
