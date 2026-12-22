import { describe, expect, it } from 'vitest';
import { parseTfidf, solveTfidf, type TfidfScale } from '../src/tfidf';

const base = { docs: 'new york times\nnew york post\nlos angeles times', query: 'new new times', scale: 'raw' as TfidfScale, dropStop: false };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseTfidf({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveTfidf(p.values);
};
const error = (f: Partial<typeof base>) => parseTfidf({ ...base, ...f }).error;

describe('TF-IDF and cosine similarity', () => {
  it('three newspapers worked by hand', () => {
    const r = run();
    const a = Math.log10(3 / 2);
    const b = Math.log10(3);
    expect(r.terms).toEqual(['new', 'york', 'times', 'post', 'los', 'angeles']);
    expect(r.df).toEqual([2, 2, 2, 1, 1, 1]);
    expect(r.idf[0]).toBeCloseTo(a, 12);
    // q = (2a, 0, a, 0, 0, 0); d1 = (a, a, a), d2 = (a, a, b), d3 = (a, b, b).
    const q = Math.sqrt(5) * a;
    expect(r.cosine[0]).toBeCloseTo(3 / Math.sqrt(15), 12);
    expect(r.cosine[1]).toBeCloseTo((2 * a * a) / (q * Math.sqrt(2 * a * a + b * b)), 12);
    expect(r.cosine[2]).toBeCloseTo((a * a) / (q * Math.sqrt(a * a + 2 * b * b)), 12);
    expect(r.ranking).toEqual([0, 1, 2]);
    expect(r.answer).toBe('Document 1 matches best, with a cosine of 0.7746. Document 2 comes next with 0.2926.');
  });

  it('random texts against vectors kept in dictionaries', () => {
    let seed = 3;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    const vocab = 'ant bee cat dog elk fox gnu hen'.split(' ');
    const words = (n: number) => Array.from({ length: n }, () => vocab[rnd(vocab.length)]!);
    for (let t = 0; t < 300; t++) {
      const docs = Array.from({ length: 2 + rnd(5) }, () => words(1 + rnd(10)));
      const query = words(1 + rnd(5));
      const scale: TfidfScale = rnd(2) ? 'raw' : 'log';
      const r = solveTfidf({ docs, query, scale });
      const vec = (ws: string[]) => {
        const m: Record<string, number> = {};
        for (const w of ws) m[w] = (m[w] ?? 0) + 1;
        for (const w of Object.keys(m)) {
          const holds = docs.filter((d) => d.includes(w)).length;
          m[w] = holds ? (scale === 'raw' ? m[w]! : 1 + Math.log(m[w]!) / Math.LN10) * (Math.log(docs.length / holds) / Math.LN10) : 0;
        }
        return m;
      };
      const q = vec(query);
      docs.forEach((d, i) => {
        const v = vec(d);
        const dot = Object.keys(q).reduce((s, w) => s + q[w]! * (v[w] ?? 0), 0);
        const len = (m: Record<string, number>) => Math.hypot(...Object.values(m));
        expect(r.cosine[i]).toBeCloseTo(dot > 1e-15 ? dot / (len(q) * len(v)) : 0, 9);
        expect(r.cosine[i]).toBeLessThanOrEqual(1);
      });
      r.ranking.slice(1).forEach((d, i) => expect(r.cosine[d]!).toBeLessThanOrEqual(r.cosine[r.ranking[i]!]! + 1e-12));
    }
  });

  it('writing a document twice changes its length but not its cosine', () => {
    const one = run({ docs: 'cats chase mice\ndogs chase cats often\nbirds sing', query: 'cats mice' });
    const two = run({ docs: 'cats chase mice cats chase mice\ndogs chase cats often\nbirds sing', query: 'cats mice' });
    expect(two.lengths[0]).toBeCloseTo(2 * one.lengths[0]!, 12);
    expect(two.cosine[0]).toBeCloseTo(one.cosine[0]!, 12);
  });

  it('words in every document or in none, ties, stop words and logarithmic counts', () => {
    const all = run({ docs: 'the cat\nthe dog', query: 'the zebra' });
    expect(all.answer).toBe('No document matches: every word searched for is in no document or in all of them.');
    expect(all.lines).toEqual(['idf(the) = log₁₀(2/2) = 0: it is in 2 of 2 documents.', 'the is in every document, so its idf is 0 and it helps nobody.', 'zebra is in no document and is left out.']);
    expect(run({ docs: 'red car\nred car\nblue sky', query: 'car' }).answer).toBe('Documents 1 and 2 tie for first place with a cosine of 0.7071.');
    expect(run({ docs: 'the cat\nthe dog', query: 'the cat', dropStop: true }).terms).toEqual(['cat', 'dog']);
    expect(run({ docs: 'x x x x x x x x x x\ny', query: 'x', scale: 'log' }).weights[0]![0]).toBeCloseTo(2 * Math.log10(2), 12);
  });

  it('explains every mistake', () => {
    expect(error({ docs: 'only one' })).toBe('Type 2 to 6 documents, one on each line.');
    expect(error({ docs: 'fine\nthe of', dropStop: true })).toBe('Document 2 has no words left to count.');
    expect(error({ docs: `ok\n${'word '.repeat(31)}` })).toBe('Document 2 has 31 words. Keep each one to 30.');
    expect(error({ docs: `${Array.from({ length: 25 }, (_, i) => `a${i}`).join(' ')}\n${Array.from({ length: 25 }, (_, i) => `b${i}`).join(' ')}` })).toBe('Keep the documents to 40 different words in all.');
    expect(error({ query: ' ?' })).toBe('Type at least one word to search for.');
    expect(error({ query: 'a b c d e f g h i' })).toBe('Keep the search to 8 words.');
  });
});
