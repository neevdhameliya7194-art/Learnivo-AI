import { describe, expect, it } from 'vitest';
import { ZECK_EXAMPLES, parseZeck, solveZeck, zeckCode, zeckDecode, zeckFibs, zeckTerms } from '../src/zeckendorf';

describe('Zeckendorf’s theorem and the Fibonacci code', () => {
  it('the classic values', () => {
    expect(zeckFibs(100)).toEqual([1, 2, 3, 5, 8, 13, 21, 34, 55, 89]);
    expect(zeckTerms(100)).toEqual([89, 8, 3]);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 11, 65].map(zeckCode)).toEqual(['11', '011', '0011', '1011', '00011', '10011', '01011', '000011', '001011', '0100100011']);
  });

  it('exactly one way without neighbours: every choice of Fibonacci numbers below 988 is tried', () => {
    const fibs = zeckFibs(987);
    const ways = new Map<number, number[][]>();
    for (let g = 1; g < 1 << fibs.length; g++) {
      if (g & (g >> 1)) continue;
      const set = fibs.filter((_, i) => g & (1 << i));
      const sum = set.reduce((a, b) => a + b, 0);
      ways.set(sum, [...(ways.get(sum) ?? []), set]);
    }
    // 1 to 1596 are covered, each once.
    expect(ways.size).toBe(1596);
    for (let n = 1; n <= 1596; n++) expect(ways.get(n)).toEqual([zeckTerms(n).reverse()]);
  });

  it('11 appears only at the end, and any list can be read back', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    for (let n = 1; n <= 3000; n++) expect(zeckCode(n).indexOf('11')).toBe(zeckCode(n).length - 2);
    for (let t = 0; t < 300; t++) {
      const numbers = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => 1 + Math.floor(rnd() ** 3 * 99998));
      const r = solveZeck({ numbers, flip: 0 });
      expect(r.decoded).toEqual(numbers);
      expect(r.tail).toBe('');
      expect(r.steps.at(-1)!.rest).toBe(0);
    }
  });

  it('a wrong bit spoils at most two neighbours when every number is 2 or more: all bits, every four numbers from 2 to 9', () => {
    let most = 0;
    for (let code = 0; code < 8 ** 4; code++) {
      const numbers = [0, 1, 2, 3].map((i) => 2 + (Math.floor(code / 8 ** i) % 8));
      const total = numbers.reduce((s, n) => s + zeckCode(n).length, 0);
      for (let flip = 1; flip <= total; flip++) {
        const { decoded } = solveZeck({ numbers, flip });
        let head = 0;
        while (head < 4 && decoded[head] === numbers[head]) head++;
        let end = 0;
        while (end < 4 - head && end < decoded.length - head && decoded.at(-1 - end) === numbers.at(-1 - end)) end++;
        most = Math.max(most, 4 - head - end);
      }
    }
    expect(most).toBe(2);
  });

  it('a row of 1s carries the mistake along', () => {
    expect(solveZeck({ numbers: [1, 1, 1, 1, 1, 1, 1, 2], flip: 1 }).decoded).toEqual([2, 1, 1, 1, 1, 1, 4]);
  });

  it('decoding cuts after 11 and keeps the tail', () => {
    expect(zeckDecode('0110011010')).toEqual({ numbers: [2, 3], tail: '010' });
  });

  it('examples work and mistakes are explained', () => {
    for (const e of ZECK_EXAMPLES) expect(parseZeck(e.fields).error).toBeUndefined();
    expect(parseZeck({ numbers: '', flip: '0' }).error).toBe('Type 1 to 8 whole numbers with spaces between, such as 4 11 1.');
    expect(parseZeck({ numbers: '4 0', flip: '0' }).error).toBe('"0" is not a whole number from 1 to 99999. This code has no word for 0.');
    expect(parseZeck({ numbers: '4', flip: '9' }).error).toBe('The message has 4 bits. Choose the wrong bit from 1 to 4, or 0 for none.');
  });
});
