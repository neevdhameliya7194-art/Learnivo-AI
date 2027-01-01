import { describe, expect, it } from 'vitest';
import { NGRAMLM_EXAMPLES, parseNgramLm, solveNgramLm, type NgramLmFields } from '../src/ngramlm';

const base = NGRAMLM_EXAMPLES[0]!.fields;
const run = (f: Partial<NgramLmFields> = {}) => {
  const p = parseNgramLm({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveNgramLm(p.values);
};
const err = (f: Partial<NgramLmFields>) => parseNgramLm({ ...base, ...f }).error;
let seed = 29;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
const sentence = () => Array.from({ length: 1 + rnd(6) }, () => 'abcde'[rnd(5)]).join(' ');

describe('Bigram language model', () => {
  it('worked by hand: 3/4 · 1/3 · 1/2 · 1', () => {
    const r = run();
    expect(r.steps.map((s) => s.p)).toEqual([3 / 4, 1 / 3, 1 / 2, 1]);
    expect(r.probability).toBeCloseTo(1 / 8, 12);
    expect(r.perplexity).toBeCloseTo(8 ** 0.25, 12);
    expect(r.answer).toBe('Probability 0.125, perplexity 1.682: on average, as hard to guess as a choice among 1.682 equally likely words.');
  });

  it('one unseen pair makes the perplexity infinite, and smoothing repairs it', () => {
    const r = run(NGRAMLM_EXAMPLES[1]!.fields);
    expect([r.probability, r.perplexity]).toEqual([0, Infinity]);
    expect(r.answer).toContain('flows never follows voltage');
    // V: the, current, flows, voltage, drops, a, rises, end, unknown = 9.
    const s = run(NGRAMLM_EXAMPLES[2]!.fields);
    expect(s.vocabulary).toHaveLength(9);
    expect(s.steps.map((q) => q.p)).toEqual([4 / 13, 2 / 12, 1 / 11, 2 / 10]);
  });

  it('after every word the probabilities add up to 1', () => {
    for (let t = 0; t < 200; t++) {
      const text = Array.from({ length: 1 + rnd(5) }, sentence).join('\n');
      const words = [...new Set(text.split(/\s+/))];
      for (const k of ['0.1', '1', '3']) {
        const v = parseNgramLm({ text, test: 'a', smooth: true, k }).values!;
        const h = words[rnd(words.length)]!;
        // P(w | h) for every w, read from two-word tests; the end mark comes from the test "h".
        const probs = [...words, 'zzz'].map((w) => solveNgramLm({ ...v, test: [h, w] }).steps[1]!.p);
        const end = solveNgramLm({ ...v, test: [h] }).steps[1]!.p;
        expect(probs.reduce((a, b) => a + b, end)).toBeCloseTo(1, 10);
      }
    }
  });

  it('counts agree with searching the text itself', () => {
    for (let t = 0; t < 200; t++) {
      const lines = Array.from({ length: 1 + rnd(5) }, sentence);
      const marked = lines.map((l) => ` <s> ${l} </s> `);
      const r = run({ text: lines.join('\n'), test: sentence() });
      for (const s of r.steps) {
        let pair = 0;
        for (const m of marked) for (let i = 0; i < m.length; i++) if (m.startsWith(` ${s.before} ${s.word} `, i)) pair++;
        expect(s.pair).toBe(pair);
      }
    }
  });

  it('much smoothing makes every word equally likely, so the perplexity comes close to V', () => {
    const v = parseNgramLm(base).values!;
    const r = solveNgramLm({ ...v, k: 1e7 });
    expect(r.perplexity).toBeCloseTo(9, 4);
  });

  it('training text is less surprising than the same words shuffled', () => {
    const v = { smooth: true, k: '1' };
    expect(run({ ...v, test: 'the current drops' }).perplexity).toBeLessThan(run({ ...v, test: 'drops the current' }).perplexity);
    expect(run({ ...v, test: 'the magnet rises' }).unknown).toEqual(['magnet']);
  });

  it('clear mistakes', () => {
    expect(err({ text: '' })).toBe('Type 1 to 8 training sentences, one on each line.');
    expect(err({ test: '.' })).toBe('Type a sentence to test.');
    expect(err({ test: 'a a a a a a a a a a a' })).toBe('The test sentence is too long; use at most 10 words.');
    expect(err({ text: 'ok\nso @you' })).toBe('Sentence 2: "@you" is not a word of up to 14 English letters or digits.');
    expect(err({ smooth: true, k: '0' })).toBe('k must be a number above 0 and up to 10.');
  });
});
