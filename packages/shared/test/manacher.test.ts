import { describe, expect, it } from 'vitest';
import { parseManacher, solveManacher } from '../src/manacher';

const isPal = (s: string) => s === s.split('').reverse().join('');

describe('Manacher', () => {
  it('textbook words', () => {
    const r = solveManacher('banana');
    expect([r.longest, r.start, r.count]).toEqual(['anana', 1, 10]);
    expect(r.p).toEqual([0, 1, 0, 1, 0, 3, 0, 5, 0, 3, 0, 1, 0]);
    expect(solveManacher('abba').p).toEqual([0, 1, 0, 1, 4, 1, 0, 1, 0]);
    expect(solveManacher('aaa').count).toBe(6);
    expect(solveManacher('abc').longest).toBe('a');
    expect(solveManacher('x').answer).toBe('The longest palindrome in “x” is “x” (1 letter). There is 1 palindromic substring in all.');
  });

  it('agrees with looking at every substring, and stays linear', () => {
    let seed = 13;
    const int = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    let mirrored = 0;
    for (let k = 0; k < 600; k++) {
      const letters = 'abc'.slice(0, 1 + int(3));
      const t = Array.from({ length: 1 + int(24) }, () => letters[int(letters.length)]).join('');
      const r = solveManacher(t);
      let count = 0;
      let best = '';
      for (let len = t.length; len > 0; len--) for (let i = 0; i + len <= t.length; i++) if (isPal(t.slice(i, i + len))) { count++; if (!best) best = t.slice(i, i + len); }
      expect([r.longest, r.count]).toEqual([best, count]);
      // At most one failed comparison for each place, and each success moves the right edge.
      expect(r.compared).toBeLessThanOrEqual(2 * r.marked.length);
      expect(r.compared).toBeLessThanOrEqual(r.simple);
      if (r.steps.some((s) => s.mirror >= 0 && !s.compared)) mirrored++;
    }
    expect(mirrored).toBeGreaterThan(300);
  });

  it('clear mistakes', () => {
    const e = (t: string) => parseManacher(t).error;
    expect(e(' ')).toBe('Type a word, such as banana.');
    expect(e('a b')).toBe('Use only letters and digits, without spaces.');
    expect(e('a'.repeat(25))).toBe('Use at most 24 letters.');
    expect(parseManacher('Level').values).toBe('level');
  });
});
