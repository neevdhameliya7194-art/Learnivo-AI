import { describe, expect, it } from 'vitest';
import { RABINKARP_EXAMPLES, parseRabinKarp, rabinKarpValue, solveRabinKarp, type RabinKarpCoding } from '../src/rabinkarp';

const run = (text: string, pattern: string, base = '10', mod = '13', coding: RabinKarpCoding = 'digits') => {
  const p = parseRabinKarp(text, pattern, base, mod, coding);
  if (!p.values) throw new Error(p.error);
  return solveRabinKarp(p.values);
};

/** The exact value of a window as a base-d number, with BigInt, then mod q. */
const exactHash = (s: string, d: number, q: number, coding: RabinKarpCoding) => {
  let x = 0n;
  for (const ch of s) x = x * BigInt(d) + BigInt(rabinKarpValue(ch, coding)!);
  return Number(x % BigInt(q));
};

/** Every place the pattern starts, found by plain comparison. */
const occurrences = (t: string, p: string) => {
  const out: number[] = [];
  for (let s = 0; s + p.length <= t.length; s++) if (t.slice(s, s + p.length) === p) out.push(s);
  return out;
};

/** Seeded random numbers so the random checks repeat exactly. */
const rng = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('Rabin–Karp string matching', () => {
  it('the textbook digits example: p = 7, h = 3, a match at shift 6 and a spurious hit at shift 12', () => {
    const e = RABINKARP_EXAMPLES[0];
    const r = run(e.text, e.pattern, e.base, e.mod, e.coding);
    expect(r.patternHash).toBe(7);
    expect(r.h).toBe(3);
    expect(r.matches).toEqual([6]);
    expect(r.spurious).toEqual([12]);
    expect(r.windows[0]!.hash).toBe(8);
    expect(r.windows[1]!.formula).toBe('(10 × (8 − 2 × 3) + 2) mod 13 = 22 mod 13 = 9');
    expect(r.windows[12]!.window).toBe('67399');
    expect(r.windows[12]!.note).toBe('Shift 12: window 67399, hash 7 = 7, but character 1 differs: a spurious hit (1 comparison wasted).');
    expect(r.comparisons).toBe(6);
    expect(r.naiveComparisons).toBe(21);
    expect(r.expectedSpurious).toBe(1.154);
    expect(r.answer).toBe('31415 occurs at shift 6. The hash matched at 2 shifts: 1 real match and 1 spurious hit (shift 12).');
  });

  it('ASCII codes with d = 256 and q = 101 find AABA three times with no spurious hits', () => {
    const e = RABINKARP_EXAMPLES[1];
    const r = run(e.text, e.pattern, e.base, e.mod, e.coding);
    expect(r.patternHash).toBe(79);
    expect(r.matches).toEqual([0, 9, 12]);
    expect(r.spurious).toEqual([]);
    expect(r.windows[1]!.formula).toBe('(256 × (79 − 65 × 5) + 65) mod 101 = −62911 mod 101 = 12');
    expect(r.answer).toBe('AABA occurs at shifts 0, 9 and 12. The hash matched at 3 shifts: 3 real matches and 0 spurious hits.');
  });

  it('letters a = 1 … z = 26: abra in abracadabra, with dabr a spurious hit for q = 7', () => {
    const e = RABINKARP_EXAMPLES[2];
    const r = run(e.text, e.pattern, e.base, e.mod, e.coding);
    expect(r.matches).toEqual([0, 7]);
    expect(r.spurious).toEqual([6]);
    expect(r.windows[6]!.window).toBe('dabr');
    expect(r.answer).toBe('abra occurs at shifts 0 and 7. The hash matched at 3 shifts: 2 real matches and 1 spurious hit (shift 6).');
  });

  it('a tiny modulus makes most windows spurious hits', () => {
    const e = RABINKARP_EXAMPLES[3];
    const r = run(e.text, e.pattern, e.base, e.mod, e.coding);
    expect(r.matches).toEqual([6]);
    expect(r.spurious.length).toBe(11);
    expect(r.comparisons).toBe(14);
  });

  it('no hits at all: nothing is compared', () => {
    const r = run('1234', '99', '10', '97');
    expect(r.matches).toEqual([]);
    expect(r.comparisons).toBe(0);
    expect(r.answer).toBe('99 does not occur in the text. No window hashed to the pattern hash, so no characters were compared at all.');
  });

  it('pattern as long as the text, and single characters', () => {
    expect(run('31415', '31415').matches).toEqual([0]);
    expect(run('31415', '31415').windows.length).toBe(1);
    const one = run('1111', '1', '10', '7');
    expect(one.matches).toEqual([0, 1, 2, 3]);
    expect(one.h).toBe(1);
  });

  it('random inputs: rolling hashes equal the exact hash, matches equal plain search, comparisons are right', () => {
    const r = rng(2026);
    const codings: RabinKarpCoding[] = ['digits', 'letters', 'ascii'];
    for (let k = 0; k < 400; k++) {
      const coding = codings[k % 3]!;
      const alphabet = coding === 'digits' ? '0123' : coding === 'letters' ? 'abc' : 'AB c';
      const n = 1 + Math.floor(r() * 30);
      const m = 1 + Math.floor(r() * Math.min(n, 6));
      const pick = () => alphabet[Math.floor(r() * alphabet.length)]!;
      const text = Array.from({ length: n }, pick).join('');
      const pattern = r() < 0.5 && n > m ? text.slice(2 % (n - m + 1), 2 % (n - m + 1) + m) : Array.from({ length: m }, pick).join('');
      const d = 2 + Math.floor(r() * 255);
      const q = 2 + Math.floor(r() * 996);
      const res = solveRabinKarp({ text, pattern, base: d, mod: q, coding });
      expect(res.patternHash).toBe(exactHash(pattern, d, q, coding));
      for (const w of res.windows) expect(w.hash).toBe(exactHash(w.window, d, q, coding));
      expect(res.matches).toEqual(occurrences(text, pattern));
      const hits = res.windows.filter((w) => w.hash === res.patternHash).map((w) => w.shift);
      expect([...res.matches, ...res.spurious].sort((a, b) => a - b)).toEqual(hits);
      // Every real match costs m comparisons; a spurious hit stops at the first mismatch.
      for (const w of res.windows) {
        if (w.match) expect(w.comparisons).toBe(m);
        else if (w.hit) expect(w.comparisons).toBe([...w.window].findIndex((ch, j) => ch !== pattern[j]) + 1);
        else expect(w.comparisons).toBe(0);
      }
      expect(res.comparisons).toBeLessThanOrEqual(res.naiveComparisons);
    }
  });

  it('flags a modulus that is not prime', () => {
    expect(run('1234', '23', '10', '13').modIsPrime).toBe(true);
    expect(run('1234', '23', '10', '12').modIsPrime).toBe(false);
  });

  it('letters are lower-cased and trimmed; ASCII keeps spaces', () => {
    expect(run('  AbRa ', 'ab', '26', '7', 'letters').input.text).toBe('abra');
    expect(run('a b', ' ', '256', '101', 'ascii').matches).toEqual([1]);
  });

  it('explains every mistake', () => {
    const err = (...a: Parameters<typeof parseRabinKarp>) => parseRabinKarp(...a).error;
    expect(err('', '1', '10', '13', 'digits')).toBe('Type the text to search.');
    expect(err('12', '', '10', '13', 'digits')).toBe('Type the pattern to find.');
    expect(err('1'.repeat(41), '1', '10', '13', 'digits')).toBe('Keep the text to 40 characters or fewer.');
    expect(err('1'.repeat(20), '1'.repeat(11), '10', '13', 'digits')).toBe('Keep the pattern to 10 characters or fewer.');
    expect(err('12', '123', '10', '13', 'digits')).toBe('The pattern is longer than the text, so it cannot occur.');
    expect(err('12a', '1', '10', '13', 'digits')).toBe('"a" in the text is not allowed: use only the digits 0 to 9.');
    expect(err('abc', 'a1', '26', '13', 'letters')).toBe('"1" in the pattern is not allowed: use only the letters a to z.');
    expect(err('abc', 'é', '256', '101', 'ascii')).toBe('"é" in the pattern is not allowed: use only printable ASCII characters.');
    expect(err('12', '1', 'ten', '13', 'digits')).toBe('The base d must be a whole number.');
    expect(err('12', '1', '10', '1.5', 'digits')).toBe('The modulus q must be a whole number.');
    expect(err('12', '1', '1', '13', 'digits')).toBe('Use a base d from 2 to 256.');
    expect(err('12', '1', '10', '1000', 'digits')).toBe('Use a modulus q from 2 to 997.');
  });
});
