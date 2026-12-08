import { describe, expect, it } from 'vitest';
import { kmpSearch, naiveComparisons, prefixTable, type MatchResult } from '../src/strmatch';

describe('KMP string matching', () => {
  it('prefix tables from the textbooks', () => {
    expect(prefixTable('ababaca').lps).toEqual([0, 0, 1, 2, 3, 0, 1]); // CLRS
    expect(prefixTable('aabaaab').lps).toEqual([0, 1, 0, 1, 2, 2, 3]);
    expect(prefixTable('AAAA').lps).toEqual([0, 1, 2, 3]);
    expect(prefixTable('abcd').lps).toEqual([0, 0, 0, 0]);
    expect(prefixTable('ABABCABAB').lps).toEqual([0, 0, 1, 2, 0, 1, 2, 3, 4]);
  });
  it('finds every match, overlapping ones too', () => {
    const r = kmpSearch('ABABDABACDABABCABAB', 'ABABCABAB') as MatchResult;
    expect(r.matches).toEqual([10]);
    expect((kmpSearch('aaaaa', 'aa') as MatchResult).matches).toEqual([0, 1, 2, 3]);
    expect((kmpSearch('abcabc', 'xyz') as MatchResult).matches).toEqual([]);
  });
  it('agrees with indexOf on 300 random strings and never uses more than 2n comparisons', () => {
    let seed = 11;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
    for (let k = 0; k < 300; k++) {
      const text = Array.from({ length: 5 + rnd(40) }, () => 'ab'[rnd(2)]).join('');
      const pattern = Array.from({ length: 1 + rnd(5) }, () => 'ab'[rnd(2)]).join('');
      if (pattern.length > text.length) continue;
      const r = kmpSearch(text, pattern) as MatchResult;
      const want: number[] = [];
      for (let i = text.indexOf(pattern); i >= 0; i = text.indexOf(pattern, i + 1)) want.push(i);
      expect(r.matches).toEqual(want);
      expect(r.comparisons).toBeLessThanOrEqual(2 * text.length);
    }
  });
  it('the worst case for the naive method', () => {
    const r = kmpSearch('aaaaaaaaaaaaaaab', 'aaab') as MatchResult;
    expect(r.matches).toEqual([12]);
    expect(r.naiveComparisons).toBe(naiveComparisons('aaaaaaaaaaaaaaab', 'aaab'));
    expect(r.naiveComparisons).toBe(52);
    expect(r.comparisons).toBeLessThan(r.naiveComparisons);
  });
  it('explains input mistakes', () => {
    expect((kmpSearch('abc', '') as { error: string }).error).toBe('Type a pattern to search for.');
    expect((kmpSearch('ab', 'abc') as { error: string }).error).toMatch(/longer than the text/);
    expect((kmpSearch('a'.repeat(61), 'a') as { error: string }).error).toMatch(/at most 60/);
  });
});
