import { describe, expect, it } from 'vitest';
import { lzwDecode, parseLzw, solveLzw } from '../src/lzw';

const run = (...a: Parameters<typeof parseLzw>) => {
  const p = parseLzw(...a);
  if (!p.values) throw new Error(p.error);
  return solveLzw(p.values);
};

/** The textbook w/c loop, written separately as a check. */
function classic(text: string, alphabet: string[]) {
  const dict = new Map(alphabet.map((a, i) => [a, i + 1]));
  let next = alphabet.length + 1;
  const out: number[] = [];
  let w = '';
  for (const c of text) {
    if (dict.has(w + c)) w += c;
    else {
      out.push(dict.get(w)!);
      dict.set(w + c, next++);
      w = c;
    }
  }
  if (w) out.push(dict.get(w)!);
  return out;
}

describe('LZW compression', () => {
  it('encodes ABABABA and the decoder meets a code it has not made yet', () => {
    const r = run('ABABABA', 'AB');
    expect(r.codes).toEqual([1, 2, 3, 5]);
    expect(r.steps.map((s) => s.added?.phrase)).toEqual(['AB', 'BA', 'ABA', undefined]);
    expect(r.decode.map((d) => [d.phrase, d.special])).toEqual([
      ['A', false],
      ['B', false],
      ['AB', false],
      ['ABA', true],
    ]);
    expect(r.decoded).toBe('ABABABA');
    expect(r.steps[2]!.note).toBe('Longest known phrase at position 3 is "AB": output 3, then add "ABA" as code 5.');
    expect(r.steps[3]!.note).toBe('Longest known phrase at position 5 is "ABA" and the text ends: output 5.');
    expect(r.answer).toBe('Codes 1 2 3 5: 4 codes for 7 symbols, dictionary of 5. At 3 bits a code that is 12 bits against 7 for the plain symbols.');
  });

  it('TOBEORNOT with the text’s own symbols in order', () => {
    const r = run('TOBEORNOTTOBEORTOBEORNOT', '');
    expect(r.input.alphabet).toEqual(['B', 'E', 'N', 'O', 'R', 'T']);
    expect(r.codes).toEqual([6, 4, 1, 2, 4, 5, 3, 4, 6, 7, 9, 11, 16, 10, 12, 14]);
    expect([r.dictSize, r.bitsPerCode, r.outBits, r.inBits]).toEqual([21, 5, 80, 72]);
  });

  it('a single symbol, and a fixed starting dictionary with unused symbols', () => {
    expect(run('Q', '').answer).toBe('Codes 1: 1 code for 1 symbol, dictionary of 1. At 1 bit a code that is 1 bit against 1 for the plain symbols.');
    expect(run('ba', 'abc').codes).toEqual([2, 1]);
  });

  it('matches the classic loop and decodes back on random texts', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const k = 1 + Math.floor(rnd() * 4);
      const alpha = 'abcd'.slice(0, k);
      const len = 1 + Math.floor(rnd() * 40);
      const text = Array.from({ length: len }, () => alpha[Math.floor(rnd() * k)]).join('');
      const r = run(text, alpha);
      expect(r.codes).toEqual(classic(text, [...alpha]));
      expect(r.decoded).toBe(text);
      expect(r.dictSize).toBe(k + r.codes.length - 1);
    }
  });

  it('rejects a code the decoder cannot know', () => {
    expect(() => lzwDecode([1, 4], ['A', 'B'])).toThrow('Code 4 cannot be decoded.');
  });

  it('clear mistakes', () => {
    expect(parseLzw('', '').error).toBe('Type the text to compress: 1 to 40 symbols, no spaces.');
    expect(parseLzw('AB BA', '').error).toBe('Type the text to compress: 1 to 40 symbols, no spaces.');
    expect(parseLzw('A'.repeat(41), '').error).toBe('Type the text to compress: 1 to 40 symbols, no spaces.');
    expect(parseLzw('ABA', 'ABA').error).toBe('The starting dictionary lists each symbol once.');
    expect(parseLzw('ABCDEFGHIJK', '').error).toBe('Use at most 10 different symbols.');
    expect(parseLzw('ABC', 'A, B').error).toBe('"C" is in the text but not in the starting dictionary.');
  });
});
