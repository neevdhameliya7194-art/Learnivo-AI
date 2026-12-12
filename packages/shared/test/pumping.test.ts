import { describe, expect, it } from 'vitest';
import { inPumpLanguage, parsePumping, PUMPING_LANGUAGES, pumpRuns, showPumpString, solvePumping, type PumpLangId } from '../src/pumping';

const run = (lang: PumpLangId, p: string, w: string) => {
  const parsed = parsePumping(lang, p, w);
  expect(parsed.error).toBeUndefined();
  return solvePumping(parsed.values!);
};

/** Membership written a second, independent way. */
function member(id: PumpLangId, s: string): boolean {
  const a = [...s].filter((ch) => ch === 'a').length;
  const b = s.length - a;
  const half = s.length / 2;
  switch (id) {
    case 'anbn':
      return s === 'a'.repeat(half) + 'b'.repeat(half);
    case 'equal':
      return a === b;
    case 'palin':
      return [...s].every((ch, i) => ch === s[s.length - 1 - i]);
    case 'ww':
      return Number.isInteger(half) && [...s.slice(0, half)].every((ch, i) => ch === s[half + i]);
    case 'square':
      return b === 0 && Array.from({ length: 30 }, (_, k) => k * k).includes(s.length);
    case 'prime':
      return b === 0 && s.length > 1 && Array.from({ length: s.length - 2 }, (_, k) => k + 2).every((d) => s.length % d !== 0);
    case 'astarbstar':
      return !s.includes('ba');
    case 'even':
      return s.length % 2 === 0;
  }
}

let seed = 12345;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const randomString = (len: number, alphabet: string) => Array.from({ length: len }, () => alphabet[Math.floor(rand() * alphabet.length)]).join('');

describe('pumping lemma', () => {
  it('refutes aⁿbⁿ with aaabbb and p = 3, every split broken by i = 0', () => {
    const r = run('anbn', '3', 'aaabbb');
    expect(r.splits).toHaveLength(6);
    expect(r.refuted).toBe(true);
    expect(r.splits.every((s) => s.breakI === 0)).toBe(true);
    expect(r.splits[0]!.note).toBe('x = ε, y = a, z = aabbb: i = 0 gives aabbb, not in the language because 2 a’s but 3 b’s.');
    expect(r.answer).toBe('All 6 splits of w = aaabbb break, so p = 3 is not a pumping length for aⁿbⁿ.');
    expect(r.lines[0]).toBe('The lemma lets the opponent choose any split with |xy| ≤ 3 and |y| ≥ 1: 6 splits for a string of 6 letters.');
  });

  it('needs larger i for primes: y = aa in a⁵ breaks only at i = 3', () => {
    const r = run('prime', '3', 'aaaaa');
    expect(r.refuted).toBe(true);
    expect(r.splits.map((s) => s.breakI)).toEqual([0, 3, 2, 0, 3, 0]);
    expect(r.splits[1]!.note).toBe('x = ε, y = aa, z = aaa: i = 3 gives aaaaaaaaa, not in the language because 9 is not prime.');
  });

  it('cannot refute the regular a*b*, and names the surviving split', () => {
    const r = run('astarbstar', '3', 'aabb');
    expect(r.refuted).toBe(false);
    expect(r.broken).toBe(2);
    expect(r.survivor).toMatchObject({ x: '', y: 'a', z: 'abb' });
    expect(r.answer).toBe('2 of 6 splits break, but x = ε, y = a, z = abb pumps for i = 0 to 5, so this w does not refute p = 3.');
    expect(r.lines[1]).toContain('The language a*b* is regular');
  });

  it('shows p = 1 is too small for even length, while p = 2 has a surviving split', () => {
    const one = run('even', '1', 'ab');
    expect(one.refuted).toBe(true);
    expect(one.answer).toBe('The only split of w = ab breaks, so p = 1 is not a pumping length for even length.');
    expect(one.lines[1]).toContain('p = 1 is just too small');
    const two = run('even', '2', 'abab');
    expect(two.refuted).toBe(false);
    expect(two.survivor).toMatchObject({ x: '', y: 'ab', z: 'ab' });
    expect(two.answer).toBe('2 of 3 splits break, but x = ε, y = ab, z = ab pumps for i = 0 to 5, so this w does not refute p = 2.');
    expect(run('astarbstar', '1', 'ab').answer).toBe('No split breaks: x = ε, y = a, z = b pumps for i = 0 to 3, so this w does not refute p = 1.');
    expect(run('astarbstar', '2', 'ab').answer).toBe('1 of 3 splits breaks, but x = ε, y = a, z = b pumps for i = 0 to 3, so this w does not refute p = 2.');
  });

  it('the textbook strings refute every non-regular language for every p that fits', () => {
    for (let p = 1; p <= 8; p++) {
      const a = 'a'.repeat(p);
      expect(run('anbn', String(p), a + 'b'.repeat(p)).refuted).toBe(true);
      expect(run('equal', String(p), a + 'b'.repeat(p)).refuted).toBe(true);
      expect(run('palin', String(p), a + 'b' + a).refuted).toBe(true);
      if (2 * p + 2 <= 24) expect(run('ww', String(p), a + 'b' + a + 'b').refuted).toBe(true);
      if (p * p <= 24 && p >= 2) expect(run('square', String(p), 'a'.repeat(p * p)).refuted).toBe(true);
      const q = [2, 3, 5, 7, 11, 13, 17, 19, 23].find((x) => x >= p + 2)!;
      expect(run('prime', String(p), 'a'.repeat(q)).refuted).toBe(true);
    }
  });

  it('a regular language is never refuted once p is big enough (300 random strings)', () => {
    for (let k = 0; k < 300; k++) {
      const p = 2 + Math.floor(rand() * 7);
      const len = p + Math.floor(rand() * (25 - p));
      const ab = 'a'.repeat(Math.floor(rand() * (len + 1)));
      expect(run('astarbstar', String(p), ab + 'b'.repeat(len - ab.length)).refuted).toBe(false);
      const even = randomString(len % 2 ? len - 1 : len, 'ab');
      if (even.length >= p) expect(run('even', String(p), even).refuted).toBe(false);
    }
  });

  it('every split is listed once, and each verdict agrees with a second membership test (random inputs)', () => {
    for (let k = 0; k < 400; k++) {
      const lang = PUMPING_LANGUAGES[Math.floor(rand() * PUMPING_LANGUAGES.length)]!;
      const p = 1 + Math.floor(rand() * 6);
      let w = '';
      for (let t = 0; t < 200 && !(w.length >= p && member(lang.id, w)); t++) w = randomString(p + Math.floor(rand() * 8), lang.alphabet);
      if (!(w.length >= p && member(lang.id, w))) continue;
      const r = run(lang.id, String(p), w);
      expect(r.splits).toHaveLength((p * (p + 1)) / 2);
      expect(new Set(r.splits.map((s) => `${s.x.length},${s.y.length}`)).size).toBe(r.splits.length);
      for (const s of r.splits) {
        expect(s.x + s.y + s.z).toBe(w);
        expect(s.x.length + s.y.length).toBeLessThanOrEqual(p);
        expect(s.y.length).toBeGreaterThanOrEqual(1);
        if (s.breakI === null) {
          for (let i = 0; i <= r.maxI; i++) expect(member(lang.id, s.x + s.y.repeat(i) + s.z)).toBe(true);
        } else {
          expect(s.breakI).not.toBe(1);
          expect(member(lang.id, s.pumped)).toBe(false);
          // Every i tried before the breaking one stays in the language.
          const earlier = s.breakI === 0 ? [] : [0, ...Array.from({ length: s.breakI - 2 }, (_, k) => k + 2)];
          for (const i of earlier) expect(member(lang.id, s.x + s.y.repeat(i) + s.z)).toBe(true);
        }
      }
      expect(r.refuted).toBe(r.splits.every((s) => s.breakI !== null));
    }
  });

  it('membership matches the independent version on random strings', () => {
    for (const lang of PUMPING_LANGUAGES) {
      for (let k = 0; k < 300; k++) {
        const s = randomString(Math.floor(rand() * 12), lang.alphabet);
        expect(inPumpLanguage(lang.id, s)).toBe(member(lang.id, s));
      }
    }
  });

  it('writes long strings as runs', () => {
    expect(pumpRuns('aaabba')).toBe('a³b²a');
    expect(pumpRuns('')).toBe('ε');
    expect(showPumpString('ab')).toBe('ab');
    expect(showPumpString('a'.repeat(12) + 'b'.repeat(10))).toBe('a¹²b¹⁰');
  });

  it('explains every mistake', () => {
    expect(parsePumping('nope' as PumpLangId, '3', 'ab').error).toBe('Choose a language.');
    expect(parsePumping('anbn', '0', 'ab').error).toBe('The pumping length p is a whole number from 1 to 8.');
    expect(parsePumping('anbn', '', 'ab').error).toBe('The pumping length p is a whole number from 1 to 8.');
    expect(parsePumping('anbn', '2.5', 'ab').error).toBe('The pumping length p is a whole number from 1 to 8.');
    expect(parsePumping('anbn', '9', 'ab').error).toBe('The pumping length p is a whole number from 1 to 8.');
    expect(parsePumping('anbn', '2', ' ').error).toBe('Type a string w from the language.');
    expect(parsePumping('prime', '2', 'aab').error).toBe('This language uses only the letter a, not "b".');
    expect(parsePumping('anbn', '2', 'abc').error).toBe('Use only the letters a and b, not "c".');
    expect(parsePumping('equal', '2', 'ab'.repeat(13)).error).toBe('Keep w to at most 24 letters.');
    expect(parsePumping('anbn', '4', 'ab').error).toBe('w must be at least p = 4 letters long; it has 2.');
    expect(parsePumping('anbn', '3', 'aab').error).toBe('aab is not in the language: 2 a’s but 1 b.');
    expect(parsePumping('anbn', '2', 'abab').error).toBe('abab is not in the language: a b comes before an a.');
    expect(parsePumping('ww', '2', 'aab').error).toBe('aab is not in the language: its length 3 is odd.');
    expect(parsePumping('square', '2', 'aaa').error).toBe('aaa is not in the language: 3 is not a perfect square.');
    expect(parsePumping('anbn', '2', 'A B').values).toEqual({ lang: 'anbn', p: 2, w: 'ab' });
  });
});
