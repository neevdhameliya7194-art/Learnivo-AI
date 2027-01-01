import { describe, expect, it } from 'vitest';
import { parseInvIndex, solveInvIndex } from '../src/invindex';

const run = (...a: Parameters<typeof parseInvIndex>) => {
  const p = parseInvIndex(...a);
  if (!p.values) throw new Error(p.error);
  return solveInvIndex(p.values);
};

const DOCS = 'new home sales top forecasts; home sales rise in july; increase in home sales in july; july new home sales rise';

describe('Inverted index', () => {
  it('builds sorted posting lists, one entry per document however often the word repeats', () => {
    const r = run(DOCS, 'home');
    const get = (t: string) => r.index.find((p) => p.term === t)!.docs;
    expect(r.index.map((p) => p.term)).toEqual(['forecasts', 'home', 'in', 'increase', 'july', 'new', 'rise', 'sales', 'top']);
    expect(get('home')).toEqual([1, 2, 3, 4]);
    expect(get('in')).toEqual([2, 3]); // "in" is twice in document 3
    expect(get('july')).toEqual([2, 3, 4]);
    expect(get('new')).toEqual([1, 4]);
    expect(r.postings).toBe(4 + 4 + 3 + 2 + 2 + 2 + 1 + 1 + 1);
    expect(r.steps).toHaveLength(1);
    expect(r.answer).toBe('"home" matches documents 1, 2, 3 and 4 (4 of 4), found with 0 comparisons on the posting lists.');
  });

  it('AND: the textbook two-pointer intersection', () => {
    const r = run(DOCS, 'july and new');
    // [2,3,4] with [1,4]: 2>1, 2<4, 3<4, 4=4
    expect(r.steps.filter((s) => s.compared).map((s) => [s.i, s.j, s.out.join(',')])).toEqual([
      [0, 0, ''],
      [0, 1, ''],
      [1, 1, ''],
      [2, 1, '4'],
    ]);
    expect(r.steps[0]!.note).toBe('2 > 1: document 1 is missing from the first list. The second pointer moves.');
    expect(r.steps[3]!.note).toBe('4 = 4: document 4 is in both lists, so it goes to the result. Both pointers move.');
    expect(r.steps[4]!.note).toBe('One list is used up, so the merge stops. Result: 4.');
    expect(r.comparisons).toBe(4);
    expect(r.answer).toBe('"july AND new" matches document 4 (1 of 4), found with 4 comparisons on the posting lists.');
  });

  it('OR copies the tail, AND NOT drops shared documents, and queries chain left to right', () => {
    const or = run(DOCS, 'rise OR forecasts');
    expect(or.matches).toEqual([1, 2, 4]);
    expect(or.steps.at(-1)!.note).toBe('One list is used up. The rest of the first list (2, 4) is copied without comparing. Result: 1, 2, 4.');
    const not = run(DOCS, 'home AND NOT july');
    expect(not.matches).toEqual([1]);
    expect(not.queryText).toBe('home AND NOT july');
    const chain = run(DOCS, 'july AND rise OR top');
    expect(chain.matches).toEqual([1, 2, 4]);
    expect(chain.steps.at(-1)!.leftLabel).toBe('july AND rise');
    expect(new Set(chain.steps.map((s) => s.stage)).size).toBe(2);
  });

  it('a word in no document has an empty list', () => {
    const r = run(DOCS, 'home AND cricket');
    expect(r.matches).toEqual([]);
    expect(r.comparisons).toBe(0);
    expect(r.steps[0]!.note).toBe('One list is empty, so AND gives nothing. No comparison is needed.');
    expect(r.answer).toBe('"home AND cricket" matches no document (0 of 4), found with 0 comparisons on the posting lists.');
    expect(run(DOCS, 'cricket').steps[0]!.note).toBe('"cricket" is in no document, so its posting list is empty.');
    expect(run(DOCS, 'cricket OR top').matches).toEqual([1]);
  });

  it('agrees with reading every document, on random documents and queries', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const words = ['a', 'b', 'c', 'd', 'e', 'f'];
    const opsAll = ['AND', 'OR', 'AND NOT'] as const;
    for (let t = 0; t < 300; t++) {
      const docs = Array.from({ length: 2 + Math.floor(rnd() * 7) }, () => Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => words[Math.floor(rnd() * words.length)]!));
      const terms = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => words[Math.floor(rnd() * words.length)]!);
      const ops = terms.slice(1).map(() => opsAll[Math.floor(rnd() * 3)]!);
      const r = run(docs.map((d) => d.join(' ')).join('\n'), terms.map((x, k) => (k ? `${ops[k - 1]} ${x}` : x)).join(' '));
      const brute = docs
        .map((d, k) => [d, k + 1] as const)
        .filter(([d]) => {
          let v = d.includes(terms[0]!);
          ops.forEach((op, k) => {
            const has = d.includes(terms[k + 1]!);
            v = op === 'AND' ? v && has : op === 'OR' ? v || has : v && !has;
          });
          return v;
        })
        .map(([, k]) => k);
      expect(r.matches).toEqual(brute);
      expect(r.comparisons).toBe(r.steps.filter((s) => s.compared).length);
      // A merge never needs more comparisons than the two lists have entries.
      for (let st = 0; st < ops.length; st++) {
        const mine = r.steps.filter((s) => s.stage === st);
        expect(mine.filter((s) => s.compared).length).toBeLessThanOrEqual(Math.max(0, mine[0]!.left.length + mine[0]!.right.length - 1));
        expect(mine.at(-1)!.compared).toBe(false);
      }
      for (const p of r.index) expect([...p.docs].sort((x, y) => x - y)).toEqual(p.docs);
    }
  });

  it('clear mistakes', () => {
    expect(parseInvIndex('only one', 'one').error).toBe('Type at least 2 documents, one per line (or separated by ;).');
    expect(parseInvIndex('a;b;c;d;e;f;g;h;i', 'a').error).toBe('Use at most 8 documents.');
    expect(parseInvIndex('a b\n--- !!\nc', 'a').error).toBe('Document 2 has no words. Use letters or digits.');
    expect(parseInvIndex('a b c d e f g h i j k l m; b', 'a').error).toBe('Document 1 has 13 words. Use at most 12 in each.');
    expect(parseInvIndex(DOCS, '').error).toBe('Type a query, such as cat AND dog.');
    expect(parseInvIndex(DOCS, 'AND home').error).toBe('A query starts with a word, not with AND, OR or NOT.');
    expect(parseInvIndex(DOCS, 'home sales').error).toBe('Put AND, OR or AND NOT between "home" and "sales".');
    expect(parseInvIndex(DOCS, 'home NOT sales').error).toBe('NOT needs AND before it: write cat AND NOT dog.');
    expect(parseInvIndex(DOCS, 'home AND OR sales').error).toBe('"OR" cannot follow an operator here. Write a word after AND.');
    expect(parseInvIndex(DOCS, 'home AND').error).toBe('The query ends with AND. Write a word after it.');
    expect(parseInvIndex(DOCS, 'home AND ***').error).toBe('"***" is not a single word. Use letters or digits.');
    expect(parseInvIndex(DOCS, 'a AND b AND c AND d AND e').error).toBe('Use at most 4 words in the query.');
  });
});
