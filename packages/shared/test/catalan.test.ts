import { describe, expect, it } from 'vitest';
import { binomBig, catalanBig, parseCatalan, solveCatalan } from '../src/catalan';

const count = (n: string) => {
  const p = parseCatalan('count', n, '');
  if (!p.values) throw new Error(p.error);
  return solveCatalan(p.values);
};
const path = (w: string) => {
  const p = parseCatalan('path', '', w);
  if (!p.values) throw new Error(p.error);
  return solveCatalan(p.values);
};

/** Brute force: every string of n ( and n ), kept if it never dips below 0. */
function brute(n: number): string[] {
  const out: string[] = [];
  for (let m = 0; m < 1 << (2 * n); m++) {
    let h = 0;
    let ok = true;
    let s = '';
    for (let i = 2 * n - 1; i >= 0; i--) {
      const open = !((m >> i) & 1);
      s += open ? '(' : ')';
      h += open ? 1 : -1;
      if (h < 0) ok = false;
    }
    if (ok && h === 0) out.push(s);
  }
  return out;
}

describe('Catalan numbers', () => {
  it('gives the textbook sequence', () => {
    expect(Array.from({ length: 11 }, (_, i) => Number(catalanBig(i)))).toEqual([1, 1, 2, 5, 14, 42, 132, 429, 1430, 4862, 16796]);
    expect(catalanBig(30)).toBe(3814986502092304n);
    expect(binomBig(10, 5)).toBe(252n);
  });

  it('explains C5 by three routes', () => {
    const r = count('5');
    expect(r.answer).toBe('C₅ = 42: there are 42 balanced strings of 5 bracket pairs.');
    expect(r.lines[0]).toBe('Closed form: Cₙ = C(2n, n) ÷ (n + 1) = C(10, 5) ÷ 6 = 252 ÷ 6 = 42.');
    expect(r.lines[1]).toContain('Cₙ = 252 − 210 = 42');
    expect(r.lines[2]).toBe('Recurrence: C₅ = C₀C₄ + C₁C₃ + C₂C₂ + C₃C₁ + C₄C₀ = 14 + 5 + 4 + 5 + 14 = 42 (the first pair encloses i pairs and n − 1 − i follow it).');
    expect(r.lines[3]).toBe('Ratio: C₅ ÷ C₄ = 2(2n − 1) ÷ (n + 1) = 18/6.');
    expect(r.lines[5]).toContain('triangulations of a polygon with 7 sides');
    expect(r.ballot[5]![5]).toBe(42);
    expect(r.words).toEqual([]);
  });

  it('matches brute force, the ballot table and the recurrence', () => {
    for (let n = 0; n <= 8; n++) {
      const r = count(String(n));
      const b = brute(n);
      expect(BigInt(b.length)).toBe(r.value);
      expect(r.ballot[n]![n]).toBe(b.length);
      // Ballot numbers: (i − j + 1)/(i + 1) · C(i + j, j).
      r.ballot.forEach((row, i) => row.forEach((v, j) => expect(BigInt(v) * BigInt(i + 1)).toBe(BigInt(i - j + 1) * binomBig(i + j, j))));
      if (n <= 4) expect(r.words).toEqual(b);
      let s = 0n;
      for (let i = 0; i < n; i++) s += catalanBig(i) * catalanBig(n - 1 - i);
      if (n) expect(s).toBe(catalanBig(n));
      expect(binomBig(2 * n, n) - binomBig(2 * n, n + 1)).toBe(catalanBig(n));
    }
  });

  it('ranks every balanced string in order and reads its pairs', () => {
    for (let n = 1; n <= 6; n++) brute(n).forEach((w, i) => expect(path(w).rank).toBe(i + 1));
    const r = path('(()())()');
    expect(r.answer).toBe('Balanced: 4 pairs, string 7 of 14, deepest nesting 2.');
    expect(r.lines[1]).toBe('Heights: 0, 1, 2, 1, 2, 1, 0, 1, 0.');
    expect(r.lines[3]).toBe('Matching pairs (positions from 1): 1–6, 2–3, 4–5, 7–8.');
    expect(r.lines[2]).toContain('touches the axis 2 times, so it splits into 2 balanced blocks');
  });

  it('finds the first dip and reflects the rest', () => {
    const r = path('())(()');
    expect(r.answer).toBe('Not balanced: the path first dips below the axis at step 3.');
    expect(r.firstDip).toBe(3);
    expect(r.reflected).toEqual([0, 1, 0, -1, -2, -3, -2]);
    expect(r.lines[3]).toContain('ends at −2 with 2 ( and 4 )');
    // The reflection is a bijection: every bad string of 3 pairs maps to a distinct end at −2.
    const seen = new Set<string>();
    for (let m = 0; m < 64; m++) {
      const w = Array.from({ length: 6 }, (_, i) => ((m >> (5 - i)) & 1 ? ')' : '(')).join('');
      if (w.split('(').length - 1 !== 3) continue;
      const q = path(w);
      if (q.balanced) continue;
      expect(q.reflected[6]).toBe(-2);
      seen.add(q.reflected.join(','));
    }
    expect(BigInt(seen.size)).toBe(binomBig(6, 4));
    expect(path('(()').answer).toBe('Not balanced: 1 ( is never closed.');
    expect(path(')(').lines[2]).toBe('After step 1 the height is −1: a ) with no ( left to match, so the string is not balanced.');
  });

  it('rejects bad input with a reason', () => {
    expect(parseCatalan('count', '', '').error).toBe('Enter n, the number of pairs (0 to 30).');
    expect(parseCatalan('count', '2.5', '').error).toBe('"2.5" is not a whole number. Enter n from 0 to 30.');
    expect(parseCatalan('count', '31', '').error).toBe('n = 31 is too large here. Use 0 to 30.');
    expect(parseCatalan('path', '', '  ').error).toBe('Enter a string of brackets such as (()()).');
    expect(parseCatalan('path', '', '(]').error).toBe('"]" is not a bracket. Use only ( and ).');
    expect(parseCatalan('path', '', '()'.repeat(13)).error).toBe('That string has 26 brackets. Use at most 24.');
    expect(count('0').answer).toBe('C₀ = 1: there is 1 balanced string of 0 bracket pairs.');
    expect(count('30').lines[0]).toContain('3,814,986,502,092,304');
  });
});
