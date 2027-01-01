import { describe, expect, it } from 'vitest';
import { CARDANO_EXAMPLES, cardanoText, parseCardano, solveCardano } from '../src/cardano';

const run = (a: number, b: number, c: number, d: number) => solveCardano({ a, b, c, d });

describe('Cardano’s formula', () => {
  it('x³ + 6x = 20, the example in Cardano’s own book: x = 2', () => {
    const r = run(1, 0, 6, -20);
    expect(r.R).toBeCloseTo(108, 9);
    expect(r.real[0]).toBeCloseTo(2, 12);
    expect(r.answer).toBe('One real root: x = 2. The other two are −1 ± 3i.');
  });

  it('three real roots and repeated roots', () => {
    expect(run(1, -6, 11, -6).answer).toBe('Three real roots: x = 1, 2 and 3.');
    expect(run(1, 0, -3, 2).answer).toBe('x = 1 counts twice, and x = −2 once.');
    expect(run(1, 0, -3, -2).answer).toBe('x = −1 counts twice, and x = 2 once.');
    expect(run(1, -6, 12, -8).answer).toBe('x = 2, three times over.');
    expect(run(1, 0, 0, 0).answer).toBe('x = 0, three times over.');
    expect(run(1, 0, 1, 0).answer).toBe('One real root: x = 0. The other two are ± 1i.');
  });

  it('casus irreducibilis: x³ − 15x − 4 = 0 has the root 4', () => {
    const r = run(1, 0, -15, -4);
    expect(r.kind).toBe('three');
    expect(r.real[2]).toBeCloseTo(4, 12);
    expect(r.real[0]).toBeCloseTo(-2 - Math.sqrt(3), 12);
  });

  it('random cubics: the roots rebuild every coefficient, and R agrees with p and q', () => {
    let seed = 77;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const int = () => Math.floor(rnd() * 41) - 20;
    for (let t = 0; t < 600; t++) {
      const [a, b, c, d] = [int() || 1, int(), int(), int()];
      const r = run(a, b, c, d);
      const [sum, two, prod] = r.pair
        ? [r.real[0]! + 2 * r.pair.re, 2 * r.real[0]! * r.pair.re + r.pair.re ** 2 + r.pair.im ** 2, r.real[0]! * (r.pair.re ** 2 + r.pair.im ** 2)]
        : [r.real[0]! + r.real[1]! + r.real[2]!, r.real[0]! * r.real[1]! + r.real[0]! * r.real[2]! + r.real[1]! * r.real[2]!, r.real[0]! * r.real[1]! * r.real[2]!];
      expect(-a * sum).toBeCloseTo(b, 5);
      expect(a * two).toBeCloseTo(c, 5);
      expect(-a * prod).toBeCloseTo(d, 5);
      const R = (r.q / 2) ** 2 + (r.p / 3) ** 3;
      expect(Math.abs(r.R - R)).toBeLessThan(1e-9 * Math.max(1, (r.q / 2) ** 2, Math.abs(r.p / 3) ** 3));
    }
  });

  it('text and clear mistakes', () => {
    expect(cardanoText({ a: 1, b: -6, c: 11, d: -6 })).toBe('x³ − 6x² + 11x − 6');
    expect(cardanoText({ a: -2, b: 0, c: -1, d: 1 })).toBe('−2x³ − x + 1');
    expect(run(2, 0, 6, 1).steps[0]).toBe('Divide by 2. There is no x² term, so t = x.');
    const bad = (t: object) => parseCardano({ ...CARDANO_EXAMPLES[0]!, ...t }).error;
    expect(bad({ b: '1.5' })).toBe('b is a whole number from −100 to 100.');
    expect(bad({ d: '101' })).toBe('d is a whole number from −100 to 100.');
    expect(bad({ a: '0' })).toBe('a cannot be 0: without x³ the equation is not a cubic.');
    expect(parseCardano({ a: '1', b: '−6', c: '-0', d: '1' }).values).toEqual({ a: 1, b: -6, c: 0, d: 1 });
  });
});
