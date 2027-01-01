import { describe, expect, it } from 'vitest';
import { BEAMSRCH_EXAMPLES, beamsrchScore, parseBeamsrch, solveBeamsrch, type BeamsrchFields, type BeamsrchInput } from '../src/beamsrch';

const base = BEAMSRCH_EXAMPLES[0]!.fields;
const run = (t: Partial<BeamsrchFields>) => {
  const p = parseBeamsrch({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveBeamsrch(p.values);
};
/** Every finished sentence, by plain recursion. */
const all = (v: BeamsrchInput, words: string[] = [], p = 1): { words: string[]; p: number }[] =>
  v.model.find((x) => x.word === (words.at(-1) ?? 'START'))!.next.flatMap((n) => (n.word === 'END' ? [{ words, p: p * n.p }] : words.length < v.most ? all(v, [...words, n.word], p * n.p) : []));

describe('beam search', () => {
  it('greedy choice misses the best sentence, a beam of two finds it', () => {
    const one = run({ width: '1' });
    expect(one.best!.words).toEqual(['the', 'cat']);
    expect(one.answer).toBe('The beam finds “the cat”, with chance 0.24. It misses the best one, “a bird”, with chance 0.38.');
    const two = run({});
    expect(two.greedy!.words).toEqual(['the', 'cat']);
    expect(two.best!.p).toBeCloseTo(0.38, 12);
    expect(two.answer).toBe('The beam finds “a bird”, with chance 0.38. No sentence scores higher.');
    expect(two.steps[1]!.note).toBe('Keep “a bird” (0.38), “the cat” (0.24). Drop the other 3.');
  });

  it('the length rule changes the winner', () => {
    expect(run(BEAMSRCH_EXAMPLES[2]!.fields).best!.words).toEqual(['rain']);
    const r = run(BEAMSRCH_EXAMPLES[3]!.fields);
    expect(r.best!.words).toEqual(['it', 'will', 'rain']);
    expect(beamsrchScore(r.best!, 1)).toBeCloseTo(Math.log(0.6 * 0.35 * 0.9 * 0.7) / 3, 12);
  });

  it('the exact best agrees with listing every sentence, on random models', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let missed = 0;
    let done = 0;
    for (let k = 0; k < 400; k++) {
      const names = ['a', 'b', 'c', 'd'];
      const row = (w: string) => {
        const next = [...names, ...(w === 'START' ? [] : ['END'])].filter(() => rnd() < 0.7);
        if (!next.length) next.push('a');
        const cuts = next.map(() => 1 + Math.floor(rnd() * 20));
        const sum = cuts.reduce((x, y) => x + y, 0);
        return `${w}: ${next.map((n, i) => `${n} ${(cuts[i]! / sum).toFixed(6)}`).join(', ')}`;
      };
      const width = 1 + Math.floor(rnd() * 5);
      const p = parseBeamsrch({ model: ['START', ...names].map(row).join('; '), width: String(width), most: String(1 + Math.floor(rnd() * 5)), power: ['0', '0.5', '1'][Math.floor(rnd() * 3)]! });
      if (!p.values) continue;
      done++;
      const r = solveBeamsrch(p.values);
      const list = all(p.values);
      const top = Math.max(...list.map((x) => beamsrchScore(x, p.values!.power)));
      expect(beamsrchScore(r.exact, p.values.power)).toBeCloseTo(top, 9);
      for (const x of r.finished) expect(list.some((y) => y.words.join() === x.words.join() && Math.abs(y.p - x.p) < 1e-12)).toBe(true);
      for (const s of r.steps) {
        expect(s.kept).toBeLessThanOrEqual(width);
        const least = Math.min(...s.tried.slice(0, s.kept).map((x) => x.p));
        for (const x of s.tried.slice(s.kept)) expect(x.p).toBeLessThanOrEqual(least + 1e-12);
      }
      if (!r.best || beamsrchScore(r.best, p.values.power) < top - 1e-9) missed++;
    }
    expect(done).toBeGreaterThan(300);
    expect(missed).toBeGreaterThan(20);
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<BeamsrchFields>) => parseBeamsrch({ ...base, ...t }).error;
    expect(bad({ width: '6' })).toBe('The beam keeps 1 to 5 openings (a whole number).');
    expect(bad({ most: '' })).toBe('A sentence has at most 1 to 5 words (a whole number).');
    expect(bad({ power: '2' })).toBe('The length rule is a number from 0 (off) to 1.');
    expect(bad({ model: 'START a 1' })).toBe('"START a 1" should look like: the: cat 0.6, dog 0.4');
    expect(bad({ model: 'END: a 1' })).toBe('Nothing can follow END.');
    expect(bad({ model: 'START: a 1; a: END 1; a: END 1' })).toBe('"a" is listed twice.');
    expect(bad({ model: 'START: a 2' })).toBe('"a 2" should be a word and a chance up to 1, such as cat 0.6.');
    expect(bad({ model: 'START: a 1; a: START 1' })).toBe('START cannot come after another word.');
    expect(bad({ model: 'START: END 1' })).toBe('A sentence needs at least one word, so END cannot come first.');
    expect(bad({ model: 'START: a 0.5, a 0.5' })).toBe('After "START", "a" is listed twice.');
    expect(bad({ model: 'START: a 0.5' })).toBe('The chances after "START" must add up to 1.');
    expect(bad({ model: 'a: END 1' })).toBe('Say how a sentence can begin, such as START: the 0.6, a 0.4');
    expect(bad({ model: 'START: a 1' })).toBe('Say what can follow "a".');
    expect(bad({ model: 'START: letters 1; letters: END 1' })).toBe('Use words of at most 6 letters.');
    expect(bad({ model: `START: a 1; a: END 1; ${Array.from({ length: 13 }, (_, i) => `w${i}: END 1`).join('; ')}` })).toBe('Use at most 14 words.');
    expect(bad({ model: 'START: a 1; a: a 1' })).toBe('No sentence can end within 4 words.');
  });
});
