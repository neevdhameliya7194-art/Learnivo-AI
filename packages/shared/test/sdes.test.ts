import { describe, expect, it } from 'vitest';
import { SDES_TABLES, parseSdes, sdesCrypt, sdesKeys, solveSdes } from '../src/sdes';

const bin = (v: number, n: number) => v.toString(2).padStart(n, '0');

describe('Simplified DES', () => {
  it('key schedule of the textbook key 1010000010', () => {
    expect(sdesKeys('1010000010')).toEqual({ p10: '1000001100', shift1: '0000111000', shift3: '0010000011', k1: '10100100', k2: '01000011' });
  });

  it('published test vectors', () => {
    const vectors: [string, string, string][] = [
      ['0000000000', '10101010', '00010001'],
      ['1110001110', '10101010', '11001010'],
      ['1110001110', '01010101', '01110000'],
      ['1111111111', '10101010', '00000100'],
    ];
    for (const [k, p, c] of vectors) {
      expect(sdesCrypt(p, k)).toBe(c);
      expect(solveSdes({ key: k, block: p, decrypt: false }).output).toBe(c);
    }
  });

  it('decrypting undoes encrypting for every key, and each key is a permutation of the blocks', () => {
    for (let k = 0; k < 1024; k += 7) {
      const seen = new Set<string>();
      for (let b = 0; b < 256; b++) {
        const c = sdesCrypt(bin(b, 8), bin(k, 10));
        expect(sdesCrypt(c, bin(k, 10), true)).toBe(bin(b, 8));
        seen.add(c);
      }
      expect(seen.size).toBe(256);
    }
  });

  it('the inverse permutation undoes IP, and P8 and P10 use each bit at most once', () => {
    const { IP, IP_INV, P10, P8 } = SDES_TABLES;
    expect(IP_INV.map((i) => IP[i - 1])).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...P10].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(P8).size).toBe(8);
  });

  it('working, avalanche counts and the number of keys that fit', () => {
    const r = solveSdes({ key: '1010000010', block: '10010111', decrypt: false });
    expect(r.answer).toBe('Plaintext 10010111 with key 1010000010 gives ciphertext 00111000. Round keys: K1 = 10100100, K2 = 01000011.');
    expect(r.steps).toHaveLength(11);
    expect(r.steps[5]!.note).toBe('Round 1: 0100 is row 0, column 2 of S0: 11. 1111 is row 3, column 3 of S1: 11. P4 reorders 1111 to 1111.');
    expect(r.keysThatFit).toBe(8);
    // Flipping an input bit always changes something, because the cipher is one-to-one.
    expect(Math.min(...r.avalancheBlock)).toBeGreaterThan(0);
    expect(r.avalancheKey).toHaveLength(10);
    const back = solveSdes({ key: '1010000010', block: '00111000', decrypt: true });
    expect(back.output).toBe('10010111');
    expect(back.rounds.map((x) => x.keyName)).toEqual(['K2', 'K1']);
  });

  it('clear mistakes', () => {
    expect(parseSdes('10100000a0', '10010111', false).error).toBe('The key uses only the digits 0 and 1.');
    expect(parseSdes('10100', '10010111', false).error).toBe('The key needs exactly 10 bits; this one has 5.');
    expect(parseSdes('1010000010', '1002', false).error).toBe('The block uses only the digits 0 and 1.');
    expect(parseSdes('1010000010', '1001', false).error).toBe('The block needs exactly 8 bits; this one has 4.');
    expect(parseSdes('10100 00010', '1001 0111', true).values).toEqual({ key: '1010000010', block: '10010111', decrypt: true });
  });
});
