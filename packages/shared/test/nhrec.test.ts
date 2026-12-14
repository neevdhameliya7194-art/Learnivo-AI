import { describe, expect, it } from 'vitest';
import { parseNhForcing, parseNhRec, solveNhRec } from '../src/nhrec';

const run = (c1: string, c2: string, f: string, a0: string, a1: string, n = '8') => {
  const p = parseNhRec(c1, c2, f, a0, a1, n);
  if (!p.values) throw new Error(p.error);
  return solveNhRec(p.values);
};

describe('non-homogeneous linear recurrences', () => {
  it('Rosen’s example aₙ = 5aₙ₋₁ − 6aₙ₋₂ + 7ⁿ: the particular solution is 49/20 · 7ⁿ', () => {
    const r = run('5', '-6', '7^n', '1', '2');
    expect(r.characteristic).toBe('r² − 5r + 6 = 0');
    expect(r.roots).toEqual([2, 3]);
    expect(r.homogeneous).toBe('A·2ⁿ + B·3ⁿ');
    expect(r.trial).toBe('P·7ⁿ');
    expect(r.unknowns[0]!.value).toBeCloseTo(49 / 20, 12);
    expect(r.closedForm).toBe('10.8·2ⁿ − 12.25·3ⁿ + 2.45·7ⁿ');
    expect(r.terms).toEqual([1, 2, 53, 596, 5063, 38546, 280001, 1992272, 14046155]);
    expect(r.answer).toBe('aₙ = 10.8·2ⁿ − 12.25·3ⁿ + 2.45·7ⁿ; a₈ = 14,046,155. Roots 2 and 3.');
  });

  it('a term of f(n) that is already a root gets an extra n (or n² for a double root)', () => {
    const once = run('5', '-6', '2^n', '1', '0');
    expect(once.trial).toBe('Pn·2ⁿ');
    expect(once.trialNote).toBe('2 is a root, so the 2ⁿ trial is multiplied by n.');
    expect(once.particular).toBe('−2n·2ⁿ');
    expect(once.closedForm).toBe('−2ⁿ + 2·3ⁿ − 2n·2ⁿ');
    const twice = run('6', '-9', '3^n', '1', '1');
    expect(twice.repeated).toBe(true);
    expect(twice.homogeneous).toBe('A·3ⁿ + Bn·3ⁿ');
    expect(twice.trial).toBe('Pn²·3ⁿ');
    expect(twice.trialNote).toBe('3 is a root twice, so the 3ⁿ trial is multiplied by n².');
    expect(twice.particular).toBe('0.5n²·3ⁿ');
  });

  it('a constant f(n) with 1 as a double root: the triangular numbers', () => {
    const r = run('2', '-1', '1', '0', '1');
    expect(r.homogeneous).toBe('A + Bn');
    expect(r.trial).toBe('Pn²');
    expect(r.closedForm).toBe('0.5n + 0.5n²');
    expect(r.terms).toEqual([0, 1, 3, 6, 10, 15, 21, 28, 36]);
    expect(r.answer).toBe('aₙ = 0.5n + 0.5n²; a₈ = 36. Repeated root 1.');
  });

  it('a polynomial and an exponential together, and the homogeneous case', () => {
    const r = run('1', '2', '3·2^n - n^2 + 4', '2', '5');
    expect(r.fText).toBe('3·2ⁿ − n² + 4');
    expect(r.trial).toBe('Pn² + Qn + R + Sn·2ⁿ');
    expect(r.particular).toBe('0.5n² + 2.5n + 2 + 2n·2ⁿ');
    expect(r.terms[8]).toBe(3810);
    const h = run('3', '4', '0', '1', '1');
    expect(h.trial).toBe('0');
    expect(h.trialNote).toBe('f(n) = 0, so there is no particular solution to find.');
    expect(h.closedForm).toBe('0.6·(−1)ⁿ + 0.4·4ⁿ');
  });

  it('the closed form matches the recurrence on 300 random inputs, and the particular part satisfies it alone', () => {
    let seed = 11;
    const rnd = (lo: number, hi: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return lo + Math.floor((seed / 2147483648) * (hi - lo + 1));
    };
    let checked = 0;
    for (let t = 0; t < 300; t++) {
      // Integer roots p and q make c1 = p + q and c2 = −pq, often equal to a base of f(n) or to 1.
      const p = rnd(-3, 4) || 1;
      const q = rnd(-3, 4) || 2;
      const f = [rnd(-3, 3) ? `${rnd(1, 4)}·${rnd(-3, 4) || 5}^n` : '', rnd(-1, 1) ? `${rnd(1, 3)}n` : '', `${rnd(-4, 4)}`].filter(Boolean).join(' + ');
      const parsed = parseNhRec(String(p + q), String(-p * q), f, String(rnd(-5, 5)), String(rnd(-5, 5)), '10');
      expect(parsed.error, `${p} ${q} ${f}`).toBeUndefined();
      const r = solveNhRec(parsed.values!);
      const v = parsed.values!;
      const fn = (k: number) => v.poly[0] + v.poly[1] * k + v.poly[2] * k * k + v.exps.reduce((s, e) => s + e.coef * e.base ** k, 0);
      for (let k = 0; k <= 10; k++) expect(Math.abs(r.closed[k]! - r.terms[k]!), `${p} ${q} ${f} k=${k}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(r.terms[k]!)));
      for (let k = 2; k <= 10; k++) {
        const lhs = r.partPart[k]! - v.c1 * r.partPart[k - 1]! - v.c2 * r.partPart[k - 2]!;
        expect(Math.abs(lhs - fn(k)), `${p} ${q} ${f}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(fn(k))));
        const hom = r.homPart[k]! - v.c1 * r.homPart[k - 1]! - v.c2 * r.homPart[k - 2]!;
        expect(Math.abs(hom)).toBeLessThan(1e-6 * Math.max(1, Math.abs(r.homPart[k]!)));
      }
      checked++;
    }
    expect(checked).toBe(300);
  });

  it('reads f(n) in several spellings', () => {
    expect(parseNhForcing('3*(-2)^n - 5n')).toEqual({ poly: [0, -5, 0], exps: [{ base: -2, coef: 3 }] });
    expect(parseNhForcing('2ⁿ + n² − 1')).toEqual({ poly: [-1, 0, 1], exps: [{ base: 2, coef: 1 }] });
    expect(parseNhForcing('4·1^n + 2^n - 2^n')).toEqual({ poly: [4, 0, 0], exps: [] });
  });

  it('gives a friendly message for every mistake', () => {
    const e = (c1: string, c2: string, f: string, a0 = '0', a1 = '1', n = '5') => parseNhRec(c1, c2, f, a0, a1, n).error;
    expect(e('', '1', '1')).toBe('Type c1.');
    expect(e('1', 'x', '1')).toBe('c2: "x" is not a number.');
    expect(e('1', '2000', '1')).toBe('c2 must be between −1000 and 1000.');
    expect(e('1', '0', '1')).toBe('c2 must not be 0: this lab solves second-order recurrences.');
    expect(e('1', '-1', '1')).toBe('The characteristic roots are complex (c1² + 4·c2 < 0). This lab needs real roots; the homogeneous recurrence lab handles complex roots.');
    expect(e('1', '1', '')).toBe('Type f(n), such as 3·2^n or n + 1. Use 0 for a homogeneous recurrence.');
    expect(e('1', '1', '2^')).toBe('"2^" is not a term f(n) can have. Write terms like 5, 2n, n^2 or 3·2^n.');
    expect(e('1', '1', 'n^3')).toBe('The polynomial part of f(n) can go up to n^2.');
    expect(e('1', '1', '0^n')).toBe('0^n is not allowed as a term of f(n).');
    expect(e('1', '1', '11^n')).toBe('Use bases s between −10 and 10 in s^n.');
    expect(e('1', '1', '2000n')).toBe('Keep the numbers in f(n) between −1000 and 1000.');
    expect(e('1', '1', '2^n+3^n+4^n')).toBe('Use at most two different bases s in f(n).');
    expect(e('1', '1', '1', '0', '1', '1')).toBe('List the terms up to n = 2 to 20 (a whole number).');
  });
});
