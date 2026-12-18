import { describe, expect, it } from 'vitest';
import { BOYERMOORE_EXAMPLES, boyerMooreGoodShift, parseBoyerMoore, solveBoyerMoore, type BoyerMooreMode } from '../src/boyermoore';

const run = (text: string, pattern: string, mode: BoyerMooreMode = 'full') => {
  const p = parseBoyerMoore(text, pattern, mode);
  if (!p.values) throw new Error(p.error);
  return solveBoyerMoore(p.values);
};

/** The classic good-suffix preprocessing (Charras and Lecroq), written independently. */
const bmGs = (x: string) => {
  const m = x.length;
  const suff = new Array<number>(m).fill(0);
  suff[m - 1] = m;
  let g = m - 1;
  let f = 0;
  for (let i = m - 2; i >= 0; --i) {
    if (i > g && suff[i + m - 1 - f]! < i - g) suff[i] = suff[i + m - 1 - f]!;
    else {
      if (i < g) g = i;
      f = i;
      while (g >= 0 && x[g] === x[g + m - 1 - f]) --g;
      suff[i] = f - g;
    }
  }
  const gs = new Array<number>(m).fill(m);
  let j = 0;
  for (let i = m - 1; i >= 0; --i) if (suff[i] === i + 1) for (; j < m - 1 - i; ++j) if (gs[j] === m) gs[j] = m - 1 - i;
  for (let i = 0; i <= m - 2; ++i) gs[m - 1 - suff[i]!] = m - 1 - i;
  return gs;
};

const occurrences = (t: string, p: string) => {
  const out: number[] = [];
  for (let s = 0; s + p.length <= t.length; s++) if (t.slice(s, s + p.length) === p) out.push(s);
  return out;
};

const rng = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('Boyer–Moore string matching', () => {
  it('HERE IS A SIMPLE EXAMPLE: 5 alignments, 15 comparisons, a match at shift 17', () => {
    const e = BOYERMOORE_EXAMPLES[0];
    const r = run(e.text, e.pattern, e.mode);
    expect(r.matches).toEqual([17]);
    expect(r.alignments.map((a) => a.shift)).toEqual([0, 7, 9, 15, 17]);
    expect(r.alignments[2]!.badShift).toBe(3);
    expect(r.alignments[2]!.goodShift).toBe(6);
    expect(r.alignments[2]!.move).toBe(6);
    expect(r.goodSuffix).toEqual([6, 6, 6, 6, 6, 6, 1]);
    expect(r.comparisons).toBe(15);
    expect(r.naiveComparisons).toBe(27);
    expect(r.alignments[0]!.note).toBe('Shift 0: 1 comparison from the right, mismatch at pattern index 6 (text S, pattern E). Bad character: S is not in the pattern, so jump past it: 6 − (−1) = 7. Good suffix: no suffix has matched yet, so the good-suffix shift is 1. Shift by the larger, 7.');
    expect(r.answer).toBe('EXAMPLE occurs at shift 17. Boyer–Moore tried 5 alignments of the 18 possible and made 15 character comparisons; the naive method makes 27.');
  });

  it('GCAGAGAG: the good-suffix table of Charras and Lecroq, 7 1 … and the match at shift 5', () => {
    const e = BOYERMOORE_EXAMPLES[1];
    const r = run(e.text, e.pattern, e.mode);
    expect(r.goodSuffix).toEqual([7, 7, 7, 2, 7, 4, 7, 1]);
    expect(r.matchShift).toBe(7);
    expect(r.matches).toEqual([5]);
    expect(r.alignments[1]!.note).toContain('Good suffix: the matched suffix AG gives a good-suffix shift of 4.');
    expect(r.comparisons).toBe(17);
  });

  it('bad character only shifts by 1 after a match', () => {
    const e = BOYERMOORE_EXAMPLES[2];
    const r = run(e.text, e.pattern, e.mode);
    expect(r.matches).toEqual([9]);
    expect(r.alignments.map((a) => a.move)).toEqual([1, 3, 5, 1, 5, 5]);
    expect(r.alignments.every((a) => a.goodShift === null)).toBe(true);
    expect(r.alignments[3]!.note).toContain('there is no mismatch to use, so shift by 1');
  });

  it('Horspool uses the character under the last position, with the m − 1 − last table', () => {
    const e = BOYERMOORE_EXAMPLES[3];
    const r = run(e.text, e.pattern, e.mode);
    expect(r.horspoolTable).toEqual([
      { ch: 'a', shift: 3 },
      { ch: 'b', shift: 2 },
      { ch: 'r', shift: 1 },
    ]);
    expect(r.matches).toEqual([0, 7]);
    expect(r.alignments.map((a) => a.shift)).toEqual([0, 3, 7]);
    expect(r.alignments[1]!.note).toBe('Shift 3: 1 comparison from the right, mismatch at pattern index 3. Horspool looks at the text character under the last position, d: it is not in the pattern before the end, so shift m = 4.');
  });

  it('a last occurrence to the right of the mismatch gives a bad-character shift of 1', () => {
    const r = run('ABCXAB', 'XAB', 'bad');
    // Shift 0: C ≠ B at j = 2 and C is not in the pattern, so jump 3.
    expect(r.alignments[0]!.move).toBe(3);
    expect(r.matches).toEqual([3]);
    const s = run('AAB', 'BA', 'bad');
    // Shift 0: A = A, then A ≠ B at j = 0; last A is index 1 > 0, so the shift is 1.
    expect(s.alignments[0]!.badShift).toBe(1);
    expect(s.alignments[0]!.note).toContain('is to the right of the mismatch, so the rule gives only 1');
  });

  it('good-suffix shifts agree with the classic preprocessing on random patterns', () => {
    const r = rng(11);
    for (let t = 0; t < 400; t++) {
      const m = 1 + Math.floor(r() * 10);
      const p = Array.from({ length: m }, () => 'ab'[Math.floor(r() * 2)]).join('');
      const mine = Array.from({ length: m }, (_, j) => boyerMooreGoodShift(p, j));
      expect(mine, p).toEqual(bmGs(p));
      expect(boyerMooreGoodShift(p, -1), p).toBe(bmGs(p)[0]);
    }
  });

  it('every mode finds exactly the occurrences that plain comparison finds', () => {
    const r = rng(5);
    for (let t = 0; t < 600; t++) {
      const alpha = ['ab', 'abc', 'ACGT'][t % 3]!;
      const n = 1 + Math.floor(r() * 40);
      const m = 1 + Math.floor(r() * Math.min(n, 10));
      const text = Array.from({ length: n }, () => alpha[Math.floor(r() * alpha.length)]).join('');
      const pat = Array.from({ length: m }, () => alpha[Math.floor(r() * alpha.length)]).join('');
      for (const mode of ['full', 'bad', 'horspool'] as const) {
        const res = run(text, pat, mode);
        expect(res.matches, `${mode} ${text} ${pat}`).toEqual(occurrences(text, pat));
        expect(res.alignments.every((a) => a.move >= 1)).toBe(true);
      }
      // At each alignment the full algorithm moves at least as far as its bad-character shift.
      for (const a of run(text, pat, 'full').alignments) if (a.badShift !== null) expect(a.move).toBeGreaterThanOrEqual(a.badShift);
    }
  });

  it('a pattern as long as the text is tried once', () => {
    const r = run('hello', 'hello');
    expect(r.alignments.length).toBe(1);
    expect(r.answer).toBe('hello occurs at shift 0. Boyer–Moore tried 1 alignment of the 1 possible and made 5 character comparisons; the naive method makes 5.');
    expect(run('abc', 'x').answer).toBe('x does not occur in the text. Boyer–Moore tried 3 alignments of the 3 possible and made 3 character comparisons; the naive method makes 3.');
  });

  it('spaces count as characters', () => {
    const r = run('A B A B', ' B');
    expect(r.matches).toEqual([1, 5]);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseBoyerMoore('', 'a', 'full').error).toBe('Type the text to search.');
    expect(parseBoyerMoore('abc', '', 'full').error).toBe('Type the pattern to find.');
    expect(parseBoyerMoore('a'.repeat(41), 'a', 'full').error).toBe('Keep the text to 40 characters or fewer.');
    expect(parseBoyerMoore('a'.repeat(20), 'a'.repeat(11), 'full').error).toBe('Keep the pattern to 10 characters or fewer.');
    expect(parseBoyerMoore('ab', 'abc', 'full').error).toBe('The pattern is longer than the text, so it cannot occur.');
    expect(parseBoyerMoore('café', 'a', 'full').error).toBe('"é" in the text is not allowed: use only printable ASCII characters.');
    expect(parseBoyerMoore('abc', 'b\t', 'full').error).toBe('"\t" in the pattern is not allowed: use only printable ASCII characters.');
  });
});
