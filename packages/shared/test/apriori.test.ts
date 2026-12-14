import { describe, expect, it } from 'vitest';
import { parseApriori, solveApriori, supportCount } from '../src/apriori';

const HAN = 'I1 I2 I5\nI2 I4\nI2 I3\nI1 I2 I4\nI1 I3\nI2 I3\nI1 I3\nI1 I2 I3 I5\nI1 I2 I3';
const BASKET = 'bread, milk\nbread, diaper, beer, eggs\nmilk, diaper, beer, cola\nbread, milk, diaper, beer\nbread, milk, diaper, cola';

const run = (t: string, s: string, c: string) => {
  const p = parseApriori(t, s, c);
  if (!p.values) throw new Error(p.error);
  return solveApriori(p.values);
};

/** Brute force: every non-empty subset of the items and its support count. */
function bruteFrequent(transactions: string[][], minSupport: number): Map<string, number> {
  const items = [...new Set(transactions.flat())].sort();
  const out = new Map<string, number>();
  for (let mask = 1; mask < 1 << items.length; mask++) {
    const set = items.filter((_, i) => mask & (1 << i));
    const c = supportCount(transactions, set);
    if (c >= minSupport) out.set(set.join(','), c);
  }
  return out;
}

describe('Apriori', () => {
  it('Han and Kamber’s nine transactions, minimum support 2: candidates, pruning and L3', () => {
    const r = run(HAN, '2', '70');
    expect(r.levels.map((l) => l.frequent.length)).toEqual([5, 6, 2, 0]);
    expect(r.levels[1]!.frequent.map((s) => s.join(''))).toEqual(['i1i2', 'i1i3', 'i1i5', 'i2i3', 'i2i4', 'i2i5']);
    expect(r.levels[2]!.frequent.map((s) => s.join(''))).toEqual(['i1i2i3', 'i1i2i5']);
    // Join makes six 3-candidates; four are pruned without counting.
    const c3 = r.levels[2]!.candidates;
    expect(c3.length).toBe(6);
    expect(c3.filter((c) => c.state === 'pruned').map((c) => c.items.join(''))).toEqual(['i1i3i5', 'i2i3i4', 'i2i3i5', 'i2i4i5']);
    expect(c3.find((c) => c.items.join('') === 'i2i3i4')!.badSubset).toEqual(['i3', 'i4']);
    // C4 = {I1, I2, I3, I5} is pruned because {I2, I3, I5} is not frequent.
    expect(r.levels[3]!.candidates).toEqual([{ items: ['i1', 'i2', 'i3', 'i5'], count: null, state: 'pruned', badSubset: ['i2', 'i3', 'i5'] }]);
    // Rules from {I1, I2, I5} at 70 %: I1∧I5 → I2, I2∧I5 → I1 and I5 → I1∧I2 are 100 %.
    const fromI125 = r.strong.filter((x) => x.supportCount === 2 && [...x.from, ...x.to].sort().join('') === 'i1i2i5');
    expect(fromI125.map((x) => `${x.from.join('')}>${x.to.join('')}`).sort()).toEqual(['i1i5>i2', 'i2i5>i1', 'i5>i1i2']);
    expect(r.answer).toBe('9 transactions, minimum support 2 (22.22 %): 13 frequent itemsets, the largest with 3 items, {i1, i2, i3}. 6 of 24 rules reach 70 % confidence; the strongest is {i5} → {i1, i2}: confidence 100 %, lift 2.25.');
  });

  it('market baskets, minimum support 3 and confidence 60 %', () => {
    const r = run(BASKET, '3', '60');
    expect(r.frequent.length).toBe(8);
    const rule = r.rules.find((x) => x.from.join() === 'diaper' && x.to.join() === 'beer')!;
    expect(rule.confidence).toBeCloseTo(0.75, 12);
    expect(rule.lift).toBeCloseTo(1.25, 12);
    expect(rule.support).toBeCloseTo(0.6, 12);
    const bm = r.rules.find((x) => x.from.join() === 'bread' && x.to.join() === 'milk')!;
    expect(bm.lift).toBeCloseTo(0.9375, 12);
    expect(r.levels[2]!.candidates).toEqual([{ items: ['bread', 'diaper', 'milk'], count: 2, state: 'infrequent' }]);
    expect(r.answer).toBe('5 transactions, minimum support 3 (60 %): 8 frequent itemsets, the largest with 2 items, {beer, diaper}. 8 of 8 rules reach 60 % confidence; the strongest is {beer} → {diaper}: confidence 100 %, lift 1.25.');
  });

  it('answers for no rules, no strong rules and no frequent itemsets', () => {
    expect(run(BASKET, '4', '60').answer).toBe('5 transactions, minimum support 4 (80 %): 3 frequent itemsets, all single items. No rules: a rule needs a frequent itemset of 2 or more items.');
    expect(run(BASKET, '5', '60').answer).toBe('5 transactions, minimum support 5 (100 %): no item is in 5 or more transactions, so there are no frequent itemsets.');
    expect(run(BASKET, '3', '90').answer).toBe('5 transactions, minimum support 3 (60 %): 8 frequent itemsets, the largest with 2 items, {beer, diaper}. 1 of 8 rules reaches 90 % confidence; the strongest is {beer} → {diaper}: confidence 100 %, lift 1.25.');
    expect(run('a b\na\nb', '1', '80').answer).toBe('3 transactions, minimum support 1 (33.33 %): 3 frequent itemsets, the largest with 2 items, {a, b}. None of the 2 rules reaches 80 % confidence; the best is {a} → {b} at 50 %.');
    expect(run('x', '1', '50').answer).toBe('1 transaction, minimum support 1 (100 %): 1 frequent itemset, a single item. No rules: a rule needs a frequent itemset of 2 or more items.');
  });

  it('random data: the frequent itemsets and rules match brute force over every subset', () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    for (let trial = 0; trial < 150; trial++) {
      const nt = 3 + Math.floor(rnd() * 10);
      const text = Array.from({ length: nt }, () => {
        const t = names.filter(() => rnd() < 0.45);
        return (t.length ? t : ['a']).join(' ');
      }).join('\n');
      const min = 1 + Math.floor(rnd() * Math.min(4, nt));
      const r = run(text, String(min), '50');
      const brute = bruteFrequent(r.input.transactions, min);
      expect(new Map(r.frequent.map((f) => [f.items.join(','), f.count]))).toEqual(brute);
      // Every counted candidate has the right count; every pruned one has an infrequent subset.
      for (const l of r.levels)
        for (const c of l.candidates) {
          if (c.state === 'pruned') expect(brute.has(c.badSubset!.join(','))).toBe(false);
          else expect(c.count).toBe(supportCount(r.input.transactions, c.items));
        }
      // Rules: one per (frequent itemset, non-empty proper antecedent), confidence = sup(all)/sup(from).
      const expected = [...brute.entries()].filter(([k]) => k.split(',').length > 1).reduce((s, [k]) => s + 2 ** k.split(',').length - 2, 0);
      expect(r.rules.length).toBe(expected);
      for (const x of r.rules) {
        const all = [...x.from, ...x.to].sort();
        expect(x.confidence).toBeCloseTo(brute.get(all.join(','))! / brute.get(x.from.join(','))!, 12);
        expect(x.lift).toBeCloseTo(x.confidence / (brute.get(x.to.join(','))! / r.n), 12);
        expect(x.strong).toBe(x.confidence >= 0.5);
      }
      for (let i = 1; i < r.rules.length; i++) expect(r.rules[i - 1]!.confidence).toBeGreaterThanOrEqual(r.rules[i]!.confidence);
    }
  });

  it('parsing: commas, spaces, semicolons, repeats and capitals', () => {
    const p = parseApriori(' Milk,bread milk ; eggs\n\n', '1', '50%');
    expect(p.values).toEqual({ transactions: [['bread', 'milk'], ['eggs']], minSupport: 1, minConfidence: 50 });
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseApriori('  \n ', '2', '50').error).toBe('Type one transaction per line, such as: bread, milk, eggs.');
    expect(parseApriori(Array(16).fill('a').join('\n'), '2', '50').error).toBe('Use at most 15 transactions.');
    expect(parseApriori('a b\nc d!', '1', '50').error).toBe('"d!" in transaction 2 is not an item name. Use letters, digits, - or _ (up to 12 characters).');
    expect(parseApriori('abcdefghijklm', '1', '50').error).toBe('"abcdefghijklm" in transaction 1 is not an item name. Use letters, digits, - or _ (up to 12 characters).');
    expect(parseApriori('a b c d e\nf g h i', '1', '50').error).toBe('Use at most 8 different items (there are 9).');
    expect(parseApriori('a\nb', '3', '50').error).toBe('The minimum support count must be a whole number from 1 to 2 (the number of transactions).');
    expect(parseApriori('a\nb', '1.5', '50').error).toBe('The minimum support count must be a whole number from 1 to 2 (the number of transactions).');
    expect(parseApriori('a\nb', '', '50').error).toBe('The minimum support count must be a whole number from 1 to 2 (the number of transactions).');
    expect(parseApriori('a\nb', '1', '101').error).toBe('The minimum confidence must be a percentage from 0 to 100.');
    expect(parseApriori('a\nb', '1', '').error).toBe('The minimum confidence must be a percentage from 0 to 100.');
  });
});
