import { describe, expect, it } from 'vitest';
import { FLAG_WIDTHS, parseOperand, solveFlags, toBits, toSigned } from '../src/flags';

describe('adder flags', () => {
  it('127 + 1 in 8 bits overflows as a signed number only', () => {
    const r = solveFlags(8, 'add', 127, 1);
    expect(r.resultText).toBe('1000 0000');
    expect([r.c, r.v, r.z, r.n]).toEqual([0, 1, 0, 1]);
    expect(r.carries).toBe('011111110');
    expect(r.operandLines).toEqual(['A = 0111 1111 (unsigned 127, signed +127)', 'B = 0000 0001 (unsigned 1, signed +1)', 'The adder computes A + B with a carry-in of 0.', 'Result = 1000 0000 (unsigned 128, signed −128)']);
    expect(r.flagLines.map((f) => f.text)).toEqual([
      'C = 0: there is no carry out of the top bit.',
      'V = 1: the carry into the top bit is 1 and the carry out of it is 0; they differ, so the signed result has overflowed.',
      'Z = 0: the result is not zero.',
      'N = 1: the top bit of the result is 1, so it is negative when read as a signed number.',
    ]);
    expect(r.unsignedLine).toBe('Unsigned: 127 + 1 = 128, and the result reads 128. Correct.');
    expect(r.signedLine).toBe('Signed: (+127) + (+1) = +128, which is outside −128 to +127, so the result reads −128. Wrong: V = 1 reports it.');
  });

  it('255 + 1 carries out but is right as a signed sum', () => {
    const r = solveFlags(8, 'add', 255, 1);
    expect(r.resultText).toBe('0000 0000');
    expect([r.c, r.v, r.z, r.n]).toEqual([1, 0, 1, 0]);
    expect(r.unsignedLine).toBe('Unsigned: 255 + 1 = 256, which is outside 0 to 255, so the result reads 0. Wrong: C = 1 reports it.');
    expect(r.signedLine).toBe('Signed: (−1) + (+1) = 0, and the result reads 0. Correct.');
  });

  it('subtraction adds the complement, and carry means no borrow', () => {
    const r = solveFlags(8, 'sub', 5, 7);
    expect(r.bInText).toBe('1111 1000');
    expect(r.carryIn).toBe(1);
    expect(r.resultText).toBe('1111 1110');
    expect([r.c, r.v, r.z, r.n]).toEqual([0, 0, 0, 1]);
    expect(r.operandLines[2]).toBe("Subtraction is done by adding the two's complement of B: A + NOT B + 1, with NOT B = 1111 1000 and a carry-in of 1.");
    expect(r.flagLines[0]!.text).toBe('C = 0: no carry out during subtraction means a borrow was needed (A < B as unsigned numbers).');
    expect(r.unsignedLine).toBe('Unsigned: 5 − 7 = −2, which is outside 0 to 255, so the result reads 254. Wrong: C = 0 (a borrow) reports it.');
    expect(r.signedLine).toBe('Signed: (+5) − (+7) = −2, and the result reads −2. Correct.');
    const same = solveFlags(8, 'sub', 9, 9);
    expect([same.c, same.v, same.z, same.n]).toEqual([1, 0, 1, 0]);
    const over = solveFlags(8, 'sub', 0x80, 1);
    expect([over.c, over.v]).toEqual([1, 1]);
    expect(over.signedLine).toBe('Signed: (−128) − (+1) = −129, which is outside −128 to +127, so the result reads +127. Wrong: V = 1 reports it.');
  });

  it('four and sixteen bits', () => {
    const r = solveFlags(4, 'add', 0b0110, 0b0101);
    expect(r.resultText).toBe('1011');
    expect([r.c, r.v, r.n]).toEqual([0, 1, 1]);
    expect(r.carries).toBe('01000');
    const w = solveFlags(16, 'add', 0x7fff, 0x7fff);
    expect(w.resultText).toBe('1111 1111 1111 1110');
    expect([w.c, w.v]).toEqual([0, 1]);
    expect(toBits(5, 16)).toBe('0000 0000 0000 0101');
    expect(toSigned(0xffff, 16)).toBe(-1);
  });

  it('operands in decimal, binary and hexadecimal, and reading mistakes', () => {
    expect(parseOperand('127', 8, 'A').value).toBe(127);
    expect(parseOperand('−28', 8, 'A').value).toBe(228);
    expect(parseOperand('-128', 8, 'A').value).toBe(128);
    expect(parseOperand('255', 8, 'A').value).toBe(255);
    expect(parseOperand('0b0110', 4, 'A').value).toBe(6);
    expect(parseOperand('0b 0111 1111', 8, 'A').value).toBe(127);
    expect(parseOperand('0x7F', 8, 'A').value).toBe(127);
    expect(parseOperand('0xffff', 16, 'B').value).toBe(65535);
    expect(parseOperand('256', 8, 'A').error).toBe('A does not fit in 8 bits: use −128 to 255.');
    expect(parseOperand('-129', 8, 'B').error).toBe('B does not fit in 8 bits: use −128 to 255.');
    expect(parseOperand('0b10110', 4, 'A').error).toBe('A has 5 bits, but the adder is 4 bits wide.');
    expect(parseOperand('0x1FF', 8, 'A').error).toBe('A does not fit in 8 bits (2 hexadecimal digits).');
    expect(parseOperand('0x1F', 4, 'A').error).toBe('A does not fit in 4 bits (1 hexadecimal digit).');
    expect(parseOperand('', 8, 'A').error).toContain('Type A as a decimal number');
    expect(parseOperand('twelve', 8, 'B').error).toContain('"twelve" is not a number.');
  });

  it('every 4-bit pair and random wider pairs: the result and all four flags match their definitions', () => {
    const check = (bits: 4 | 8 | 16, a: number, b: number) => {
      const max = 2 ** bits;
      for (const op of ['add', 'sub'] as const) {
        const r = solveFlags(bits, op, a, b);
        const trueU = op === 'add' ? a + b : a - b;
        const trueS = op === 'add' ? toSigned(a, bits) + toSigned(b, bits) : toSigned(a, bits) - toSigned(b, bits);
        expect(r.result).toBe(((trueU % max) + max) % max);
        expect(r.c).toBe(op === 'add' ? (trueU >= max ? 1 : 0) : a >= b ? 1 : 0);
        expect(r.v).toBe(trueS < -max / 2 || trueS > max / 2 - 1 ? 1 : 0);
        expect(r.z).toBe(r.result === 0 ? 1 : 0);
        expect(r.n).toBe(r.result >= max / 2 ? 1 : 0);
        expect(r.signedOk).toBe(r.v === 0);
        expect(r.unsignedOk).toBe(op === 'add' ? r.c === 0 : r.c === 1);
        expect(r.carries).toHaveLength(bits + 1);
      }
    };
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) check(4, a, b);
    let seed = 29;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 500; t++) {
      const bits = FLAG_WIDTHS[1 + Math.floor(rnd() * 2)] as 8 | 16;
      check(bits, Math.floor(rnd() * 2 ** bits), Math.floor(rnd() * 2 ** bits));
    }
  });
});
