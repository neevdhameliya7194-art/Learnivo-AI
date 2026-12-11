import { describe, expect, it } from 'vitest';
import { parseLinRec, showLinRec, solveLinRec } from '../src/linrec';

const run = (...a: Parameters<typeof parseLinRec>) => {
  const p = parseLinRec(...a);
  if (!p.values) throw new Error(p.error);
  return solveLinRec(p.values);
};

describe('Linear homogeneous recurrences', () => {
  it('Fibonacci: roots (1 ± √5)/2 and Binet’s formula', () => {
    const r = run('1', '1', '0', '1', '10');
    expect(r.kind).toBe('distinct');
    expect(r.roots[0]).toBeCloseTo((1 + Math.sqrt(5)) / 2, 12);
    expect(r.A).toBeCloseTo(1 / Math.sqrt(5), 12);
    expect(r.B).toBeCloseTo(-1 / Math.sqrt(5), 12);
    expect(r.terms).toEqual([0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55]);
    expect(r.lines[0]).toBe('Characteristic equation: try aₙ = rⁿ, divide by rⁿ⁻², and get r² − r − 1 = 0.');
    expect(r.lines[1]).toBe('Discriminant c1² + 4c2 = 5 > 0, so two distinct real roots (1 ± √5)/2: r1 = 1.618, r2 = −0.618.');
    expect(r.answer).toBe('aₙ = 0.4472·1.618ⁿ − 0.4472·(−0.618)ⁿ; a₁₀ = 55');
  });

  it('a repeated root: aₙ = 4aₙ₋₁ − 4aₙ₋₂ gives (1 + 2n)·2ⁿ', () => {
    const r = run('4', '-4', '1', '6', '5');
    expect(r.kind).toBe('repeated');
    expect(r.A).toBeCloseTo(1, 12);
    expect(r.B).toBeCloseTo(2, 12);
    expect(r.terms).toEqual([1, 6, 20, 56, 144, 352]);
    expect(r.answer).toBe('aₙ = (1 + 2n)·2ⁿ; a₅ = 352');
  });

  it('complex roots: aₙ = −aₙ₋₂ repeats every 4 terms', () => {
    const r = run('0', '−1', '1', '2', '8');
    expect(r.kind).toBe('complex');
    expect(r.rho).toBeCloseTo(1, 12);
    expect((r.theta! * 180) / Math.PI).toBeCloseTo(90, 9);
    expect(r.terms).toEqual([1, 2, -1, -2, 1, 2, -1, -2, 1]);
    expect(r.answer).toBe('aₙ = (1·cos 90°n + 2·sin 90°n); a₈ = 1');
  });

  it('the closed form matches the recurrence on random inputs in all three cases', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const seen = new Set<string>();
    for (let t = 0; t < 400; t++) {
      const c1 = Math.round((rnd() * 8 - 4) * 2) / 2;
      let c2 = Math.round((rnd() * 8 - 4) * 2) / 2;
      if (c2 === 0) c2 = 1;
      if (t % 10 === 0) c2 = -(c1 * c1) / 4 || -1;
      const a0 = Math.round(rnd() * 10 - 5);
      const a1 = Math.round(rnd() * 10 - 5);
      const r = solveLinRec({ c1, c2, a0, a1, n: 12 });
      seen.add(r.kind);
      r.terms.forEach((x, k) => expect(r.closed[k]!).toBeCloseTo(x, Math.abs(x) > 1e4 ? -2 : 6));
    }
    expect([...seen].sort()).toEqual(['complex', 'distinct', 'repeated']);
  });

  it('formats numbers', () => {
    expect(showLinRec(102334155)).toBe('102,334,155');
    expect(showLinRec(-0.61803)).toBe('−0.618');
    expect(showLinRec(1.2089e24)).toBe('1.209 × 10²⁴');
    expect(showLinRec(2.5e-7)).toBe('2.5 × 10⁻⁷');
  });

  it('clear mistakes', () => {
    expect(parseLinRec('', '1', '0', '1', '5').error).toBe('Type c1.');
    expect(parseLinRec('1', 'x', '0', '1', '5').error).toBe('c2: "x" is not a number.');
    expect(parseLinRec('1', '0', '0', '1', '5').error).toBe('c2 must not be 0: then the recurrence is first order and aₙ = a0·c1ⁿ.');
    expect(parseLinRec('1', '1', '2000', '1', '5').error).toBe('a0 must be between −1000 and 1000.');
    expect(parseLinRec('1', '1', '0', '', '5').error).toBe('Type a1.');
    expect(parseLinRec('1', '1', '0', '1', '41').error).toBe('List the terms up to n = 1 to 40 (a whole number).');
    expect(parseLinRec('1', '1', '0', '1', '0').error).toBe('List the terms up to n = 1 to 40 (a whole number).');
  });
});
