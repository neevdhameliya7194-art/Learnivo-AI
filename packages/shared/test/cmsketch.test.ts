import { describe, expect, it } from 'vitest';
import { CMS_EXAMPLES, cmsCode, cmsHash, parseCms, solveCms } from '../src/cmsketch';

const base = CMS_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parseCms({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveCms(p.values);
};

describe('Count-min sketch', () => {
  it('the tea stall: every counter, and an estimate that is too high', () => {
    const r = run({});
    expect(r.table).toEqual([[7, 2, 0, 0, 1], [0, 6, 3, 1, 0]]);
    expect(r.queryCells).toEqual([0, 1]);
    expect(r.queryValues).toEqual([7, 6]);
    expect(r.answer).toBe('The sketch says “tea” came 6 times. It really came 4 times: other words share its counters.');
    expect(r.bound).toBeCloseTo((Math.E * 10) / 5, 12);
    expect(r.confidence).toBeCloseTo(1 - Math.exp(-2), 12);
  });

  it('the hash can be worked out by hand', () => {
    expect(cmsCode('a')).toBe(97);
    expect(cmsCode('ab')).toBe(97 * 31 + 98);
    expect(cmsHash('a', 0, 5)).toBe((17 * 97 + 5) % 5);
  });

  it('never too low, rows add up to the words seen, and it agrees with a sum over sharing words', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let t = 0; t < 200; t++) {
      const pool = Array.from({ length: 12 }, (_, i) => `w${i}`);
      const words = Array.from({ length: 1 + Math.floor(rnd() * 40) }, () => pool[Math.floor(rnd() * 12)]!);
      const [width, depth] = [2 + Math.floor(rnd() * 11), 1 + Math.floor(rnd() * 4)];
      const r = solveCms({ width, depth, words, query: 'w3' });
      for (const row of r.table) expect(row.reduce((s, v) => s + v, 0)).toBe(words.length);
      const by = Array.from({ length: depth }, (_, i) => words.filter((w) => cmsHash(w, i, width) === cmsHash('w3', i, width)).length);
      expect(r.estimate).toBe(Math.min(...by));
      for (const c of r.counts) {
        expect(c.real).toBe(words.filter((w) => w === c.word).length);
        expect(c.estimate).toBeGreaterThanOrEqual(c.real);
      }
    }
  });

  it('one step for each word, and wording for none and once', () => {
    const r = run({ words: 'tea', query: 'tea' });
    expect(r.steps).toHaveLength(1);
    expect(r.answer).toBe('The sketch says “tea” came once. That is exactly right.');
    expect(run({ ...CMS_EXAMPLES[2]! }).answer).toBe('The sketch says “milk” came 0 times. That is exactly right.');
    expect(run({ ...CMS_EXAMPLES[1]! }).answer).toBe('The sketch says “vada” came 2 times. It really came once: other words share its counters.');
    expect(run({ width: '2', depth: '1', words: 'tea coffee samosa vada', query: 'juice' }).answer).toContain('It really came not at all');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<typeof base>) => parseCms({ ...base, ...t }).error;
    expect(bad({ width: '1' })).toBe('Counters in a row: a whole number from 2 to 12.');
    expect(bad({ depth: '5' })).toBe('Rows: a whole number from 1 to 4.');
    expect(bad({ words: ' ' })).toBe('Type the words that arrive, such as tea coffee tea.');
    expect(bad({ words: 'a '.repeat(41) })).toBe('Use at most 40 words.');
    expect(bad({ query: 'tea milk' })).toBe('Ask for exactly one word.');
    expect(bad({ query: 'abcdefghijklmn' })).toBe('“abcdefghijkl…” is too long. Keep words to 12 characters.');
  });
});
