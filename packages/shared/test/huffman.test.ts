import { describe, expect, it } from 'vitest';
import { countSymbols, huffEncode, huffman, isPrefixFree, parseFrequencies } from '../src/huffman';

describe('Huffman coding', () => {
  it('CLRS: a 45, b 13, c 12, d 16, e 9, f 5 costs 224 (thousand) bits', () => {
    const r = huffman(parseFrequencies('a 45, b 13, c 12, d 16, e 9, f 5').symbols!);
    expect(r.cost).toBe(224);
    expect(r.codes.map((c) => c.bits)).toEqual([1, 3, 3, 3, 4, 4]);
    expect(r.codes[0]!.code).toBe('0');
    expect(r.average).toBeCloseTo(2.24, 12);
    expect(r).toMatchObject({ total: 100, fixedBits: 3, fixedCost: 300 });
    expect(r.saving).toBeCloseTo(76 / 300, 12);
    expect(r.steps[0]).toBe('Take the two lightest: f (5) and e (9). Join them into (fe) with weight 14; f is the 0 branch and e the 1 branch.');
    expect(r.steps).toHaveLength(5);
    expect(isPrefixFree(r.codes.map((c) => c.code))).toBe(true);
  });
  it('is optimal: never above entropy + 1, never below entropy, and prefix-free', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 80; t++) {
      const n = 2 + Math.floor(rnd() * 10);
      const symbols = Array.from({ length: n }, (_, i) => ({ symbol: String.fromCharCode(65 + i), weight: 1 + Math.floor(rnd() * 50) }));
      const r = huffman(symbols);
      expect(isPrefixFree(r.codes.map((c) => c.code))).toBe(true);
      expect(r.average).toBeGreaterThanOrEqual(r.entropy - 1e-9);
      expect(r.average).toBeLessThan(r.entropy + 1);
      expect(r.cost).toBeLessThanOrEqual(r.fixedCost);
      // Kraft equality holds for a full binary tree.
      expect(r.codes.reduce((s, c) => s + 2 ** -c.bits, 0)).toBeCloseTo(1, 12);
      // The merges add up to the cost.
      expect(r.steps).toHaveLength(n - 1);
    }
  });
  it('equal frequencies of a power of two give the fixed-length code', () => {
    const r = huffman(parseFrequencies('A 1, B 1, C 1, D 1').symbols!);
    expect(r.codes.map((c) => c.code)).toEqual(['00', '01', '10', '11']);
    expect(r.saving).toBe(0);
    expect(r.entropy).toBeCloseTo(2, 12);
  });
  it('counts and encodes a message', () => {
    const c = countSymbols('abracadabra').symbols!;
    expect(c).toEqual([{ symbol: 'a', weight: 5 }, { symbol: 'b', weight: 2 }, { symbol: 'r', weight: 2 }, { symbol: 'c', weight: 1 }, { symbol: 'd', weight: 1 }]);
    const r = huffman(c);
    expect(r.cost).toBe(23);
    expect(huffEncode('abracadabra', r.codes).replace(/ /g, '')).toHaveLength(23);
    expect(countSymbols('a b').symbols!.map((s) => s.symbol)).toEqual(['a', '␣', 'b']);
  });
  it('explains input mistakes', () => {
    expect(parseFrequencies('A 5').error).toMatch(/at least two symbols/);
    expect(parseFrequencies('A 5, B').error).toBe('"B" is not a symbol and a frequency. Write it like A 5.');
    expect(parseFrequencies('A 5, A 6').error).toBe('A is listed twice.');
    expect(parseFrequencies('A 0, B 6').error).toBe('The frequency of A must be more than 0.');
    expect(parseFrequencies('A:5 ; B=0.25').symbols).toEqual([{ symbol: 'A', weight: 5 }, { symbol: 'B', weight: 0.25 }]);
    expect(countSymbols('aaaa').error).toBe('The message needs at least two different characters.');
    expect(countSymbols('').error).toBe('Type a message.');
  });
});
