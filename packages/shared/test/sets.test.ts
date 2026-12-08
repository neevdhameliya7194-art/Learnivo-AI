import { describe, expect, it } from 'vitest';
import { analyseSets, parseSetText, showSetItems } from '../src/sets';

const row = (r: NonNullable<ReturnType<typeof analyseSets>['result']>, id: string) => r.rows.find((x) => x.id === id)!.items;

describe('set operations', () => {
  it('a textbook example with a universal set', () => {
    const r = analyseSets('1 2 3 4 5 6 7 8 9 10', '{1, 2, 3, 4, 5}', '4,5,6,7').result!;
    expect(row(r, 'union')).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(row(r, 'intersection')).toEqual(['4', '5']);
    expect(row(r, 'aMinusB')).toEqual(['1', '2', '3']);
    expect(row(r, 'bMinusA')).toEqual(['6', '7']);
    expect(row(r, 'symmetric')).toEqual(['1', '2', '3', '6', '7']);
    expect(row(r, 'notA')).toEqual(['6', '7', '8', '9', '10']);
    expect(row(r, 'notUnion')).toEqual(['8', '9', '10']);
    expect(r.inclusionExclusion).toBe('|A ∪ B| = |A| + |B| − |A ∩ B| = 5 + 4 − 2 = 7');
    expect(r.deMorgan).toEqual(['(A ∪ B)′ = A′ ∩ B′ = {8, 9, 10}', '(A ∩ B)′ = A′ ∪ B′ = {1, 2, 3, 6, 7, 8, 9, 10}']);
    expect(r.facts).toEqual(['Neither set is a subset of the other.', 'A and B are not disjoint: they share 2 elements.']);
    expect(r.powerSetCount).toBe(32);
    expect(r.powerSet).toBeNull();
    expect(r.productCount).toBe(20);
    expect(r.product).toBeNull();
  });
  it('no universal set: no complements, numbers sorted, power set and product listed', () => {
    const r = analyseSets('', '3 1', '2 3').result!;
    expect(r.universe).toBeNull();
    expect(r.deMorgan).toBeNull();
    expect(r.rows.map((x) => x.id)).toEqual(['union', 'intersection', 'aMinusB', 'bMinusA', 'symmetric']);
    expect(row(r, 'union')).toEqual(['1', '2', '3']);
    expect(r.a).toEqual(['1', '3']);
    expect(r.powerSet).toEqual(['∅', '{1}', '{3}', '{1, 3}']);
    expect(r.product).toEqual(['(1, 2)', '(1, 3)', '(3, 2)', '(3, 3)']);
  });
  it('subsets, equal sets, disjoint sets and the empty set', () => {
    expect(analyseSets('', 'a b', 'a b c').result!.facts[0]).toBe('A ⊂ B: every element of A is in B, and B has more.');
    expect(analyseSets('', 'a b c', 'c').result!.facts[0]).toBe('B ⊂ A: every element of B is in A, and A has more.');
    expect(analyseSets('', 'b a', 'a b a').result!.facts[0]).toBe('A = B: they have exactly the same elements.');
    const d = analyseSets('', 'a b', 'c d').result!;
    expect(d.facts[1]).toBe('A and B are disjoint: they share no element.');
    expect(row(d, 'union')).toEqual(['a', 'b', 'c', 'd']);
    const e = analyseSets('', '{}', '1 2').result!;
    expect(e.a).toEqual([]);
    expect(e.powerSet).toEqual(['∅']);
    expect(e.productCount).toBe(0);
    expect(e.product).toEqual([]);
    expect(showSetItems([])).toBe('∅');
  });
  it('explains mistakes', () => {
    expect(analyseSets('', '', '').error).toBe('Type the elements of A and B, like 1 2 3 4.');
    expect(analyseSets('1 2 3', '1 4', '2').error).toBe('4 is in A but not in the universal set U.');
    expect(analyseSets('1 2 3', '1', '2 9').error).toBe('9 is in B but not in the universal set U.');
    expect(analyseSets('', '1 2 3 4 5 6 7 8 9 10 11 12 13', '1').error).toBe('A has more than 12 elements. Use a smaller set.');
    expect(analyseSets('', 'abcdefgh', '1').error).toBe('Keep each element of A short and without brackets, like 1, a or x2.');
    expect(parseSetText('1, 1, 2', 'A').items).toEqual(['1', '2']);
  });
  it('random sets obey the laws of set algebra', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let t = 0; t < 300; t++) {
      const u = Array.from({ length: 10 }, (_, i) => String(i + 1));
      const a = u.filter(() => rnd() < 0.45);
      const b = u.filter(() => rnd() < 0.45);
      const r = analyseSets(u.join(' '), a.join(' '), b.join(' ')).result!;
      const size = (id: string) => row(r, id).length;
      expect(size('union')).toBe(a.length + b.length - size('intersection'));
      expect(size('symmetric')).toBe(size('aMinusB') + size('bMinusA'));
      expect(size('symmetric')).toBe(size('union') - size('intersection'));
      expect(size('notA')).toBe(10 - a.length);
      expect(size('notUnion')).toBe(10 - size('union'));
      // De Morgan, computed the other way round.
      const notA = new Set(row(r, 'notA'));
      const notB = new Set(row(r, 'notB'));
      expect(row(r, 'notUnion')).toEqual(u.filter((x) => notA.has(x) && notB.has(x)));
      expect(row(r, 'notIntersection')).toEqual(u.filter((x) => notA.has(x) || notB.has(x)));
      expect(r.powerSetCount).toBe(2 ** a.length);
      if (r.powerSet) expect(new Set(r.powerSet).size).toBe(r.powerSetCount);
      if (r.product) expect(r.product.length).toBe(a.length * b.length);
    }
  });
});
