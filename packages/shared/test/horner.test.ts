import { describe, expect, it } from 'vitest';
import { HORNER_LIMITS, hornerPoly, hornerShow, parseHorner, solveHorner } from '../src/horner';
import { practiceSet } from '../src/labPractice';

const run = (coefficients: string, x: string) => {
  const p = parseHorner(coefficients, x);
  if (!p.values) throw new Error(p.error);
  return solveHorner(p.values);
};

describe('Synthetic division: Horner’s rule', () => {
  it('2x³ − 6x² + 2x − 1 at x = 3 gives 5 (the usual textbook example)', () => {
    const r = run('2 -6 2 -1', '3');
    expect(r.degree).toBe(3);
    expect(r.products).toEqual([6, 0, 6]);
    expect(r.bottom).toEqual([2, 0, 2, 5]);
    expect(r.quotient).toEqual([2, 0, 2]);
    expect(r.value).toBe(5);
    expect(r.isRoot).toBe(false);
    expect(r.multiplications).toBe(3);
    expect(r.naive).toBe(6);
    expect(r.answer).toBe('p(3) = 5 for p(x) = 2x³ − 6x² + 2x − 1. Dividing by (x − 3) gives the quotient 2x² + 2 and the remainder 5. Horner’s rule used 3 multiplications; building each power separately needs 6.');
    expect(r.steps).toEqual(['Bring down the first coefficient: 2.', '2 × 3 = 6; −6 + 6 = 0.', '0 × 3 = 0; 2 + 0 = 2.', '2 × 3 = 6; −1 + 6 = 5.', 'The last number, 5, is p(3) and the remainder; the numbers before it are the quotient 2x² + 2.']);
  });

  it('a root gives remainder 0 and a factor', () => {
    const r = run('1 -6 11 -6', '2');
    expect(r.isRoot).toBe(true);
    expect(r.quotient).toEqual([1, -4, 3]);
    expect(r.answer).toBe('p(2) = 0 for p(x) = x³ − 6x² + 11x − 6, so 2 is a root and (x − 2) is a factor: the quotient is x² − 4x + 3 with no remainder. Horner’s rule used 3 multiplications; building each power separately needs 6.');
    const neg = run('1 0 0 0 −1', '−1');
    expect(neg.divisor).toBe('(x + 1)');
    expect(neg.quotientText).toBe('x³ − x² + x − 1');
    expect(neg.steps[1]).toBe('1 × (−1) = −1; 0 + (−1) = −1.');
    expect(neg.answer).toContain('so −1 is a root and (x + 1) is a factor');
  });

  it('decimals, x = 0 and degree 1', () => {
    const half = run('4 0 -3 2 0 5', '0.5');
    expect(half.value).toBe(5.25);
    expect(half.bottom).toEqual([4, 2, -2, 1, 0.5, 5.25]);
    expect(half.answer).toBe('p(0.5) = 5.25 for p(x) = 4x⁵ − 3x³ + 2x² + 5. Dividing by (x − 0.5) gives the quotient 4x⁴ + 2x³ − 2x² + x + 0.5 and the remainder 5.25. Horner’s rule used 5 multiplications; building each power separately needs 15.');
    expect(run('2 3 -4', '0').answer).toBe('p(0) = −4 for p(x) = 2x² + 3x − 4. Dividing by x gives the quotient 2x + 3 and the remainder −4. Horner’s rule used 2 multiplications; building each power separately needs 3.');
    expect(run('3 -2', '4').answer).toBe('p(4) = 10 for p(x) = 3x − 2. Dividing by (x − 4) gives the quotient 3 and the remainder 10. Horner’s rule used 1 multiplication.');
    // 0.1 × 3 is 0.30000000000000004 in floating point.
    expect(run('0.1 0.2', '3').products).toEqual([0.3]);
  });

  it('display helpers', () => {
    expect(hornerShow(-2)).toBe('−2');
    expect(hornerShow(1234567)).toBe('1234567');
    expect(hornerShow(1 / 3)).toBe('0.3333');
    expect(hornerPoly([1, 0, -1])).toBe('x² − 1');
    expect(hornerPoly([-1, 1])).toBe('−x + 1');
    expect(hornerPoly([0, 0])).toBe('0');
    expect(hornerPoly([2.5, -1, 0])).toBe('2.5x² − x');
  });

  it('agrees with direct evaluation and with multiplying the quotient back, on random integer polynomials', () => {
    let seed = 2024;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let trial = 0; trial < 500; trial++) {
      const n = 1 + Math.floor(rnd() * 5);
      const coefficients = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? 1 + Math.floor(rnd() * 9) : Math.floor(rnd() * 19) - 9));
      const c = Math.floor(rnd() * 21) - 10;
      const r = solveHorner({ coefficients, c });
      const direct = coefficients.reduce((s, a, i) => s + a * c ** (n - i), 0);
      expect(r.value).toBe(direct);
      // (x − c) × quotient + remainder gives the polynomial back.
      const back = Array.from({ length: n + 1 }, (_, i) => (i < n ? r.quotient[i]! : 0) - (i > 0 ? c * r.quotient[i - 1]! : 0));
      back[n] = back[n]! + r.value;
      expect(back).toEqual(coefficients);
      expect(r.multiplications).toBe(n);
      expect(r.naive).toBe((n * (n + 1)) / 2);
    }
  });

  it('explains every mistake', () => {
    const L = HORNER_LIMITS;
    const count = `Type ${L.minCoefficients} to ${L.maxCoefficients} coefficients from the highest power down to the constant, such as 2 −6 2 −1. Type 0 for a missing power.`;
    expect(count).toBe('Type 2 to 6 coefficients from the highest power down to the constant, such as 2 −6 2 −1. Type 0 for a missing power.');
    expect(parseHorner('5', '1').error).toBe(count);
    expect(parseHorner('', '1').error).toBe(count);
    expect(parseHorner('1 2 3 4 5 6 7', '1').error).toBe(count);
    expect(parseHorner('1 2x 3', '1').error).toBe('"2x" is not a number. Use coefficients such as 2, −6 or 0.5.');
    expect(parseHorner('1 100 3', '1').error).toBe('Keep every coefficient between −99 and 99.');
    expect(parseHorner('0 2 3', '1').error).toBe('The first coefficient belongs to the highest power, so it cannot be 0.');
    expect(parseHorner('1 2 3', '').error).toBe('Type the value of x as a number between −10 and 10, such as 3 or −0.5.');
    expect(parseHorner('1 2 3', '11').error).toBe('Type the value of x as a number between −10 and 10, such as 3 or −0.5.');
    expect(parseHorner('1 2 3', 'two').error).toBe('Type the value of x as a number between −10 and 10, such as 3 or −0.5.');
    expect(parseHorner(' 1, -2; 0.5 ', ' −0.5 ').values).toEqual({ coefficients: [1, -2, 0.5], c: -0.5 });
    expect(Object.is(parseHorner('1 -0', '-0').values!.c, 0)).toBe(true);
  });

  it('practice questions are answerable and repeatable', () => {
    const a = practiceSet(5, 30, ['horner']);
    const b = practiceSet(5, 30, ['horner']);
    expect(a.map((q) => q.answer)).toEqual(b.map((q) => q.answer));
    // The value question names its own x, so that part is left out when counting the kinds of question.
    expect(new Set(a.map((q) => q.ask.replace(/p\(.*\)/, 'p'))).size).toBe(3);
    for (const q of a) {
      expect(q.kind).toBe('number');
      expect(Number.isInteger(Number(q.answer))).toBe(true);
      expect(q.working.length).toBeGreaterThan(0);
    }
  });
});
