import { describe, expect, it } from 'vitest';
import { binaryToGray, grayToBinary, parseBinCodes, solveBinCodes, type BinCodeMode } from '../src/bincodes';

const run = (mode: BinCodeMode, a: string, b = '') => solveBinCodes(parseBinCodes(mode, a, b).values!);

describe('binary codes', () => {
  it('decimal 25 in every code (textbook)', () => {
    const r = run('decimal', '25');
    expect(r.binary).toBe('11001');
    expect(r.gray).toBe('10101');
    expect(r.bcd).toEqual(['0010', '0101']);
    expect(r.xs3).toEqual(['0101', '1000']);
    expect(r.aiken).toEqual(['0010', '1011']);
    expect(r.answer).toBe('25 = binary 11001, Gray 10101, BCD 0010 0101, excess-3 0101 1000');
    expect(r.xorRows.map((x) => x.text)).toEqual(['g4 = b4 = 1 (the top bit is copied)', 'g3 = b4 ⊕ b3 = 1 ⊕ 1 = 0', 'g2 = b3 ⊕ b2 = 1 ⊕ 0 = 1', 'g1 = b2 ⊕ b1 = 0 ⊕ 0 = 0', 'g0 = b1 ⊕ b0 = 0 ⊕ 1 = 1']);
  });

  it('the 4-bit Gray sequence changes one bit at a time', () => {
    const seq = Array.from({ length: 16 }, (_, i) => binaryToGray(i.toString(2).padStart(4, '0')));
    expect(seq.slice(0, 8)).toEqual(['0000', '0001', '0011', '0010', '0110', '0111', '0101', '0100']);
    expect(seq[15]).toBe('1000');
    for (let i = 0; i < 16; i++) {
      const a = seq[i]!;
      const b = seq[(i + 1) % 16]!;
      expect([...a].filter((ch, k) => ch !== b[k]).length).toBe(1);
    }
  });

  it('Gray decoding is the inverse of encoding (every value up to 4096) and matches n ⊕ (n >> 1)', () => {
    for (let n = 0; n < 4096; n++) {
      const bin = n.toString(2);
      const g = binaryToGray(bin);
      expect(parseInt(g, 2)).toBe(n ^ (n >> 1));
      expect(grayToBinary(g)).toBe(bin);
    }
  });

  it('Gray to binary with working', () => {
    const r = run('gray', '1101');
    expect(r.binary).toBe('1001');
    expect(r.value).toBe(9);
    expect(r.answer).toBe('Gray 1101 = binary 1001 = 9');
    expect(r.xorRows.map((x) => x.text)).toEqual(['b3 = g3 = 1 (the top bit is copied)', 'b2 = b3 ⊕ g2 = 1 ⊕ 1 = 0', 'b1 = b2 ⊕ g1 = 0 ⊕ 0 = 0', 'b0 = b1 ⊕ g0 = 0 ⊕ 1 = 1']);
    expect(run('gray', '0 0 1 1').value).toBe(2);
  });

  it('excess-3 and 2421 are self-complementing', () => {
    for (let d = 0; d <= 9; d++) {
      const r = run('decimal', String(d));
      const c = run('decimal', String(9 - d));
      const not = (s: string) => s.replace(/[01]/g, (ch) => (ch === '0' ? '1' : '0'));
      expect(not(r.xs3[0]!)).toBe(c.xs3[0]);
      expect(not(r.aiken[0]!)).toBe(c.aiken[0]);
      // 2421 weights give back the digit.
      const w = [2, 4, 2, 1];
      expect([...r.aiken[0]!].reduce((s, ch, k) => s + Number(ch) * w[k]!, 0)).toBe(d);
    }
  });

  it('BCD addition with corrections (textbook 47 + 38 = 85)', () => {
    const r = run('bcdadd', '47', '38');
    expect(r.value).toBe(85);
    expect(r.answer).toBe('47 + 38 = 85: BCD 1000 0101 (1 correction)');
    expect(r.columns[0]!.note).toBe('0111 + 1000 = 1111: 1111 is 15, more than 9, so add 0110 → 0101, carry 1.');
    expect(r.columns[1]!.note).toBe('0100 + 0011 + 1 = 1000 = 8, a valid digit; no correction.');
  });

  it('BCD addition where the raw sum carries out of the nibble, and a final carry', () => {
    const r = run('bcdadd', '99', '99');
    expect(r.value).toBe(198);
    expect(r.columns[0]!.rawBits).toBe('1 0010');
    expect(r.columns[0]!.note).toBe('1001 + 1001 = 1 0010: 18 made a carry out of the nibble, so add 0110 → 1000, carry 1.');
    expect(r.answer).toBe('99 + 99 = 198: BCD 0001 1001 1000 (2 corrections)');
    expect(run('bcdadd', '0', '0').answer).toBe('0 + 0 = 0: BCD 0000 (0 corrections)');
    expect(run('bcdadd', '5', '1234').columns).toHaveLength(4);
  });

  it('BCD addition agrees with ordinary addition for random numbers', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const a = Math.floor(rnd() * 10000);
      const b = Math.floor(rnd() * 10000);
      const r = run('bcdadd', String(a), String(b));
      let carry = 0;
      const digits = r.columns.map((c) => parseInt(c.digitBits, 2));
      carry = r.columns.at(-1)!.carryOut;
      const sum = digits.reduce((s, d, k) => s + d * 10 ** k, 0) + carry * 10 ** digits.length;
      expect(sum).toBe(a + b);
      expect(digits.every((d) => d <= 9)).toBe(true);
    }
  });

  it('every error message', () => {
    expect(parseBinCodes('gray', ' ', '').error).toBe('Type a Gray code made of 0s and 1s, such as 1101.');
    expect(parseBinCodes('gray', '1021', '').error).toBe('A Gray code uses only the digits 0 and 1.');
    expect(parseBinCodes('gray', '1'.repeat(17), '').error).toBe('Use at most 16 bits.');
    expect(parseBinCodes('decimal', '', '').error).toBe('Type the decimal number as a whole number from 0 to 65535.');
    expect(parseBinCodes('decimal', '2.5', '').error).toBe('The decimal number must be a whole number from 0 to 65535, with digits only.');
    expect(parseBinCodes('decimal', '65536', '').error).toBe('The decimal number must be at most 65535.');
    expect(parseBinCodes('bcdadd', '12', '').error).toBe('Type the second number as a whole number from 0 to 9999.');
    expect(parseBinCodes('bcdadd', '-1', '3').error).toBe('The first number must be a whole number from 0 to 9999, with digits only.');
    expect(parseBinCodes('bcdadd', '12', '10000').error).toBe('The second number must be at most 9999.');
    expect(parseBinCodes('decimal', '0', '').values).toEqual({ mode: 'decimal', n: 0 });
    expect(run('decimal', '0').answer).toBe('0 = binary 0, Gray 0, BCD 0000, excess-3 0011');
  });
});
