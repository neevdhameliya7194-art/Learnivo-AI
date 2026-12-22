import { describe, expect, it } from 'vitest';
import { parseSuffix, solveSuffix } from '../src/suffixarr';

const run = (text: string, pattern = '') => {
  const p = parseSuffix({ text, pattern });
  if (!p.values) throw new Error(p.error);
  return solveSuffix(p.values);
};
const error = (text: string, pattern = '') => parseSuffix({ text, pattern }).error;

describe('Suffix array', () => {
  it('banana: 5 3 1 0 4 2 with LCP 0 1 3 0 0 2', () => {
    const r = run('banana', 'ana');
    expect(r.answer).toBe('Suffix array of banana: 5 3 1 0 4 2');
    expect(r.lcp).toEqual([0, 1, 3, 0, 0, 2]);
    expect(r.repeated).toEqual({ text: 'ana', starts: [1, 3] });
    expect(r.distinct).toBe(15);
    expect(r.search!.line).toBe('“ana” starts at positions 1, 3: rows 1 to 2, side by side.');
    expect(r.rounds.map((x) => x.letters)).toEqual([1, 2, 4]);
  });

  it('mississippi, the other textbook word', () => {
    const r = run('Mississippi', 'issi');
    expect(r.sa).toEqual([10, 7, 4, 1, 0, 9, 8, 6, 3, 5, 2]);
    expect(r.lcp).toEqual([0, 1, 1, 4, 0, 0, 1, 0, 2, 1, 3]);
    expect(r.distinct).toBe(53);
    expect(r.search!.starts).toEqual([1, 4]);
  });

  it('one letter, no repeats, all the same', () => {
    expect(run('a')).toMatchObject({ sa: [0], distinct: 1, repeated: null });
    expect(run('abc').rounds).toHaveLength(1);
    expect(run('abc', 'd').search!.line).toBe('“d” is not in the text.');
    expect(run('aaaa').sa).toEqual([3, 2, 1, 0]);
    expect(run('aaaa').distinct).toBe(4);
  });

  it('against sorting whole suffixes and listing every substring, for random texts', () => {
    let seed = 11;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648) % 1000003) % n;
    for (let t = 0; t < 800; t++) {
      const letters = 'abcd'.slice(0, 1 + rnd(4));
      const word = (n: number) => Array.from({ length: n }, () => letters[rnd(letters.length)]).join('');
      const text = word(1 + rnd(16));
      const pattern = word(1 + rnd(Math.min(3, text.length)));
      const r = run(text, pattern);
      const n = text.length;
      const all = Array.from({ length: n }, (_, i) => i);
      expect(r.sa).toEqual(all.slice().sort((a, b) => (text.slice(a) < text.slice(b) ? -1 : 1)));
      const subs = new Map<string, number>();
      for (let i = 0; i < n; i++) for (let j = i + 1; j <= n; j++) subs.set(text.slice(i, j), (subs.get(text.slice(i, j)) ?? 0) + 1);
      expect(r.distinct).toBe(subs.size);
      expect(r.repeated?.text.length ?? 0).toBe(Math.max(0, ...[...subs].filter(([, c]) => c > 1).map(([s]) => s.length)));
      expect(r.search!.starts).toEqual(all.filter((i) => text.startsWith(pattern, i)));
      expect(r.search!.probes.length).toBeLessThanOrEqual(Math.floor(Math.log2(n)) + 1);
      for (const round of r.rounds) {
        for (let k = 1; k < n; k++) {
          const [a, b] = [round.order[k - 1]!, round.order[k]!].map((i) => text.slice(i, i + round.letters)) as [string, string];
          expect(a <= b).toBe(true);
          expect(round.rank[round.order[k - 1]!] === round.rank[round.order[k]!]).toBe(a === b);
        }
      }
    }
  });

  it('explains every mistake', () => {
    expect(error('')).toBe('Type a word, like banana.');
    expect(error('two words')).toBe('The text may have only letters and digits, without spaces.');
    expect(error('abcdefghijklmnopq')).toBe('The text may have at most 16 letters.');
    expect(error('abc', 'a b')).toBe('The pattern may have only letters and digits, without spaces.');
    expect(error('abc', 'abcd')).toBe('The pattern is longer than the text.');
  });
});
