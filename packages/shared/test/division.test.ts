import { describe, expect, it } from 'vitest';
import { DIV_METHODS, parseDivision, solveDivision } from '../src/division';

const table = (r: ReturnType<typeof solveDivision>) => r.rows.map((x) => `${x.cycle} | ${x.action} | ${x.a} | ${x.q}`);

describe('binary division', () => {
  it('13 ÷ 4 by the restoring method', () => {
    const r = solveDivision({ dividend: 13, divisor: 4, bits: 4, method: 'restoring' });
    expect(r.answer).toBe('13 ÷ 4 = 3 remainder 1');
    expect(r.m).toBe('00100');
    expect(r.result).toBe('Quotient in Q = 0011 = 3; remainder in A = 00001 = 1');
    expect(r.check).toBe('Check: 3 × 4 + 1 = 13');
    expect(r.finalBits).toBe('000010011');
    expect(r.restores).toBe(2);
    expect(table(r)).toEqual([
      '0 | Start | 00000 | 1101',
      '1 | Shift A and Q left | 00001 | 101_',
      '1 | A = A − M | 11101 | 101_',
      '1 | A is negative: Q₀ = 0, restore A = A + M | 00001 | 1010',
      '2 | Shift A and Q left | 00011 | 010_',
      '2 | A = A − M | 11111 | 010_',
      '2 | A is negative: Q₀ = 0, restore A = A + M | 00011 | 0100',
      '3 | Shift A and Q left | 00110 | 100_',
      '3 | A = A − M | 00010 | 100_',
      '3 | A is not negative: Q₀ = 1 | 00010 | 1001',
      '4 | Shift A and Q left | 00101 | 001_',
      '4 | A = A − M | 00001 | 001_',
      '4 | A is not negative: Q₀ = 1 | 00001 | 0011',
    ]);
  });

  it('13 ÷ 4 by the non-restoring method never restores inside the loop', () => {
    const r = solveDivision({ dividend: 13, divisor: 4, bits: 4, method: 'nonrestoring' });
    expect(r.answer).toBe('13 ÷ 4 = 3 remainder 1');
    expect(r.restores).toBe(0);
    expect(table(r).slice(3, 7)).toEqual([
      '1 | A is negative: Q₀ = 0 | 11101 | 1010',
      '2 | Shift A and Q left | 11011 | 010_',
      '2 | A was negative, so A = A + M | 11111 | 010_',
      '2 | A is negative: Q₀ = 0 | 11111 | 0100',
    ]);
  });

  it('a negative remainder at the end of non-restoring division is corrected once', () => {
    const r = solveDivision({ dividend: 14, divisor: 15, bits: 4, method: 'nonrestoring' });
    expect(r.answer).toBe('14 ÷ 15 = 0 remainder 14');
    expect(r.rows.at(-1)).toEqual({ cycle: 0, action: 'A is negative at the end: correct it with A = A + M', a: '01110', q: '0000' });
    expect(r.restores).toBe(1);
  });

  it('both methods agree with ordinary division for every 6-bit pair', () => {
    for (const method of ['restoring', 'nonrestoring'] as const)
      for (let d = 0; d < 64; d++)
        for (let m = 1; m < 64; m++) {
          const r = solveDivision({ dividend: d, divisor: m, bits: 6, method });
          expect([r.quotient, r.remainder]).toEqual([Math.floor(d / m), d % m]);
          expect(r.rows.filter((x) => x.action === 'Shift A and Q left').length).toBe(6);
        }
  });

  it('edge cases: zero dividend, divisor 1 and the widest registers', () => {
    expect(solveDivision({ dividend: 0, divisor: 5, bits: 3, method: 'restoring' }).answer).toBe('0 ÷ 5 = 0 remainder 0');
    const r = solveDivision({ dividend: 255, divisor: 1, bits: 8, method: 'restoring' });
    expect(r.result).toBe('Quotient in Q = 11111111 = 255; remainder in A = 000000000 = 0');
    expect(solveDivision({ dividend: 7, divisor: 3, bits: 4, method: 'restoring' }).finalBits).toBe('000010010');
  });

  it('parsing and mistakes', () => {
    expect(parseDivision('13', '4', '', 'restoring').values).toEqual({ dividend: 13, divisor: 4, bits: 4, method: 'restoring' });
    expect(parseDivision('7', '3', '4', 'nonrestoring').values).toEqual({ dividend: 7, divisor: 3, bits: 4, method: 'nonrestoring' });
    expect(parseDivision('', '4', '', 'restoring').error).toBe('Type the dividend.');
    expect(parseDivision('13', '', '', 'restoring').error).toBe('Type the divisor.');
    expect(parseDivision('13', '0', '', 'restoring').error).toBe('The divisor cannot be 0.');
    expect(parseDivision('13', '4', '3', 'restoring').error).toBe('These numbers need at least 4 bits.');
    expect(parseDivision('13', '4', '9', 'restoring').error).toBe('Use 8 bits or fewer.');
    expect(parseDivision('256', '4', '', 'restoring').error).toBe('Dividend must be 255 or less (8 bits).');
    expect(parseDivision('-3', '4', '', 'restoring').error).toBe('Dividend: "-3" is not a whole number of 0 or more.');
    expect(parseDivision('13', '4', 'x', 'restoring').error).toBe('Bits: "x" is not a whole number.');
    expect(DIV_METHODS.map((m) => m.id)).toEqual(['restoring', 'nonrestoring']);
  });
});
