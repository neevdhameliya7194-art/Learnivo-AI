import { describe, expect, it } from 'vitest';
import { ASSOC_EXAMPLES, parseAssoc, solveAssoc, type AssocFields } from '../src/assocmem';

const base = ASSOC_EXAMPLES[0]!.fields;
const run = (f: Partial<AssocFields>) => {
  const p = parseAssoc({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveAssoc(p.values);
};

describe('Associative memory', () => {
  it('masks all but the first three bits', () => {
    const r = run({});
    expect(r.rows.map((x) => x.match)).toEqual([false, true, true, false]);
    expect(r.rows[0]!.wrong).toEqual([2]);
    expect([r.selected, r.comparators]).toEqual([3, 36]);
    expect(r.answer).toBe('2 words match: 2 and 3. They are read out one after another.');
  });

  it('one match, no match and an empty key', () => {
    expect(run({ key: '111111111', argument: '001010101' }).answer).toBe('Word 4 matches: 001010101.');
    expect(run({ key: '111111111' }).answer).toBe('No word matches the argument in the bits the key selects.');
    expect(run({ key: '000000000' }).answer).toBe('The key selects no bit, so every word matches.');
  });

  it('largest and smallest word, bit by bit', () => {
    const r = run({ words: '0110 1010 1001', argument: '0000', key: '0000' });
    expect(r.largest.map((p) => p.left)).toEqual([[1, 2], [1, 2], [1], [1]]);
    expect(r.largest.map((p) => p.note)).toEqual(['Bit 1: 2 words of 3 have a 1. Drop the other 1.', 'Bit 2: no word left has a 1. Keep all 2.', 'Bit 3: 1 word of 2 has a 1. Drop the other 1.', 'Bit 4: no word left has a 1. Keep the one word.']);
    expect(r.smallest.at(-1)!.left).toEqual([0]);
  });

  it('agrees with whole-number masking and comparing on random memories', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 500; k++) {
      const n = 2 + Math.floor(rnd() * 11);
      const word = () => Array.from({ length: n }, () => (rnd() < 0.5 ? '0' : '1')).join('');
      const words = Array.from({ length: 2 + Math.floor(rnd() * 11) }, word);
      const [argument, key] = [word(), word()];
      const r = solveAssoc({ words, argument, key });
      const v = words.map((w) => parseInt(w, 2));
      const [a, m] = [parseInt(argument, 2), parseInt(key, 2)];
      expect(r.matches).toEqual(v.flatMap((x, i) => (((x ^ a) & m) === 0 ? [i] : [])));
      const all = (x: number) => v.flatMap((y, i) => (y === x ? [i] : []));
      expect(r.largest.at(-1)!.left).toEqual(all(Math.max(...v)));
      expect(r.smallest.at(-1)!.left).toEqual(all(Math.min(...v)));
    }
  });

  it('clear mistakes', () => {
    const err = (f: Partial<AssocFields>) => parseAssoc({ ...base, ...f }).error;
    expect(err({ words: '101' })).toBe('Store 2 to 12 words of 0s and 1s.');
    expect(err({ words: '101 12' })).toBe('"12" is not made of 0s and 1s.');
    expect(err({ words: '1 0' })).toBe('A word has 2 to 12 bits.');
    expect(err({ words: '101 1100' })).toBe('All words need the same length. 1100 has 4 bits and the first word has 3.');
    expect(err({ argument: '101' })).toBe('The argument needs 9 bits, like the words.');
    expect(err({ key: '11100000x' })).toBe('The key needs 9 bits, like the words.');
    for (const e of ASSOC_EXAMPLES) expect(parseAssoc(e.fields).error).toBeUndefined();
  });
});
