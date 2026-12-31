import { describe, expect, it } from 'vitest';
import { parseResNum, RESNUM_EXAMPLES, solveResNum, type ResNumOp } from '../src/resnum';

const run = (...a: Parameters<typeof parseResNum>) => {
  const p = parseResNum(...a);
  if (!p.values) throw new Error(p.error);
  return solveResNum(p.values);
};

describe('Residue number system', () => {
  it('Sun Tzu: remainders 2, 3, 2 by 3, 5, 7 give 23', () => {
    const r = run('3 5 7', '23', '0', '+');
    expect(r.channels.map((c) => c.rc)).toEqual([2, 3, 2]);
    expect(r.channels.map((c) => [c.part, c.inverse])).toEqual([[35, 2], [21, 1], [15, 1]]);
    expect(r.sum).toBe(140 + 63 + 30);
    expect(r.back).toBe(23);
  });

  it('every pair in a small range, all three operations, against ordinary arithmetic', () => {
    for (const op of ['+', '−', '×'] as ResNumOp[])
      for (let a = 0; a < 60; a++)
        for (let b = 0; b < 60; b++) {
          const r = solveResNum({ moduli: [3, 4, 5], a, b, op });
          const exact = op === '+' ? a + b : op === '−' ? a - b : a * b;
          expect(r.back).toBe(((exact % 60) + 60) % 60);
          expect(r.fits).toBe(exact >= 0 && exact < 60);
          expect(r.back === exact).toBe(r.fits);
        }
  });

  it('the largest range stays exact', () => {
    const top = 64 * 63 * 61 * 59 * 55 - 1;
    const r = run('64 63 61 59 55', String(top), '0', '+');
    expect(r.range).toBe(top + 1);
    expect(r.back).toBe(top);
    expect(Number.isSafeInteger(r.sum)).toBe(true);
    // A product far beyond the range still has the right remainders.
    const p = run('64 63 61 59 55', String(top), String(top), '×');
    expect(p.back).toBe(1);
    expect(p.fits).toBe(false);
  });

  it('says when the result does not fit', () => {
    const e = RESNUM_EXAMPLES[2]!;
    expect(run(e.moduli, e.a, e.b, e.op).answer).toBe('Wrong answer: 11 × 13 = 143 is outside 0 to 104, so the remainders (2, 3, 3) read back as 38.');
    expect(run('3 5 7', '2', '5', '−').answer).toBe('Wrong answer: 2 − 5 = −3 is outside 0 to 104, so the remainders (0, 2, 4) read back as 102.');
  });

  it('clear mistakes', () => {
    expect(parseResNum('3', '1', '1', '+').error).toBe('Type 2 to 5 moduli, such as 3 5 7.');
    expect(parseResNum('3 99', '1', '1', '+').error).toBe('Each modulus is a whole number from 2 to 64.');
    expect(parseResNum('4 5 6', '1', '1', '+').error).toBe('4 and 6 share the factor 2. No two moduli may have a common factor.');
    expect(parseResNum('3 5 7', '105', '1', '+').error).toBe('A is a whole number from 0 to 104, the range of these moduli.');
    expect(parseResNum('3 5 7', '1', '-1', '+').error).toBe('B is a whole number from 0 to 104, the range of these moduli.');
  });
});
