import { describe, expect, it } from 'vitest';
import { parseSecded, secdedCheckBits, solveSecded } from '../src/secded';

const run = (...a: Parameters<typeof parseSecded>) => {
  const p = parseSecded(...a);
  if (!p.values) throw new Error(p.error);
  return solveSecded(p.values);
};

describe('SEC-DED memory error correction', () => {
  it('encodes the textbook 8-bit word 11000100 (Mano)', () => {
    const r = run('11000100', '');
    expect([r.k, r.n, r.total]).toEqual([4, 12, 13]);
    expect(r.written.slice(0, 12).join('')).toBe('001110010100');
    expect(r.overallBit).toBe(1);
    expect(r.verdict).toBe('none');
    expect(r.answer).toBe('8 data bits need 4 check bits and 1 overall parity bit: a 13-bit word. Syndrome 0 and overall parity passes: no error.');
    expect(r.checks.map((c) => c.covers.join(','))).toEqual(['1,3,5,7,9,11', '2,3,6,7,10,11', '4,5,6,7,12', '8,9,10,11,12']);
  });

  it('corrects a single error, names the P bit, and only detects a double error', () => {
    const one = run('11000100', '5');
    expect([one.syndrome, one.overallFails, one.verdict, one.fixedAt]).toEqual([5, 1, 'single', 5]);
    expect(one.dataOut!.join('')).toBe('11000100');
    expect(one.answer).toBe('8 data bits need 4 check bits and 1 overall parity bit: a 13-bit word. Syndrome 5 and overall parity fails: single error at bit 5, corrected.');
    const p = run('11000100', '13');
    expect([p.syndrome, p.verdict, p.fixedAt]).toEqual([0, 'overall', 13]);
    const two = run('11000100', '3 9');
    expect([two.syndrome, two.overallFails, two.verdict, two.dataOut]).toEqual([3 ^ 9, 0, 'double', null]);
    expect(two.answer).toContain('Syndrome 10 but overall parity passes: a double error, detected but not correctable.');
  });

  it('check-bit counts follow 2^k ≥ m + k + 1', () => {
    expect([1, 4, 8, 11, 16, 26, 32, 57, 64].map(secdedCheckBits)).toEqual([2, 3, 4, 4, 5, 5, 6, 6, 7]);
    expect(run('1'.repeat(32), '').overheadPct).toBeCloseTo(21.875, 6);
  });

  it('every single error is corrected and every double error detected, for random words', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 30; t++) {
      const m = 1 + Math.floor(rnd() * 32);
      const data = Array.from({ length: m }, () => (rnd() < 0.5 ? '0' : '1')).join('');
      const clean = run(data, '');
      // The stored word has even parity in every check group and overall.
      expect(clean.syndrome).toBe(0);
      expect(clean.written.reduce((s, b) => s ^ b, 0)).toBe(0);
      for (let a = 1; a <= clean.total; a++) {
        const s = run(data, String(a));
        expect(s.verdict).toBe(a === clean.total ? 'overall' : 'single');
        expect(s.fixedAt).toBe(a);
        expect(s.dataOut!.join('')).toBe(data);
        for (let b = a + 1; b <= clean.total; b++) expect(run(data, `${a} ${b}`).verdict).toBe('double');
      }
    }
  });

  it('three errors can look like a single error or go past the word', () => {
    const r = run('1011', '1 2 4');
    expect([r.overallFails, r.syndrome, r.verdict, r.fixedAt]).toEqual([1, 7, 'single', 7]);
    expect(r.dataOut!.join('')).not.toBe('1011');
    expect(r.answer).toBe('4 data bits need 3 check bits and 1 overall parity bit: an 8-bit word. Syndrome 7 and overall parity fails: single error at bit 7, corrected.');
    const past = run('10110', '1 2 8');
    expect([past.n, past.syndrome, past.verdict, past.dataOut]).toEqual([9, 11, 'multiple', null]);
    expect(past.answer).toContain('Syndrome 11 points past bit 9 and overall parity fails: three or more errors, detected but not correctable.');
  });

  it('clear mistakes', () => {
    expect(parseSecded('', '').error).toBe('Type the data bits, such as 11000100.');
    expect(parseSecded('1021', '').error).toBe('Data may only use the bits 0 and 1.');
    expect(parseSecded('1'.repeat(33), '').error).toBe('Use at most 32 data bits.');
    expect(parseSecded('1011', '9').error).toBe('"9" is not a bit position. With 4 data bits the word has positions 1 to 8.');
    expect(parseSecded('1011', '3 3').error).toBe('Position 3 is listed twice. Flipping a bit twice puts it back.');
    expect(parseSecded('11000100', '1 2 3 4 5').error).toBe('Flip at most 4 bits.');
  });
});
