import { describe, expect, it } from 'vitest';
import { countWays, derangementsBig, factorialBig, groupDigits, parseCount, wordArrangements } from '../src/counting';

const value = (n: number, r: number, id: string) => countWays(n, r).find((x) => x.id === id)!;

describe('counting', () => {
  it('n = 5, r = 3: every row with its working', () => {
    expect(value(5, 3, 'permutations').value).toBe(60n);
    expect(value(5, 3, 'permutations').working).toBe('5! / 2! = 120 / 2 = 60');
    expect(value(5, 3, 'combinations').value).toBe(10n);
    expect(value(5, 3, 'combinations').working).toBe('5! / (3! × 2!) = 120 / (6 × 2) = 10');
    expect(value(5, 3, 'permRepeat').value).toBe(125n);
    expect(value(5, 3, 'combRepeat').value).toBe(35n);
    expect(value(5, 3, 'combRepeat').working).toBe('C(7, 3) = 5,040 / (6 × 24) = 35');
    expect(value(5, 3, 'circular').value).toBe(24n);
    expect(value(5, 3, 'derangements').value).toBe(44n);
    expect(value(5, 3, 'derangements').working).toBe('D(5) = 4 × (9 + 2) = 44');
  });
  it('edges: r = 0, r = n, r bigger than n, and big exact values', () => {
    expect(value(6, 0, 'permutations').value).toBe(1n);
    expect(value(6, 0, 'combinations').value).toBe(1n);
    expect(value(6, 6, 'permutations').value).toBe(720n);
    expect(value(6, 6, 'combinations').value).toBe(1n);
    expect(value(3, 5, 'permutations').value).toBe(0n);
    expect(value(3, 5, 'combinations').working).toBe('r is bigger than n, so it cannot be done without repeating: 0 ways.');
    expect(value(3, 5, 'permRepeat').value).toBe(243n);
    expect(value(3, 5, 'combRepeat').value).toBe(21n);
    expect(value(1, 1, 'circular').value).toBe(1n);
    expect(value(1, 1, 'derangements').value).toBe(0n);
    expect(value(2, 1, 'derangements').value).toBe(1n);
    expect(value(30, 15, 'combinations').value).toBe(155117520n);
    expect(factorialBig(25)).toBe(15511210043330985984000000n);
    expect(groupDigits(1234567n)).toBe('1,234,567');
    expect(groupDigits(999n)).toBe('999');
    expect([0, 1, 2, 3, 4, 5, 6].map(derangementsBig)).toEqual([1n, 0n, 1n, 2n, 9n, 44n, 265n]);
  });
  it('arrangements of a word', () => {
    const m = wordArrangements('mississippi').result!;
    expect(m.value).toBe(34650n);
    expect(m.repeats).toEqual([{ letter: 'I', count: 4 }, { letter: 'S', count: 4 }, { letter: 'P', count: 2 }]);
    expect(m.working).toBe('11! / (4! × 4! × 2!) = 39,916,800 / (24 × 24 × 2) = 34,650');
    const l = wordArrangements('LETTER').result!;
    expect(l.value).toBe(180n);
    expect(l.formula).toBe('6! / (2! × 2!)');
    expect(wordArrangements('apple').result!.working).toBe('5! / (2!) = 120 / 2 = 60');
    expect(wordArrangements('MATHS').result!.working).toBe('All 5 letters are different: 5! = 120');
  });
  it('explains mistakes', () => {
    expect(parseCount('', '3').error).toBe('n must be a whole number, like 5.');
    expect(parseCount('5', '2.5').error).toBe('r must be a whole number, like 3.');
    expect(parseCount('0', '0').error).toBe('n must be between 1 and 30.');
    expect(parseCount('31', '2').error).toBe('n must be between 1 and 30.');
    expect(parseCount('5', '31').error).toBe('r must be at most 30.');
    expect(parseCount(' 5 ', '3')).toEqual({ n: 5, r: 3 });
    expect(wordArrangements(' ').error).toBe('Type a word, like LETTER.');
    expect(wordArrangements('two words').error).toBe('Use letters and digits only, with no spaces.');
    expect(wordArrangements('A'.repeat(21)).error).toBe('Use at most 20 letters.');
  });
  it('identities hold for every n and r up to 14', () => {
    for (let n = 1; n <= 14; n++) {
      let rowSum = 0n;
      for (let r = 0; r <= n; r++) {
        const c = value(n, r, 'combinations').value;
        rowSum += c;
        expect(c).toBe(value(n, n - r, 'combinations').value);
        expect(value(n, r, 'permutations').value).toBe(c * factorialBig(r));
        if (n > 1 && r >= 1 && r < n) expect(c).toBe(value(n - 1, r - 1, 'combinations').value + value(n - 1, r, 'combinations').value);
        // Stars and bars equals choosing r from n + r − 1.
        if (n + r - 1 >= 1 && n + r - 1 <= 30) expect(value(n, r, 'combRepeat').value).toBe(value(n + r - 1, r, 'combinations').value);
      }
      expect(rowSum).toBe(2n ** BigInt(n));
    }
  });
  it('derangements and word counts match brute force', () => {
    const perms = (xs: string[]): string[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
    for (let n = 1; n <= 7; n++) {
      const base = Array.from({ length: n }, (_, i) => String(i));
      const count = perms(base).filter((p) => p.every((x, i) => x !== base[i])).length;
      expect(derangementsBig(n)).toBe(BigInt(count));
    }
    for (const w of ['AAB', 'ABBA', 'BANANA', 'LEVEL', 'ABCDE', 'AAAAA', 'NOON12']) {
      const distinct = new Set(perms(w.split('')).map((p) => p.join(''))).size;
      expect(wordArrangements(w).result!.value).toBe(BigInt(distinct));
    }
  });
});
