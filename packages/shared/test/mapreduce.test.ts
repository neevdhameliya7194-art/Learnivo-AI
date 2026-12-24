import { describe, expect, it } from 'vitest';
import { mapReduceHash, parseMapReduce, solveMapReduce } from '../src/mapreduce';

const run = (...a: Parameters<typeof parseMapReduce>) => {
  const p = parseMapReduce(...a);
  if (!p.values) throw new Error(p.error);
  return solveMapReduce(p.values);
};

describe('MapReduce word count', () => {
  it('the usual deer, bear, river example', () => {
    const r = run('Deer Bear River | Car Car River | Deer Car Bear', '3', false);
    const totals = Object.fromEntries(r.reduced.flat().map((x) => [x.key, x.total]));
    expect(totals).toEqual({ bear: 2, car: 3, deer: 2, river: 2 });
    expect([r.emitted, r.shuffled, r.withCombiner]).toEqual([9, 9, 8]);
    expect(r.answer).toBe('9 words give 4 different words; 9 pairs cross the network (a combiner would cut this to 8). Most frequent: "car", 3 times.');
    const c = run('Deer Bear River | Car Car River | Deer Car Bear', '3', true);
    expect(c.shuffled).toBe(8);
    expect(c.reduced.flat().find((x) => x.key === 'car')!.values.sort()).toEqual([1, 2]);
    expect(c.answer).toBe('9 words give 4 different words; 8 pairs cross the network with the combiner instead of 9. Most frequent: "car", 3 times.');
    expect(mapReduceHash('car')).toBe(3 + 1 + 18);
    expect(mapReduceHash('a1')).toBe(2);
  });

  it('counts match a plain count, with or without the combiner, on random text', () => {
    const vocab = ['data', 'big', 'map', 'key', 'sort', 'node', 'disk', 'x1'];
    let seed = 9;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 150; t++) {
      const splits = Array.from({ length: 1 + rnd(5) }, () => Array.from({ length: 1 + rnd(9) }, () => vocab[rnd(vocab.length)]!));
      const text = splits.map((s) => s.join(' ')).join(' | ');
      const R = 1 + rnd(5);
      const plain: Record<string, number> = {};
      for (const w of splits.flat()) plain[w] = (plain[w] ?? 0) + 1;
      const distinct = splits.reduce((a, s) => a + new Set(s).size, 0);
      for (const comb of [false, true]) {
        const r = run(text, String(R), comb);
        expect(Object.fromEntries(r.reduced.flat().map((x) => [x.key, x.total]))).toEqual(plain);
        expect(r.reduced.flat().length).toBe(Object.keys(plain).length);
        expect(r.withCombiner).toBe(distinct);
        expect(r.load.reduce((a, b) => a + b, 0)).toBe(r.shuffled);
        expect(r.shuffled).toBe(comb ? distinct : splits.flat().length);
        r.reduced.forEach((ks, i) => ks.forEach((k) => expect(mapReduceHash(k.key) % R).toBe(i)));
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseMapReduce(' | ', '2', false).error).toBe('Type some words, with | between the input splits.');
    expect(parseMapReduce('a|b|c|d|e|f|g', '2', false).error).toBe('Use at most 6 input splits.');
    expect(parseMapReduce('a '.repeat(61), '2', false).error).toBe('Use at most 60 words in all.');
    expect(parseMapReduce('héllo', '2', false).error).toBe('"héllo" has a character that is not a letter a–z or a digit.');
    expect(parseMapReduce('abcdefghijklm', '2', false).error).toBe('"abcdefghijklm" is too long: use words of at most 12 letters.');
    expect(parseMapReduce('a', '6', false).error).toBe('The number of reducers must be a whole number from 1 to 5.');
    expect(parseMapReduce('a', '', false).error).toBe('The number of reducers must be a whole number from 1 to 5.');
  });
});
