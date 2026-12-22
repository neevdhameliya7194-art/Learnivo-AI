import { describe, expect, it } from 'vitest';
import { checkDebruijnRing, countDebruijnRings, debruijnWords, parseDebruijn, showDebruijnCount, solveDebruijn } from '../src/debruijn';

const run = (k: number, n: number, own = '') => {
  const p = parseDebruijn({ k: String(k), n: String(n), own });
  if (!p.values) throw new Error(p.error);
  return solveDebruijn(p.values);
};
const error = (k: string, n: string, own = '') => parseDebruijn({ k, n, own }).error;

describe('De Bruijn sequences', () => {
  it('k = 2, n = 3: the textbook ring 00111010 and its line of 10', () => {
    const r = run(2, 3);
    expect(r.ring).toBe('00111010');
    expect(r.line).toBe('0011101000');
    expect(r.steps.map((s) => s.word)).toEqual(['001', '011', '111', '110', '101', '010', '100', '000']);
    expect(r.steps[3]!.refused).toEqual(['111']);
    expect(r.steps[3]!.note).toBe('The last 2 letters are 11. 111 is already used, so write 0. New word: 110 (4 of 8).');
    expect(r.answer).toBe('The ring 00111010 holds all 8 words of 3 letters, each exactly once. Typing it as a line takes 10 key presses instead of 24.');
  });

  it('every allowed size: each word read straight off the line exactly once, and the walk is a closed Euler circuit', () => {
    let sizes = 0;
    for (let k = 2; k <= 4; k++)
      for (let n = 2; n <= 6; n++) {
        if (k ** n > 64) continue;
        sizes++;
        const r = run(k, n);
        const read = Array.from({ length: r.line.length - n + 1 }, (_, i) => r.line.slice(i, i + n));
        expect([...read].sort()).toEqual(debruijnWords(k, n));
        expect(r.steps).toHaveLength(k ** n);
        r.steps.forEach((s, i) => expect(s.word.slice(1)).toBe(r.steps[(i + 1) % r.steps.length]!.node));
        expect(checkDebruijnRing(r.ring, k, n).perfect).toBe(true);
        // One letter less can never do.
        expect(checkDebruijnRing(r.ring.slice(1), k, n).missing.length).toBeGreaterThan(0);
      }
    expect(sizes).toBe(9);
  });

  it('the number of rings agrees with trying every string', () => {
    for (const [k, n] of [[2, 2], [2, 3], [2, 4], [3, 2]] as const) {
      const len = k ** n;
      const found = new Set<string>();
      for (let i = 0; i < k ** len; i++) {
        const s = i.toString(k).padStart(len, '0');
        if (!checkDebruijnRing(s, k, n).perfect) continue;
        found.add(Array.from({ length: len }, (_, j) => s.slice(j) + s.slice(0, j)).sort()[0]!);
      }
      expect(found.size).toBe(countDebruijnRings(k, n));
    }
    expect(countDebruijnRings(2, 5)).toBe(2048);
    expect(countDebruijnRings(2, 6)).toBe(67108864);
    expect(showDebruijnCount(countDebruijnRings(4, 3))).toBe('about 1.893 × 10²⁰');
  });

  it("checks the student's own ring", () => {
    expect(run(2, 3, '0001 0111').check!.text).toBe('Your ring is a De Bruijn sequence: all 8 words appear exactly once.');
    expect(run(2, 3, '00011011').check).toMatchObject({ missing: ['010', '111'], repeated: ['011', '110'], perfect: false });
    expect(run(2, 3, '000111').check!.text).toBe('Your ring of 6 is not a De Bruijn sequence. Missing: 010, 101. No word is repeated.');
    expect(run(2, 2, '001101').check!.text).toBe('Your ring of 6 is not a De Bruijn sequence. No word is missing. Met more than once: 01, 10.');
    expect(run(2, 6, '000000').check!.text).toContain('and 55 more');
    expect(run(2, 3).check).toBeNull();
  });

  it('explains every mistake', () => {
    expect(error('5', '2')).toBe('The number of letters must be a whole number from 2 to 4.');
    expect(error('two', '2')).toContain('number of letters');
    expect(error('2', '1')).toBe('The word length must be a whole number from 2 to 6.');
    expect(error('3', '4')).toBe('3 letters and words of 4 make 81 words. This page draws up to 64, so make one of them smaller.');
    expect(error('2', '3', '0102')).toBe('"2" is not one of the letters 0 to 1.');
    expect(error('2', '3', '01')).toBe('Your ring needs at least 3 letters, the length of one word.');
    expect(error('2', '3', '01'.repeat(41))).toBe('Keep your ring to 80 letters.');
  });
});
