import { describe, expect, it } from 'vitest';
import { bitsFor, parseMicro, solveMicro } from '../src/microinstr';

const run = (...a: Parameters<typeof parseMicro>) => {
  const p = parseMicro(...a);
  if (!p.values) throw new Error(p.error);
  return solveMicro(p.values);
};

describe('Microinstruction formats', () => {
  it('the worked example with a "none" code in every field', () => {
    const r = run('ALU: 12, Bus: 7, Mem: 3, Shift: 4', '4', '256', true);
    expect(r.rows.map((f) => f.bits)).toEqual([4, 3, 2, 3]);
    expect(r.rows[0]!.note).toBe('ALU: 12 signals + 1 "none" code = 13 codes → ⌈log₂ 13⌉ = 4 bits.');
    expect([r.signals, r.condBits, r.addrBits, r.horizontal, r.vertical]).toEqual([26, 2, 8, 36, 22]);
    expect(r.answer).toBe('Horizontal: 36 bits per microinstruction (9216 bits of control memory). Vertical: 22 bits (5632 bits), saving 3584 bits.');
  });

  it('without a "none" code, fields of a power of two fit exactly', () => {
    const r = run('A 8, B 4, C 3', '1', '1024', false);
    expect(r.rows.map((f) => f.bits)).toEqual([3, 2, 2]);
    expect(r.condBits).toBe(0);
    expect(r.vertical).toBe(7 + 10);
    expect(r.horizontal).toBe(15 + 10);
    // With a "none" code the same fields need one more bit each, except C (3 + 1 = 4 still fits in 2 bits).
    expect(run('A 8, B 4, C 3', '1', '1024', true).rows.map((f) => f.bits)).toEqual([4, 3, 2]);
  });

  it('bitsFor is the smallest b with 2^b ≥ n, checked against logarithms', () => {
    expect([1, 2, 3, 4, 5, 8, 9, 16, 17, 1000, 1024, 1025].map(bitsFor)).toEqual([0, 1, 2, 2, 3, 3, 4, 4, 5, 10, 10, 11]);
    for (let n = 1; n <= 5000; n++) expect(bitsFor(n)).toBe(Math.max(0, Math.ceil(Math.log2(n) - 1e-12)));
  });

  it('encoding never needs more bits than one bit per signal', () => {
    for (let k = 1; k <= 200; k++) {
      const r = run(`F: ${k}`, '2', '64', true);
      expect(r.vertical).toBeLessThanOrEqual(r.horizontal + 1);
      if (k >= 3) expect(r.vertical).toBeLessThanOrEqual(r.horizontal);
      expect(r.rows[0]!.codes).toBeGreaterThanOrEqual(k + 1);
      expect(r.rows[0]!.codes / 2).toBeLessThan(k + 1);
    }
  });

  it('clear mistakes', () => {
    expect(parseMicro('', '4', '256', true).error).toBe('List the fields of control signals, such as ALU: 12, Bus: 7.');
    expect(parseMicro('ALU: x', '4', '256', true).error).toBe('"ALU: x" is not a field. Write a name and how many signals it has, such as ALU: 12.');
    expect(parseMicro('ALU: 0', '4', '256', true).error).toBe('The field ALU needs at least 1 signal.');
    expect(parseMicro('ALU: 3, alu: 4', '4', '256', true).error).toBe('The field alu is listed twice.');
    expect(parseMicro('A 1, B 1, C 1, D 1, E 1, F 1, G 1, H 1, I 1, J 1, K 1', '4', '256', true).error).toBe('Use at most 10 fields.');
    expect(parseMicro('A: 200, B: 100', '4', '256', true).error).toBe('Use at most 256 control signals in all (these add up to 300).');
    expect(parseMicro('A: 2', '0', '256', true).error).toBe('Branch conditions: a whole number from 1 to 64 (count "always" as one).');
    expect(parseMicro('A: 2', '4', '1', true).error).toBe('Control memory words: a whole number from 2 to 65536.');
  });
});
