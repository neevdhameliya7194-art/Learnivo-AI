import { describe, expect, it } from 'vitest';
import { bloomPositions, bloomVerdict, parseBloom, solveBloom } from '../src/bloom';

const run = (...a: Parameters<typeof parseBloom>) => {
  const p = parseBloom(...a);
  if (!p.values) throw new Error(p.error);
  return solveBloom(p.values);
};

describe('Bloom filters', () => {
  it('never a false negative: every added word is found', () => {
    const words = 'apple banana cherry date elder fig grape honeydew kiwi lemon mango nectarine olive papaya quince'.split(' ');
    for (const [m, k] of [[8, 1], [16, 2], [32, 3], [64, 4], [128, 8]] as const) {
      const r = run(String(m), String(k), words.join(' '), words.join(' '));
      expect(r.queries.every((q) => q.possibly && q.member)).toBe(true);
      for (const w of r.added) for (const p of w.positions) {
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThan(m);
      }
    }
  });

  it('the same word always gets the same bits', () => {
    expect(bloomPositions('apple', 32, 3)).toEqual(bloomPositions('apple', 32, 3));
    expect(bloomPositions('apple', 32, 3)).toHaveLength(3);
  });

  it('the false-positive formula and the best number of hash functions', () => {
    const r = run('32', '3', 'cat dog fox owl', 'cat');
    expect(r.falsePositiveRate).toBeCloseTo((1 - Math.exp(-12 / 32)) ** 3, 12);
    expect(r.answer).toContain('false-positive chance ≈ 3.06%');
    expect(r.bestHashes).toBeCloseTo(8 * Math.LN2, 12);
    expect(r.setBits).toBe(r.array.filter((b) => b === 1).length);
  });

  it('a lookup with a 0 bit is definitely not in the set; a crowded filter gives false positives', () => {
    const r = run('8', '2', 'a b c d e f g h i j', 'zebra yak xerus wolf vole');
    const absent = r.queries.filter((q) => !q.possibly);
    for (const q of absent) expect(bloomVerdict(q)).toContain('definitely not in the set');
    expect(r.falsePositives).toBe(r.queries.filter((q) => q.possibly).length);
    expect(r.queries.some((q) => q.possibly && !q.member)).toBe(true);
  });

  it('clear mistakes; words are lower-cased and repeats dropped', () => {
    expect(parseBloom('4', '2', 'a', '').error).toBe('Use 8 to 128 bits.');
    expect(parseBloom('16', '9', 'a', '').error).toBe('Use 1 to 8 hash functions.');
    expect(parseBloom('16', '2', ' ', '').error).toBe('Add at least one word to the set.');
    expect(parseBloom('16', '2', 'Cat cat CAT', 'Dog').values).toEqual({ bits: 16, hashes: 2, added: ['cat'], queries: ['dog'] });
  });
});
